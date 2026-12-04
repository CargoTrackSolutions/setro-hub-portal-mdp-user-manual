// DEMO DATA for screens the read-only account has no data for (it cannot create any: nothing may be changed).
// Used ONLY when the real answer is empty, ONLY in the browser of the screenshot run (nothing reaches the server),
// and the PDF cover says that the screenshots show demo data. DEMO=0 turns it off.
// Shapes follow api/hub/openapi.json (Fine, Claim, ClaimEvidence). Dates are relative to "now" so deadlines stay realistic.
import crypto from 'node:crypto';

const day = 864e5;
const at = (days, h = 10, m = 0) => { const d = new Date(Date.now() + days * day); d.setUTCHours(h - 2, m, 0, 0); return d.toISOString(); };
const uid = s => { const h = crypto.createHash('md5').update('demo:' + s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };

function build(mdpId) {
  const fine = (n, o) => ({ id: uid('fine' + n), number: n, mdp_id: mdpId, vehicle_id: null, ticket_id: null, claim_id: null, claim_number: null, ...o,
    created_at: o.created_at ?? o.occurred_at });
  const claim = (n, o) => ({ id: uid('claim' + n), number: n, mdp_id: mdpId, kind: 'FINE', cause: null, contested: false, reimbursed: null, evidence: [], ...o });
  const ev = (claimN, k, o) => ({ id: uid(`ev${claimN}-${k}`), claim_id: uid('claim' + claimN), content_type: 'application/pdf', ...o });

  const claims = [
    claim(2004, { fine_id: uid('fine1004'), fine_number: 1004, subject: 'CNAIR-PV-204518 · A1 km 45', amount: '2500.00', due_at: at(13), status: 'OPEN', created_at: at(-1, 9, 40) }),
    claim(2003, { fine_id: uid('fine1003'), fine_number: 1003, subject: 'CNAIR-PV-201077 · DN1 Brașov', amount: '1800.00', due_at: at(6), status: 'EVIDENCE', cause: 'MDP', created_at: at(-8, 11, 5),
      evidence: [
        ev(2003, 1, { filename: 'proces-verbal-CNAIR-PV-201077.pdf', size: 412_331, by_mdp: false, added_by: 'CargoTrack', created_at: at(-8, 11, 6) }),
        ev(2003, 2, { filename: 'raport-pozitii-B187DEM.pdf', size: 188_402, by_mdp: false, added_by: 'CargoTrack', created_at: at(-7, 15, 20) }),
      ] }),
    claim(2002, { fine_id: uid('fine1002'), fine_number: 1002, subject: 'CNAIR-PV-198342 · A2 km 120', amount: '2500.00', due_at: at(-2), status: 'SUBMITTED', cause: 'CNAIR', contested: true, created_at: at(-24, 8, 30),
      evidence: [
        ev(2002, 1, { filename: 'proces-verbal-CNAIR-PV-198342.pdf', size: 398_120, by_mdp: false, added_by: 'CargoTrack', created_at: at(-24, 8, 31) }),
        ev(2002, 2, { filename: 'jurnal-OBU-B192DEM.pdf', size: 95_884, by_mdp: true, added_by: 'Ana Ionescu', created_at: at(-20, 14, 2) }),
      ] }),
    claim(2001, { fine_id: uid('fine1001'), fine_number: 1001, subject: 'CNAIR-PV-190015 · A3 km 18', amount: '1250.00', due_at: at(-30), status: 'CLOSED', cause: 'HUB', reimbursed: '1250.00', created_at: at(-52, 10, 0),
      evidence: [ev(2001, 1, { filename: 'proces-verbal-CNAIR-PV-190015.pdf', size: 377_010, by_mdp: false, added_by: 'CargoTrack', created_at: at(-52, 10, 1) })] }),
  ];
  const c = n => claims.find(x => x.number === n);
  const fines = [
    fine(1005, { plate: 'B184DEM', route: 'A1, km 112 (Deva)', occurred_at: at(-1, 7, 42), amount: '2500.00', notice_number: 'CNAIR-PV-205901', source: 'TICKET', status: 'NEW', ticket_id: uid('ticket') }),
    fine(1004, { plate: 'B185DEM', route: 'A1, km 45 (Sibiu)', occurred_at: at(-3, 16, 5), amount: '2500.00', notice_number: 'CNAIR-PV-204518', source: 'MANUAL', status: 'CLAIM', claim_id: c(2004).id, claim_number: 2004 }),
    fine(1003, { plate: 'B187DEM', route: 'DN1, Brașov', occurred_at: at(-10, 13, 18), amount: '1800.00', notice_number: 'CNAIR-PV-201077', source: 'TICKET', status: 'CLAIM', claim_id: c(2003).id, claim_number: 2003 }),
    fine(1002, { plate: 'B192DEM', route: 'A2, km 120 (Fetești)', occurred_at: at(-26, 9, 51), amount: '2500.00', notice_number: 'CNAIR-PV-198342', source: 'MANUAL', status: 'CLAIM', claim_id: c(2002).id, claim_number: 2002 }),
    fine(1001, { plate: 'B184DEM', route: 'A3, km 18 (București)', occurred_at: at(-54, 18, 33), amount: '1250.00', notice_number: 'CNAIR-PV-190015', source: 'MANUAL', status: 'CLOSED', claim_id: c(2001).id, claim_number: 2001 }),
  ];
  return { fines, claims };
}

// Financial position: a few months of CargoTrack invoices and an exposure made of them.
// The MDP's own limits and payment term (real answer) are kept.
function finance(body) {
  const now = new Date();
  const month = k => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)); return d.toISOString().slice(0, 7); };
  const due = (k, days) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k + 1, 5 + days)); return d.toISOString().slice(0, 10); };
  const term = body?.payment_term_days ?? 10;
  const invoices = [
    { n: '0377', k: 2, amount: '18420.50', status: 'ISSUED' },
    { n: '0342', k: 3, amount: '21065.75', status: 'PAID' },
    { n: '0311', k: 4, amount: '17890.20', status: 'PAID' },
  ].map(x => ({ id: uid('inv' + x.n), number: `CTS-${now.getUTCFullYear()}-${x.n}`, cnair_period: month(x.k), amount: x.amount, due_date: due(x.k - 1, term), status: x.status }));
  const unpaid = 18420.5, unbilled = 12310.0, estimated = 9875.4;
  const exposure = unpaid + unbilled + estimated;
  const credit = Number(body?.credit_limit ?? 100000);
  const commercial = { ...body, status: 'ACTIVE', exposure: exposure.toFixed(2), utilization_pct: Math.round((exposure / credit) * 1000) / 10,
    exposure_unpaid: unpaid.toFixed(2), exposure_confirmed_unbilled: unbilled.toFixed(2), exposure_estimated: estimated.toFixed(2),
    exposure_updated_at: new Date(now.getTime() - 25 * 60e3).toISOString() };
  return { invoices, commercial };
}

// (pathname, real answer) -> demo answer, or undefined to keep the real one
export function demoAnswer(pathname, body, mdpId = uid('mdp')) {
  // Home "What you need to do now": items matching the demo fines / claims
  if (/\/api\/[\d.]+\/dashboard\/inbox$/.test(pathname)) {
    if (!Array.isArray(body) || body.length) return undefined;
    const base = { mdp_id: mdpId, mdp_name: 'DEMO MDP SRL', state: null, utilization_pct: null, overdue: false, mine: true };
    return [
      { ...base, kind: 'CLAIM', severity: 'BAD', ref_id: uid('claim2003'), label: 'B187DEM', number: 2003, at: at(6) },
      { ...base, kind: 'FINE', severity: 'WARN', ref_id: uid('fine1005'), label: 'B184DEM', number: 1005, at: at(-1, 7, 42) },
      { ...base, kind: 'API_KEY', severity: 'INFO', ref_id: uid('key1'), label: 'erp-sync', number: null, at: at(9) },
    ];
  }
  // Onboarding & requests: a few requests to CargoTrack (no quota extension: that needs limited production)
  if (/\/api\/[\d.]+\/mdps\/requests$/.test(pathname)) {
    if (!body || !Array.isArray(body.items) || body.items.length) return undefined;
    const req = (k, o) => ({ id: uid('req' + k), mdp_id: mdpId, mdp_name: 'DEMO MDP SRL', vehicle_quota: null, quota: null, ip: null, vehicle: null, requested_by: 'Ana Ionescu', ...o });
    const items = [
      req(3, { type: 'VEHICLE_ENROLMENT', status: 'PENDING', vehicle: 'B193DEM', reason: 'Camion nou al clientului ALFA LOGISTIC DEMO SRL, OBU montat.', created_at: at(-1, 14, 12) }),
      req(2, { type: 'IP_CHANGE', status: 'FOR_APPROVAL', ip: '203.0.113.64/28', reason: 'Al doilea centru de date, pentru redundanță.', created_at: at(-4, 10, 30) }),
      req(1, { type: 'IP_CHANGE', status: 'APPROVED', ip: '203.0.113.20', reason: 'Noua adresă de ieșire a platformei noastre.', created_at: at(-21, 9, 5) }),
    ];
    return { items, total: items.length };
  }
  // Access: a few refused ingestion attempts (documentation IP range 198.51.100.0/24)
  if (/\/api\/[\d.]+\/access\/blocked-attempts$/.test(pathname)) {
    if (!body || !Array.isArray(body.items) || body.items.length) return undefined;
    const row = (d, h, ip, reason, attempts) => ({ ip, reason, hour: at(d, h, 0), attempts, first_seen: at(d, h, 3), last_seen: at(d, h, 57), mdp_id: mdpId, mdp_name: 'DEMO MDP SRL' });
    const items = [
      row(0, 9, '198.51.100.23', 'IP_NOT_ALLOWED', 42),
      row(-1, 15, '198.51.100.23', 'IP_NOT_ALLOWED', 118),
      row(-2, 11, '198.51.100.40', 'INVALID_API_KEY', 7),
    ];
    return { items, total: items.length };
  }
  // Evidence: two sealed packages
  if (/\/api\/[\d.]+\/evidence$/.test(pathname)) {
    if (!body || !Array.isArray(body.items) || body.items.length) return undefined;
    const day = d => at(d).slice(0, 10);
    const root = s => crypto.createHash('sha256').update('demo-root:' + s).digest('hex');
    const items = [
      { id: uid('evp2'), number: 12, scope: `B187DEM · ${day(-12)} – ${day(-8)} · CLM-2003`, merkle_root: root(2), created_at: at(-5, 15, 41), created_by: 'Ana Ionescu' },
      { id: uid('evp1'), number: 9, scope: `B192DEM · ${day(-28)} – ${day(-24)} · CLM-2002`, merkle_root: root(1), created_at: at(-21, 10, 12), created_by: 'Ana Ionescu' },
    ];
    return { items, total: items.length };
  }
  // Users: the read-only account is the MDP's only user, so its own row is kept and a few colleagues are
  // added after it (an exception to "only when empty": a list of one shows no actions on other users)
  if (/\/api\/[\d.]+\/users$/.test(pathname)) {
    if (!body || !Array.isArray(body.items) || body.items.length !== 1) return undefined;
    const roleIds = { MDP_ADMIN: '01a1c057-7fcf-7de7-846d-536b387b02a2', MDP_FINANCE: '01a1c057-7fd0-7be0-aeaf-e8eabfc9e9ca', MDP_USER: '01a1c057-7fd1-7370-bf92-04299a8bb63f' };
    const user = (k, name, email, role, status, o = {}) => ({ id: uid('user' + k), username: email, full_name: name, email, mdp_id: body.items[0].mdp_id ?? mdpId,
      role_id: roleIds[role], role, pending_role_id: null, pending_role: null, status, mfa_method: 'totp', last_login_at: null,
      is_active: status === 'ACTIVE', created_at: at(-14 - k, 10, 0), ...o });
    const items = [
      ...body.items,
      user(1, 'Ana Ionescu', 'ana.ionescu@example.com', 'MDP_ADMIN', 'ACTIVE', { last_login_at: at(0, 8, 47) }),
      user(2, 'Mihai Popescu', 'mihai.popescu@example.com', 'MDP_FINANCE', 'ACTIVE', { last_login_at: at(-2, 16, 10) }),
      user(3, 'Elena Marin', 'elena.marin@example.com', 'MDP_USER', 'ACTIVE', { last_login_at: at(-1, 11, 25) }),
      user(4, 'Radu Stan', 'radu.stan@example.com', 'MDP_USER', 'BLOCKED', { last_login_at: at(-30, 9, 2) }),
      user(5, 'Ioana Dumitrescu', 'ioana.dumitrescu@example.com', 'MDP_USER', 'INVITED', { mfa_method: null, created_at: at(-1, 15, 30) }),
    ];
    return { items, total: items.length };
  }
  // Contracts: the documents CargoTrack sent (one still to sign)
  if (/\/api\/[\d.]+\/mdps\/[0-9a-f-]{36}\/contracts$/.test(pathname)) {
    if (!body || !Array.isArray(body.items) || body.items.length) return undefined;
    const doc = (k, o) => ({ id: uid('contract' + k), mdp_id: mdpId, ...o });
    const items = [
      doc(4, { category: 'OTHER', filename: 'Anexa-3-Lista-tarife-2027.pdf', status: 'SENT', sent_at: at(-2, 11, 20), signed_at: null }),
      doc(3, { category: 'COMMERCIAL', filename: 'Contract-comercial-DEMO-MDP-SRL.pdf', status: 'SIGNED', sent_at: at(-40, 9, 15), signed_at: at(-37, 16, 2) }),
      doc(2, { category: 'GDPR', filename: 'Acord-prelucrare-date-GDPR.pdf', status: 'SIGNED', sent_at: at(-40, 9, 16), signed_at: at(-37, 16, 4) }),
      doc(1, { category: 'TERMS', filename: 'Termeni-si-conditii-SETRo-Hub.pdf', status: 'SIGNED', sent_at: at(-40, 9, 17), signed_at: at(-38, 10, 41) }),
    ];
    return { items, total: items.length };
  }
  const fin = pathname.match(/\/api\/[\d.]+\/partner\/(commercial|invoices)$/);
  if (fin) {
    if (fin[1] === 'invoices') return body && Array.isArray(body.items) && !body.items.length ? { items: finance().invoices, total: 3 } : undefined;
    // "empty" = a new MDP without any exposure yet
    return body && body.status === 'NEW' && Number(body.exposure) === 0 ? finance(body).commercial : undefined;
  }
  const m = pathname.match(/\/api\/[\d.]+\/(fines|claims)(?:\/([0-9a-f-]{36}))?$/);
  if (!m) return undefined;
  const { fines, claims } = build(mdpId);
  const list = m[1] === 'fines' ? fines : claims;
  if (!m[2]) {
    if (!body || !Array.isArray(body.items) || body.items.length) return undefined;   // real data exists: keep it
    const items = m[1] === 'claims' ? list.map(x => ({ ...x, evidence: [] })) : list;
    return { items, total: items.length };
  }
  return list.find(x => x.id === m[2]);                                                 // a demo id: its record
}
