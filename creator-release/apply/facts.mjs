import { editableFacts, factCatalog } from '../public/application-facts.mjs';
export { documentKinds, editableFacts, factCatalog, resolveFacts, sharedDocuments } from '../public/application-facts.mjs';

// The system never stores or types these. A form that requires one goes to the student.
export const restricted = /social security|\bssn\b|\bsin\b|tax(payer)? id|passport|driver.?s? licen[sc]e|bank|routing|account number|credit card|card number|password|\bpin\b/i;

export function cleanFacts(incoming) {
  const facts = {};
  for (const key of editableFacts) {
    if (typeof incoming?.[key] !== 'string') continue;
    const value = incoming[key].trim().slice(0, factCatalog[key].input === 'textarea' ? 4000 : 250);
    if (key === 'date_of_birth' && value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) return null;
    if (key === 'graduation_year' && value && !/^(19|20)\d{2}$/.test(value)) return null;
    facts[key] = value;
  }
  return facts;
}

export function createFactStore(db) {
  db.exec('CREATE TABLE IF NOT EXISTS apply_facts (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const all = db.prepare('SELECT key, value FROM apply_facts');
  const write = db.prepare('INSERT OR REPLACE INTO apply_facts VALUES (?, ?)');
  return {
    get: () => Object.fromEntries(all.all().map(({ key, value }) => [key, value])),
    save(facts) {
      for (const [key, value] of Object.entries(facts)) write.run(key, value);
    },
  };
}

const states = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas',
  KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi',
  MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
  WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };

export function formatFact(value, format) {
  if (!value || !format) return value;
  const date = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (date) return format.replace('YYYY', date[1]).replace('MM', date[2]).replace('DD', date[3]);
  // A state select that lists full names, for a student who saved "NY".
  if (format === 'state:name') return states[value.trim().toUpperCase()] ?? value;
  // A GPA select in tenths. Cut, never rounded up, so the form cannot overstate it.
  if (format === 'decimal:1') return /^\d+(\.\d+)?$/.test(value.trim()) ? (Math.floor(Number(value) * 10 + 1e-9) / 10).toFixed(1) : value;
  const digits = value.replace(/\D/g, '');
  if (format === 'digits') return digits;
  // Forms that split a ten-digit phone number across three boxes, or insist on dashes.
  const phone = digits.length === 11 && digits[0] === '1' ? digits.slice(1) : digits;
  if (format === 'phone:area') return phone.slice(0, 3);
  if (format === 'phone:prefix') return phone.slice(3, 6);
  if (format === 'phone:line') return phone.slice(6);
  if (format === 'phone:dashes') return phone.length === 10 ? phone.slice(0, 3) + '-' + phone.slice(3, 6) + '-' + phone.slice(6) : value;
  return value;
}
