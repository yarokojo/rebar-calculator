import { SYSTEMS } from './systems.js';

// Cut lengths need more decimals in metres (to the millimetre)
export const cutText = (metres, system) =>
  `${(metres / SYSTEMS[system].length.toSI).toFixed(system === 'metric' ? 3 : 2)} ${SYSTEMS[system].length.unit}`;

export const rodsText = (n) => `${n} ${n === 1 ? 'rod' : 'rods'}`;

// Reads amounts such as 85, 85.50, 85,50 or 1,200
export function readAmount(raw) {
  const text = String(raw ?? '').replace(/\s/g, '');
  if (text === '') return null;
  const plain = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text) ? text.replace(/,/g, '') : text.replace(',', '.');
  const n = Number(plain);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

export const money = (n) => `GH₵${n.toFixed(2)}`;

export const membersText = (n) => `${n} ${n === 1 ? 'member' : 'members'}`;

export const showLength = (metres, units) => `${(metres / SYSTEMS[units].length.toSI).toFixed(2)} ${SYSTEMS[units].length.unit}`;

export const showWeight = (kg, units) => `${(kg * SYSTEMS[units].weight.perKg).toFixed(1)} ${SYSTEMS[units].weight.unit}`;
// END OF FILE
