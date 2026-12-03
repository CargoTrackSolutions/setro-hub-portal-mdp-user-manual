// Pseudonymisation of the API answers BEFORE the portal renders them (nothing changes on the server).
// - by field name: company names, tax ids, phones, plates, VIN, OBU no, people, e-mails, IPs ...
// - every real value that was replaced is also replaced inside any other text (messages, "Back to <client>")
// - the same real value always gets the same fake value: the map is kept in auth/anon-map.json (holds real data, local only)
// - query strings are translated back (fake -> real), so filtering by a fake name still finds the record
import fs from 'node:fs';
import path from 'node:path';

const COMPANY_WORDS = {
  A: ['ALBA', 'ALPIN', 'ARGES', 'ATLAS', 'AURORA'], B: ['BANAT', 'BOREAL', 'BRAD'], C: ['CARPAT', 'CERNA', 'COSMIN', 'CRISUL'],
  D: ['DACIA', 'DELTA', 'DUNAREA'], E: ['ECOROUTE', 'EST', 'EURODRUM'], F: ['FAGARAS', 'FENIX', 'FLAVIA'], G: ['GETIC', 'GRANIT', 'GRIVITA'],
  H: ['HARGHITA', 'HORIZONT'], I: ['IALOMITA', 'IRIS', 'ISTRU'], J: ['JIUL', 'JUNIOR'], K: ['KARPA', 'KRONOS'], L: ['LACUL', 'LOTRU', 'LUMINA'],
  M: ['MARAMURES', 'MERIDIAN', 'MURES'], N: ['NERA', 'NORDIC'], O: ['OLT', 'ORION'], P: ['PELICAN', 'PRAHOVA', 'PRUT'], Q: ['QUARTZ'],
  R: ['RAPID', 'RARAU', 'RETEZAT'], S: ['SIRET', 'SOMES', 'SUD'], T: ['TARNAVA', 'TIMIS', 'TISA'], U: ['URSUS', 'UNIREA'], V: ['VEGA', 'VEST', 'VIITORUL'],
  W: ['WEST', 'WOLF'], X: ['XENON'], Y: ['YORK'], Z: ['ZEFIR', 'ZENIT'],
};
const COMPANY_SUFFIX = ['CARGO', 'EXPRES', 'LOGISTIC', 'TRANS', 'TRANSPORT'];
const PEOPLE = ['Ana Ionescu', 'Bogdan Pop', 'Carmen Stan', 'Dan Matei', 'Elena Dobre', 'Florin Radu', 'Gabriela Neagu', 'Horia Lazar',
  'Ioana Marin', 'Laura Ene', 'Mihai Toma', 'Nicoleta Rusu', 'Ovidiu Barbu', 'Paula Dinu', 'Radu Stoica', 'Sorina Voicu'];

const COUNTIES = 'AB|AG|AR|BC|BH|BN|BR|BT|BV|BZ|CJ|CL|CS|CT|CV|DB|DJ|GJ|GL|GR|HD|HR|IF|IL|IS|MH|MM|MS|NT|OT|PH|SB|SJ|SM|SV|TL|TM|TR|VL|VN|VS';
const RO_PLATE = new RegExp(`\\b(?:B ?\\d{2,3}|(?:${COUNTIES}) ?\\d{2,3}) ?[A-Z]{3}\\b`, 'g');

const KIND_BY_KEY = {
  client_name: 'company', mdp_name: 'mdp', tax_id: 'taxid', tax_code: 'taxid', phone: 'phone', plate: 'plate', vin: 'vin',
  obu_no: 'obu', certificate_series: 'cert', tollro_vehicle_id: 'tollro', username: 'login', email: 'email',
  display_name: 'person', full_name: 'person', requested_by: 'actor', decided_by: 'actor', author: 'actor', created_by: 'actor',
  actor: 'actor', user: 'actor', cidr: 'cidr', ip: 'ip', push_url: 'url', key_prefix: 'keyprefix', address: 'address',
};
// audit log entries: `changes` is { field: { current, previous } }; the field name tells the kind
const isChange = o => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length > 0 && Object.keys(o).every(k => k === 'current' || k === 'previous');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ORG_TABLES =/(^|_)(clients|sales_partners|mdps)$/;

export function createAnonymizer(mapFile) {
  const db = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : { map: {}, counters: {} };
  let dirty = false, rx = null;
  const save = () => { if (dirty) { fs.mkdirSync(path.dirname(mapFile), { recursive: true }); fs.writeFileSync(mapFile, JSON.stringify(db, null, 1)); dirty = false; } };
  const next = c => (db.counters[c] = (db.counters[c] ?? 0) + 1);

  const gen = {
    company(orig) {
      const L = (orig.toUpperCase().match(/[A-Z]/) ?? ['D'])[0];
      const words = COMPANY_WORDS[L] ?? COMPANY_WORDS.D;
      const combos = words.flatMap(w => COMPANY_SUFFIX.map(s => `${w} ${s}`));
      const n = next('company_' + L) - 1;
      const legal = /\bS\.?A\.?$/i.test(orig.trim()) ? 'SA' : 'SRL';
      return n < combos.length ? `${combos[n]} DEMO ${legal}` : `${combos[n % combos.length]} DEMO ${Math.floor(n / combos.length) + 1} ${legal}`;
    },
    mdp: () => (next('mdp') === 1 ? 'DEMO MDP SRL' : `DEMO MDP ${db.counters.mdp} SRL`),
    taxid: orig => `${(orig.match(/^[A-Z]{2}/) ?? [''])[0]}${40000000 + next('taxid') * 1373}`,
    phone: () => `+40 700 000 ${String(next('phone')).padStart(3, '0')}`,
    plate: () => `B${100 + next('plate')}DEM`,
    vin: () => `WDBDEM${String(next('vin')).padStart(11, '0')}`,   // 17 chars, no I / O / Q (a valid-looking VIN)
    obu: orig => { const n = String(next('obu')); return orig.slice(0, 4) + n.padStart(Math.max(orig.length - 4, n.length), '0'); },
    cert: () => `DEMO${String(next('cert')).padStart(6, '0')}`,
    keyprefix: () => `dEm${String(next('keyprefix')).padStart(3, '0')}`,
    tollro: () => `DEMO-${String(next('tollro')).padStart(6, '0')}`,
    email: () => `user${String(next('email')).padStart(2, '0')}@example.com`,
    person: () => { const n = next('person') - 1; return PEOPLE[n % PEOPLE.length] + (n >= PEOPLE.length ? ` ${Math.floor(n / PEOPLE.length) + 1}` : ''); },
    login: orig => (orig.includes('@') ? fake('email', orig) : `user${String(next('login')).padStart(2, '0')}`),
    actor: orig => (orig.includes('@') ? fake('email', orig) : fake('person', orig)),
    ip: () => `203.0.113.${(next('ip') % 250) + 1}`,
    cidr: orig => { const [ip, mask] = orig.split('/'); return fake('ip', ip) + (mask ? `/${mask}` : ''); },
    address: () => `Str. Exemplu nr. ${next('address')}`,
    url: orig => { try { const u = new URL(orig); return `https://mdp.example.com${u.pathname}`; } catch { return 'https://mdp.example.com/'; } },
  };

  function fake(kind, orig) {
    if (typeof orig !== 'string' || !orig.trim()) return orig;
    const k = kind === 'mdp' || kind === 'company' ? 'org' : kind;         // one namespace for organisations
    db.map[k] ??= {};
    if (db.map[k][orig] == null) {
      // a value that is already a fake (e.g. rendered twice) stays as it is
      if (Object.values(db.map[k]).includes(orig)) return orig;
      db.map[k][orig] = gen[kind](orig);
      dirty = true; rx = null;
    }
    return db.map[k][orig];
  }

  // all replaced real values, longest first, for replacing inside free text
  function pairs() {
    return Object.values(db.map).flatMap(m => Object.entries(m)).filter(([o]) => o.length >= 4).sort((a, b) => b[0].length - a[0].length);
  }
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function replaceInText(s) {
    const p = pairs();
    if (p.length) {
      rx ??= { re: new RegExp(p.map(([o]) => esc(o)).join('|'), 'g'), lookup: new Map(p) };
      s = s.replace(rx.re, m => rx.lookup.get(m) ?? m);
    }
    // Romanian plates anywhere in free text (ticket titles, messages), also ones never seen in a `plate` field
    s = s.replace(RO_PLATE, m => (/^B\d{3}DEM$/.test(m) ? m : fake('plate', m)));
    s = s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, m => (m.endsWith('@example.com') ? m : fake('email', m)));
    s = s.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, m => (m.startsWith('203.0.113.') ? m : fake('ip', m)));
    // the technical account "DS8 test" (its name, and "technical:DS8 test:<id>" in the log): shown as "DSX" (user's choice)
    s = s.replace(/\bDS8\b/g, 'DSX');
    return s;
  }

  let clientEndpoint = false;   // GET /clients/{id} carries no tax id, but its `name` is the client's
  function walk(v, key, parent) {
    if (Array.isArray(v)) return v.map(x => walk(x, key, parent));
    if (v && typeof v === 'object') {
      const out = {};
      // organisation objects: a `name` next to a tax id, or the MDP itself (/partner has tax_code + obu_prefix)
      const isOrg = 'tax_id' in v || 'tax_code' in v || (clientEndpoint && 'country' in v && 'status' in v);
      const isMdp = 'tax_code' in v || 'obu_prefix' in v;
      // an audit entry's changes: a `name` of a client / MDP record is an organisation's name
      if (key === 'changes' && parent && typeof parent.entity_table === 'string') {
        const org = ORG_TABLES.test(parent.entity_table), mdp = /(sales_partners|mdps)$/.test(parent.entity_table);
        for (const [k, x] of Object.entries(v)) {
          out[k] = isChange(x)
            ? Object.fromEntries(Object.entries(x).map(([ck, cv]) => [ck, k === 'name' && org && typeof cv === 'string' ? fake(mdp ? 'mdp' : 'company', cv) : walk(cv, k, v)]))
            : walk(x, k, v);
        }
        return out;
      }
      for (const [k, x] of Object.entries(v)) {
        if (k === 'name' && typeof x === 'string' && isOrg) out[k] = fake(isMdp ? 'mdp' : 'company', x);
        else if (k === 'name' && typeof x === 'string' && key === 'mdps') out[k] = fake('mdp', x);
        else out[k] = walk(x, k, v);
      }
      return out;
    }
    // ids are not personal data (and an id in e.g. `created_by` must not become a fake name)
    if (typeof v === 'string' && KIND_BY_KEY[key] && !UUID.test(v)) return fake(KIND_BY_KEY[key], v);
    return v;
  }

  return {
    // answer body -> pseudonymised body; two passes: fields first (fills the map), then free text
    json(body, url = '') {
      clientEndpoint = /\/clients(\/|$|\?)/.test(new URL(url, 'http://x').pathname);
      const a = walk(body);
      const text = o => (Array.isArray(o) ? o.map(text) : o && typeof o === 'object'
        ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, text(x)])) : typeof o === 'string' ? replaceInText(o) : o);
      const out = text(a);
      save();
      return out;
    },
    // outgoing URL: fake values in the query string -> real ones (filter / search)
    realUrl(url) {
      const u = new URL(url);
      if (!u.search) return url;
      const rev = new Map(pairs().map(([o, f]) => [f.toLowerCase(), o]));
      let changed = false;
      for (const [k, val] of [...u.searchParams]) {
        const real = rev.get(val.trim().toLowerCase());
        if (real) { u.searchParams.set(k, real); changed = true; }
      }
      return changed ? u.toString() : url;
    },
  };
}
