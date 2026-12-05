import { FIELDS } from './fields.js';
import { SYSTEMS } from './systems.js';

export const barToNext = (val, nextSys) => {
  const n = Number(String(val).replace(',', '.'));
  if (!Number.isFinite(n)) return val;
  if (nextSys === 'imperial') {
    if (n <= 10) return '3';
    if (n <= 12) return '4';
    if (n <= 16) return '5';
    if (n <= 20) return '6';
    if (n <= 25) return '8';
    return '10';
  }
  const map = { '2': '6', '3': '10', '4': '12', '5': '16', '6': '20', '7': '20', '8': '25', '9': '25', '10': '32', '11': '32' };
  return map[String(n)] ?? val;
};

export function convertForm(curForm, type, fromUnits, toUnits) {
  const fromSys = SYSTEMS[fromUnits];
  const toSys = SYSTEMS[toUnits];
  const out = {};
  for (const [key, , kind] of FIELDS[type]) {
    const raw = curForm[key];
    if (raw === '' || raw == null) { out[key] = raw; continue; }
    if (kind === 'bar') { out[key] = barToNext(raw, toUnits); continue; }
    if (kind === 'number') { out[key] = raw; continue; }
    const n = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(n)) { out[key] = raw; continue; }
    const converted = (n * fromSys[kind].toSI) / toSys[kind].toSI;
    out[key] = toUnits === 'metric' && kind === 'small' ? String(Math.round(converted)) : String(Number(converted.toFixed(2)));
  }
  return out;
}

// Stock and lap boxes: an empty box stays empty
export function convertSetting(text, fromUnits, toUnits, fallbackMetres) {
  if (!String(text).trim()) return '';
  const n = Number(String(text).replace(',', '.'));
  const metres = Number.isFinite(n) && n > 0 ? n * SYSTEMS[fromUnits].length.toSI : fallbackMetres;
  return (metres / SYSTEMS[toUnits].length.toSI).toFixed(2);
}
// END OF FILE
