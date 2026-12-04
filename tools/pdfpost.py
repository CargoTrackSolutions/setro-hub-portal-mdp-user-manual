"""PDF post-processing for the books (PyMuPDF): manual and API guides.
  analyze <job.json>  -> prints JSON: page count of every PDF and the page of every heading
  assemble <job.json> -> merges cover + contents + chapters, stamps the brand header/footer, bookmarks, metadata
Header (Brand Guide 04): left the chapter (part["header"], or part["pageHeaders"][i] per page), 8 pt uppercase #60697B; right the color logo, 5 mm high.
Footer: thin #E3EAF6 line, document name left, page number right ("n", or "n / total" with pageNumbers "of"), 7.5 pt. No header/footer on the cover.
"""
import json
import sys

import pymupdf

MM = 72 / 25.4
SECONDARY = (0x60 / 255, 0x69 / 255, 0x7B / 255)
LINE = (0xE3 / 255, 0xEA / 255, 0xF6 / 255)


def norm(s):
    return " ".join(s.split()).lower()


def analyze(job):
    out = {}
    for item in job["files"]:
        doc = pymupdf.open(item["pdf"])
        pages = [norm(p.get_text()) for p in doc]
        found, start = [], 0
        for h in item.get("headings", []):
            needle = norm(h)
            page = next((i for i in range(start, len(pages)) if needle in pages[i]), None)
            if page is None:
                page = next((i for i in range(len(pages)) if needle[:40] in pages[i]), start)
            found.append(page)
            start = page
        out[item["pdf"]] = {"pages": len(doc), "headings": found}
    print(json.dumps(out))


def assemble(job):
    font_regular = pymupdf.Font(fontfile=job["fonts"]["500"])
    font_bold = pymupdf.Font(fontfile=job["fonts"]["700"])
    logo = pymupdf.open(job["logoPdf"])
    lw, lh = logo[0].rect.width, logo[0].rect.height

    final = pymupdf.open()
    toc = []
    for part in job["parts"]:            # [{pdf, header, bookmark, bookmarks:[{title, page(0-based in part), level}]}]
        doc = pymupdf.open(part["pdf"])
        first = final.page_count
        final.insert_pdf(doc)
        if part.get("bookmark"):
            toc.append([1, part["bookmark"], first + 1])
        for b in part.get("bookmarks", []):
            toc.append([b["level"], b["title"], first + b["page"] + 1])
        part["range"] = (first, final.page_count)

    for part in job["parts"]:
        if part.get("cover"):
            continue
        for pno in range(*part["range"]):
            page = final[pno]
            headers = part.get("pageHeaders")
            header = headers[pno - part["range"][0]] if headers else part.get("header", "")
            page.wrap_contents()         # Chrome leaves its own transformation open; isolate it before stamping
            W, H = page.rect.width, page.rect.height
            left, right = 20 * MM, W - 20 * MM
            bold = dict(fontname="MRbold", fontfile=job["fonts"]["700"], color=SECONDARY)
            reg = dict(fontname="MRreg", fontfile=job["fonts"]["500"], color=SECONDARY)
            # header: chapter left (8 pt bold, uppercase, letter spacing +20 %), logo right (5 mm high)
            x, y = left, 12 * MM
            for ch in header.upper():
                page.insert_text((x, y), ch, fontsize=8, **bold)
                x += font_bold.text_length(ch, fontsize=8) + 8 * 0.2
            h = 5 * MM
            w = h * lw / lh
            page.show_pdf_page(pymupdf.Rect(right - w, y - h + 0.7 * MM, right, y + 0.7 * MM), logo, 0)
            # footer: thin line, document name left, page number right (7.5 pt)
            y_line = H - 11 * MM
            page.draw_line((left, y_line), (right, y_line), color=LINE, width=0.6)
            page.insert_text((left, H - 7.2 * MM), job["docName"], fontsize=7.5, **reg)
            num = f"{pno + 1} / {final.page_count}" if job.get("pageNumbers") == "of" else str(pno + 1)
            page.insert_text((right - font_regular.text_length(num, fontsize=7.5), H - 7.2 * MM), num, fontsize=7.5, **reg)

    final.set_toc(toc)
    final.set_metadata({"title": job["title"], "author": "CargoTrack", "subject": job["subject"],
                        "creator": "SETRo Hub documentation build", "producer": "PyMuPDF"})
    final.save(job["out"], garbage=4, deflate=True)
    print(json.dumps({"out": job["out"], "pages": final.page_count}))


if __name__ == "__main__":
    mode, path = sys.argv[1], sys.argv[2]
    with open(path, encoding="utf-8") as f:
        job = json.load(f)
    {"analyze": analyze, "assemble": assemble}[mode](job)
