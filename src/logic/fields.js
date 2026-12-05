import { SYSTEMS, barKey } from './systems.js';

export function ringInfo(form, units) {
  const system = SYSTEMS[units];
  const read = (k) => {
    const text = String(form[k] ?? '').replace(',', '.').trim();
    return text === '' ? NaN : Number(text);
  };
  const width = read('width');
  const depth = read('depth');
  const cover = read('cover');
  const bar = system.bars.find((b) => barKey(b) === read('tieDia'));
  if (!(width > 0 && depth > 0 && cover > 0 && bar)) return null;
  const concrete = [width, depth];
  const ring = [width - 2 * cover, depth - 2 * cover];
  if (ring[0] <= 0 || ring[1] <= 0) return { error: 'Cover is too large for this size. Check width, depth and cover.' };
  const unit = system.small.unit;
  // BS 8666 closed link: perimeter + 2 * max(10d, 90mm) hook extensions minus bend allowances
  const hookMm = Math.max(10 * bar.d, 90);
  const cut = 2 * (ring[0] + ring[1]) + (2 * hookMm - 2 * bar.d) / system.small.toSI;
  const tidy = (n) => String(Number(n.toFixed(units === 'metric' ? 0 : 2)));
  return {
    concrete: `${tidy(concrete[0])} × ${tidy(concrete[1])} ${unit}`,
    ring: `${tidy(ring[0])} × ${tidy(ring[1])} ${unit}`,
    ringW: `${tidy(ring[0])} ${unit}`,
    ringH: `${tidy(ring[1])} ${unit}`,
    cut: `${tidy(cut)} ${unit}`,
    cover: `${tidy(cover)} ${unit}`,
    bar: bar.name,
  };
}

export const COUNT = ['count', 'Number of identical members', 'number', '1', '1'];

export const mesh = (cover, bend, defThickM, defThickI) => [
  ['length', 'Length', 'length', '', ''],
  ['width', 'Width', 'length', '', ''],
  ['thickness', 'Member thickness', 'small', defThickM, defThickI],
  ['dia', 'Iron rod size - tap to select', 'bar', '12', '4'],
  ['lacingDia', 'Lacing iron rod size - tap to select', 'bar', '12', '4'],
  ['lacingSpacing', 'Lacing gap (spacing) - calculates total number of Irons', 'small', '200', '12'],
  ['lacingLayers', 'Lacing layers (1 or 2)', 'number', '1', '1'],
  ['cover', 'Cover', 'small', ...cover],
  ['layers', 'Layers (1 or 2)', 'number', '1', '1'],
  ['bend', 'Upturn at each end', 'small', ...bend],
  COUNT,
];

const beamFields = (defW, defD, defLenM, defLenI) => [
  ['length', 'Beam length', 'length', defLenM, defLenI],
  ['width', 'Width', 'small', defW, '9'],
  ['depth', 'Depth', 'small', defD, '12'],
  ['topQty', 'Number of top bars', 'number', '2', '2'],
  ['topDia', 'Top bar size - tap to select', 'bar', '12', '4'],
  ['bottomQty', 'Number of bottom bars', 'number', '2', '2'],
  ['bottomDia', 'Bottom bar size - tap to select', 'bar', '12', '4'],
  ['tieDia', 'Stirrup size - tap to select', 'bar', '8', '3'],
  ['tieSpacing', 'Stirrup spacing', 'small', '200', '8'],
  ['cover', 'Cover', 'small', '25', '1'],
  ['anchor', 'Anchorage at each end', 'small', '150', '6'],
  COUNT,
];

export const FIELDS = {
  Slab: mesh(['25', '0.75'], ['0', '0'], '150', '6'),
  Footing: mesh(['50', '3'], ['150', '6'], '300', '12'),
  Beam: [
    ['length', 'Beam length', 'length', '', ''],
    ['width', 'Width', 'small', '230', '10'],
    ['depth', 'Depth', 'small', '450', '18'],
    ['topQty', 'Number of top bars', 'number', '2', '2'],
    ['topDia', 'Top bar size - tap to select', 'bar', '12', '4'],
    ['bottomQty', 'Number of bottom bars', 'number', '3', '3'],
    ['bottomDia', 'Bottom bar size - tap to select', 'bar', '16', '5'],
    ['tieDia', 'Stirrup size - tap to select', 'bar', '8', '3'],
    ['tieSpacing', 'Stirrup spacing', 'small', '200', '8'],
    ['cover', 'Cover', 'small', '25', '1.5'],
    ['anchor', 'Anchorage at each end', 'small', '0', '0'],
    COUNT,
  ],
  Column: [
    ['length', 'Column height', 'length', '', ''],
    ['width', 'Width', 'small', '230', '12'],
    ['depth', 'Depth', 'small', '230', '12'],
    ['mainQty', 'Number of main bars', 'number', '4', '4'],
    ['mainDia', 'Main bar size - tap to select', 'bar', '16', '6'],
    ['tieDia', 'Tie size - tap to select', 'bar', '8', '3'],
    ['tieSpacing', 'Tie spacing', 'small', '200', '10'],
    ['cover', 'Cover', 'small', '40', '1.5'],
    ['anchor', 'Extra starter or bend', 'small', '0', '0'],
    COUNT,
  ],
  Lintel: beamFields('150', '225', '1.5', '5'),
  'Ring Beam': beamFields('230', '300', '12', '40'),
  Staircase: [
    ['length', 'Inclined waist length', 'length', '3.6', '12'],
    ['width', 'Stair width', 'length', '1.0', '3.5'],
    ['thickness', 'Waist slab thickness', 'small', '150', '6'],
    ['steps', 'Number of steps (risers)', 'number', '14', '14'],
    ['dia', 'Main waist bar size - tap to select', 'bar', '12', '4'],
    ['lacingDia', 'Distribution / step bar size', 'bar', '10', '3'],
    ['lacingSpacing', 'Bar spacing', 'small', '150', '6'],
    ['cover', 'Cover', 'small', '25', '1'],
    ['anchor', 'Top & bottom landing anchor', 'small', '300', '12'],
    COUNT,
  ],
  'Water Tank': [
    ['length', 'Internal tank length', 'length', '3.0', '10'],
    ['width', 'Internal tank width', 'length', '2.0', '7'],
    ['depth', 'Wall height', 'length', '1.8', '6'],
    ['wallThick', 'Wall & base thickness', 'small', '200', '8'],
    ['dia', 'Main bar size - tap to select', 'bar', '12', '4'],
    ['lacingDia', 'Distribution bar size', 'bar', '10', '3'],
    ['lacingSpacing', 'Bar spacing', 'small', '150', '6'],
    ['layers', 'Mesh layers (1 or 2)', 'number', '2', '2'],
    ['cover', 'Cover', 'small', '40', '1.5'],
    COUNT,
  ],
};

export const PRO_MEMBERS = ['Lintel', 'Ring Beam', 'Staircase', 'Water Tank'];

export const OPTIONAL = ['bend', 'anchor'];

export function sectionOf(type, key) {
  if (['length', 'width', 'depth', 'thickness', 'wallThick', 'steps'].includes(key)) return `1. ${type} size`;
  if (key === 'count') return 'Quantity';
  if (['cover', 'bend', 'anchor'].includes(key)) return 'Concrete cover and bends';
  if (key.startsWith('lacing')) return 'Distribution / Lacing';
  if (key.startsWith('top')) return '2. Top rods';
  if (key.startsWith('bottom')) return '3. Bottom rods';
  if (key.startsWith('main')) return '2. Upright rods';
  if (key.startsWith('tie')) return ['Beam', 'Lintel', 'Ring Beam'].includes(type) ? '4. Stirrups (iron loops)' : '3. Ties (iron loops)';
  return '2. Main iron rods';
}

export const defaults = (type, units) =>
  Object.fromEntries(FIELDS[type].map(([k, , kind, metric, imperial]) =>
    [k, kind === 'bar' ? (units === 'metric' ? metric : imperial) : '']));

export const BLANK_MEANS = { count: '1', layers: '1', lacingLayers: '1', bend: '0', anchor: '0', steps: '12' };

export function placeholderFor(type, key, units) {
  const m = units === 'metric';
  if (key === 'bend') return type === 'Footing' ? `e.g. ${m ? 150 : 6} (empty = 0)` : 'Empty = 0';
  if (key === 'anchor') return `e.g. ${m ? 200 : 8} (empty = 0)`;
  if (BLANK_MEANS[key]) return `Empty = ${BLANK_MEANS[key]}`;
  const field = FIELDS[type].find(([k]) => k === key);
  const sample = m ? field?.[3] : field?.[4];
  return sample ? `e.g. ${sample}` : '';
}

export function readValues(type, form, units) {
  const system = SYSTEMS[units];
  const values = {};
  for (const [key, , kind] of FIELDS[type]) {
    const label = infoFor(type, key, units)[0];
    const text = String(form[key] ?? '').trim() || BLANK_MEANS[key] || '';
    const n = text === '' ? NaN : Number(text.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || (n === 0 && !OPTIONAL.includes(key))) throw new Error(`Check "${label}"`);
    if (key === 'lacingSpacing' && n > 0 && n < system.minSpacing) throw new Error(`${label} must be at least ${system.minSpacing} ${system.small.unit}`);
    if (kind === 'bar') {
      const bar = system.bars.find((b) => barKey(b) === n);
      if (!bar) throw new Error(`${label}: use ${system.bars.map(barKey).join(', ')}`);
      values[key] = bar; continue;
    }
    if ((key === 'count' || key === 'steps' || /Qty$/.test(key)) && !Number.isInteger(n)) throw new Error(`"${label}" must be a whole number`);
    if ((key === 'layers' || key === 'lacingLayers') && n !== 1 && n !== 2) throw new Error(`"${label}" must be 1 or 2`);
    if (key !== 'lacingSpacing' && /spacing/i.test(key) && n < system.minSpacing) throw new Error(`${label} must be at least ${system.minSpacing} ${system.small.unit}`);
    values[key] = kind === 'number' ? n : n * system[kind].toSI;
  }
  return values;
}

export function infoFor(type, key, units) {
  const m = units === 'metric';
  const thing = type.toLowerCase();
  const sizeHelp = m ? 'Tap to select thickness. Y12 = 12mm.' : 'Tap to select bar number. #4 = 1/2 in.';
  const isBeamLike = ['Beam', 'Lintel', 'Ring Beam'].includes(type);
  const loop = isBeamLike ? 'stirrup' : 'tie';
  const map = {
    length: [`${type} length`, 'Measure end to end.', m ? 'Example: 4' : 'Example: 13'],
    width: [`${type} width`, 'Measure across width.', m ? 'Example: 230' : 'Example: 10'],
    depth: [type === 'Water Tank' ? 'Tank wall height' : 'Depth / Height', 'Vertical height.', m ? 'Example: 450' : 'Example: 18'],
    thickness: ['Member thickness', 'Concrete thickness (for concrete & formwork).', m ? 'Example: 150' : 'Example: 6'],
    wallThick: ['Wall & base thickness', 'Concrete thickness.', m ? 'Example: 200' : 'Example: 8'],
    steps: ['Number of steps (risers)', 'Total risers in this flight.', 'Example: 14'],
    dia: ['Main iron bar size', sizeHelp, m ? 'Y12' : '#4'],
    lacingDia: ['Distribution / lacing bar size', sizeHelp, m ? 'Y10' : '#3'],
    lacingSpacing: ['Bar spacing (gap)', 'Center-to-center spacing.', m ? 'Example: 150' : 'Example: 6'],
    lacingLayers: ['Lacing layers', '1 or 2 layers.', 'Example: 1'],
    layers: ['Mesh layers', '1 for single net, 2 for double net.', 'Example: 1'],
    cover: ['Concrete cover', 'Clear concrete protection.', m ? 'Example: 25' : 'Example: 1'],
    bend: ['Bent-up end', 'Height of folded end.', m ? 'Example: 150' : 'Example: 6'],
    anchor: ['Anchorage / starter length', 'Extra length into support.', m ? 'Example: 200' : 'Example: 8'],
    topQty: ['Top bars count', 'Rods along top.', 'Example: 2'],
    topDia: ['Top bar size', sizeHelp, m ? 'Y12' : '#4'],
    bottomQty: ['Bottom bars count', 'Rods along bottom.', 'Example: 3'],
    bottomDia: ['Bottom bar size', sizeHelp, m ? 'Y16' : '#5'],
    mainQty: ['Upright bars count', 'Vertical bars in column.', 'Example: 4'],
    mainDia: ['Main bar size', sizeHelp, m ? 'Y16' : '#6'],
    tieDia: [`${loop} size`, sizeHelp, m ? 'Y8' : '#3'],
    tieSpacing: [`${loop} spacing`, 'Distance between loops.', m ? 'Example: 200' : 'Example: 8'],
    count: [`How many ${thing}s?`, 'Number of identical members.', 'Example: 1'],
  };
  return map[key] || [key, '', ''];
}
