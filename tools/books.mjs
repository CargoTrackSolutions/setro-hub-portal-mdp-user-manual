// The books this repository builds. Each book is a folder with a book.json and xwiki/<lang>/<chapter>.xwiki:
//   manual/        SETRo Hub user manual (with screenshots)
//   api/hub/       SETRo Hub API integration guide        (+ openapi.json, fetched from the API host)
//   api/positions/ SETRo Positions API integration guide  (+ openapi.json, fetched from the API host)
// book.json fields used by the tools:
//   id, version, date, chapters[]          order of xwiki/<lang>/<chapter>.xwiki
//   layout     "chapters" (each chapter on a new page) | "continuous" (chapters follow each other)
//   header     "numbered" ("01 — Title" in the page header) | "title" (the chapter title only)
//   pageNumbers "n" | "of" ("3 / 19")
//   tocDepth   1 (chapters) | 2 (chapters and their sections)
//   images     folder of the chapter images, relative to the book ({chapter} is replaced), optional
//   output     PDF path relative to the repository ({LANG} = EN/RO, {version} = book version)
//   openapi    { url, reviewed, prefix, checkAgainst[] }: the spec the book documents (see tools/openapi.mjs)
//   <lang>     the cover and page texts per language; "{x}" is filled from the book, the spec ({api}) or webapp.json
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.mjs';

export const BOOK_DIRS = ['manual', 'api/hub', 'api/positions'];

export function loadBooks() {
  return BOOK_DIRS.filter(d => fs.existsSync(path.join(ROOT, d, 'book.json'))).map(d => {
    const dir = path.join(ROOT, d);
    const book = JSON.parse(fs.readFileSync(path.join(dir, 'book.json'), 'utf8'));
    return { ...book, dir, rel: d };
  });
}

// "hub-api" or "hub" or "api/hub" all select the same book
export function pickBooks(books, wanted) {
  if (!wanted.length) return books;
  const pick = books.filter(b => wanted.some(w => b.id === w || b.rel === w || b.rel.endsWith('/' + w) || b.id.startsWith(w + '-')));
  const unknown = wanted.filter(w => !pick.some(b => b.id === w || b.rel === w || b.rel.endsWith('/' + w) || b.id.startsWith(w + '-')));
  if (unknown.length) throw new Error(`Unknown book: ${unknown.join(', ')} (books: ${books.map(b => b.id).join(', ')})`);
  return pick;
}

export const specFile = book => path.join(book.dir, 'openapi.json');
export const readSpec = book => (book.openapi && fs.existsSync(specFile(book)) ? JSON.parse(fs.readFileSync(specFile(book), 'utf8')) : null);
