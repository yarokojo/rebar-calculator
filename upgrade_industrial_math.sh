#!/usr/bin/env bash
set -e
cd ~/rebar-calculator

mkdir -p src/logic tests

# 1. Update fields.js with explicit thickness for Slab & Footing
cat << 'REBAR_EOF' > src/logic/fields.js
import { SYSTEMS, barKey } from './systems';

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
REBAR_EOF

# 2. Update calculate.js with BS 8666 link lengths and shape codes
cat << 'REBAR_EOF' > src/logic/calculate.js
import { SYSTEMS, metricBar } from './systems';

export const spaces = (distance, spacing) => Math.ceil(distance / spacing - 1e-9);
export const countBars = (distance, spacing) => spaces(distance, spacing) + 1;

export function pieces(length, stock, lap) {
  if (length <= stock + 1e-9) return [length];
  if (stock - lap <= 0) throw new Error('Stock bar length must be longer than lap length');
  const n = Math.ceil((length - lap) / (stock - lap) - 1e-9);
  const total = length + (n - 1) * lap;
  return [...Array(n - 1).fill(stock), total - (n - 1) * stock];
}

export const group = (label, bar, qty, length, shapeCode = '00') => ({ label, bar, qty, length, shapeCode });

export const stirrupLength = (width, depth, cover, d) => {
  const w = width - 2 * cover;
  const h = depth - 2 * cover;
  const hookMm = Math.max(10 * d, 90);
  return (2 * (w + h) + 2 * hookMm - 2 * d) / 1000;
};

export function calculate(type, v) {
  const c = v.cover / 1000;

  if (type === 'Slab' || type === 'Footing') {
    const x = v.length - 2 * c;
    const y = v.width - 2 * c;
    if (x <= 0 || y <= 0) throw new Error('Cover is too large for this size');
    const bend = (2 * (v.bend || 0)) / 1000;
    const shapeCode = (v.bend || 0) > 0 ? '11' : '00';
    const gap = v.lacingSpacing / 1000;
    const distBar = v.lacingDia || v.dia;
    const distLayers = v.lacingDia ? (v.lacingLayers || v.layers) : v.layers;
    return [
      group('Bars along length (Main)', v.dia, countBars(y, gap) * v.layers * v.count, x + bend, shapeCode),
      group('Bars along width (Lacing)', distBar, countBars(x, gap) * distLayers * v.count, y + bend, shapeCode),
    ];
  }

  if (type === 'Staircase') {
    const gap = v.lacingSpacing / 1000;
    const anchor = (2 * (v.anchor || 0)) / 1000;
    const mainQty = countBars(v.width - 2 * c, gap) * v.count;
    const distQty = countBars(v.length, gap) * v.count;
    const stepNosings = v.steps * v.count;
    return [
      group('Main inclined waist bars', v.dia, mainQty, v.length + anchor, anchor > 0 ? '11' : '00'),
      group('Distribution & step bars', v.lacingDia, distQty + stepNosings, Math.max(0.2, v.width - 2 * c), '00'),
    ];
  }

  if (type === 'Water Tank') {
    const gap = v.lacingSpacing / 1000;
    const layers = v.layers || 2;
    const L = v.length;
    const W = v.width;
    const H = v.depth;
    const starter = 0.45;
    const baseLong = countBars(W, gap) * layers * v.count;
    const baseShort = countBars(L, gap) * layers * v.count;
    const perimeter = 2 * (L + W);
    const wallVert = countBars(perimeter, gap) * layers * v.count;
    const wallHoriz = countBars(H, gap) * layers * v.count;
    return [
      group('Base slab main bars', v.dia, baseLong + baseShort, (L + W) / 2, '00'),
      group('Wall vertical bars (+ starter)', v.dia, wallVert, H + starter, '11'),
      group('Wall horizontal ring bars', v.lacingDia, wallHoriz, perimeter + 0.6, '51'),
    ];
  }

  if (v.width <= 2 * v.cover || v.depth <= 2 * v.cover) {
    throw new Error('Cover is too large for this section');
  }
  const tie = stirrupLength(v.width, v.depth, v.cover, v.tieDia.d);

  if (['Beam', 'Lintel', 'Ring Beam'].includes(type)) {
    const run = v.length - 2 * c;
    if (run <= 0) throw new Error(`${type} is too short`);
    const anchor = (2 * (v.anchor || 0)) / 1000;
    const barShape = anchor > 0 ? '11' : '00';
    return [
      group('Top bars', v.topDia, v.topQty * v.count, run + anchor, barShape),
      group('Bottom bars', v.bottomDia, v.bottomQty * v.count, run + anchor, barShape),
      group('Stirrups', v.tieDia, countBars(run, v.tieSpacing / 1000) * v.count, tie, '51'),
    ];
  }

  const run = v.length - 2 * c;
  if (run <= 0) throw new Error('Column is too short');
  return [
    { ...group('Main bars (with one lap)', v.mainDia, v.mainQty * v.count, v.length + (v.anchor || 0) / 1000, '11'), addLap: true },
    group('Ties', v.tieDia, countBars(run, v.tieSpacing / 1000) * v.count, tie, '51'),
  ];
}

export const upgrade = (g) => ({
  ...(g.bar ? g : { ...g, bar: metricBar(g.d) }),
  shapeCode: g.shapeCode || '00',
});

export const applyLaps = (items, lapBySystem) =>
  items.map((item) => ({
    ...item,
    groups: item.groups.map(upgrade).map((g) =>
      g.addLap ? { ...g, length: g.length + lapBySystem[g.bar.size ? 'imperial' : 'metric'] } : g
    ),
  }));

export const STOCK_LIMITS = { metric: [3, 30], imperial: [10, 100] };

export function readStockAndLap(units, stockText, lapText) {
  const sys = SYSTEMS[units];
  const unit = sys.length.unit;
  const [min, max] = STOCK_LIMITS[units];
  const stock = Number((String(stockText ?? '').trim() || sys.defaultStock).replace(',', '.'));
  const lap = Number((String(lapText ?? '').trim() || sys.defaultLap).replace(',', '.'));
  if (!Number.isFinite(stock) || stock < min || stock > max) {
    throw new Error(`Stock bar length must be between ${min} and ${max} ${unit}`);
  }
  if (!Number.isFinite(lap) || lap <= 0 || lap > stock / 2) {
    throw new Error(`Lap length must be more than 0 and not more than half the stock bar (${unit})`);
  }
  return { stockSI: stock * sys.length.toSI, lapSI: lap * sys.length.toSI };
}

export function patternsOf(rods) {
  const found = new Map();
  rods.forEach((rod) => {
    const cuts = [];
    rod.cuts.forEach(({ len, tag }) => {
      const same = cuts.find((c) => c.tag === tag && Math.abs(c.len - len) < 1e-6);
      if (same) same.qty += 1;
      else cuts.push({ len, tag, qty: 1 });
    });
    const key = cuts.map((c) => `${c.qty}|${c.len.toFixed(6)}|${c.tag}`).join(';');
    if (found.has(key)) found.get(key).count += 1;
    else found.set(key, { count: 1, cuts, left: Math.max(0, rod.left) });
  });
  return [...found.values()];
}

export function summarise(items, stockBySystem, lapBySystem) {
  const byBar = {};
  let markCounter = 1;
  items.forEach((item, index) =>
    item.groups.map(upgrade).forEach((g) => {
      const system = g.bar.size ? 'imperial' : 'metric';
      const entry = (byBar[g.bar.name] = byBar[g.bar.name] || { bar: g.bar, system, list: [] });
      const cut = pieces(g.length, stockBySystem[system], lapBySystem[system]);
      const mark = String(markCounter++).padStart(2, '0');
      const tag = `MK${mark} · ${index + 1}. ${item.type} - ${g.label} [SC ${g.shapeCode}]`;
      for (let i = 0; i < g.qty; i++) entry.list.push(...cut.map((len) => ({ len, tag })));
    })
  );
  return Object.values(byBar)
    .sort((a, b) => a.bar.d - b.bar.d)
    .map(({ bar, system, list }) => {
      const stock = stockBySystem[system];
      const rods = [];
      let metres = 0;
      list.sort((a, b) => b.len - a.len).forEach((piece) => {
        metres += piece.len;
        let rod = rods.find((r) => r.left >= piece.len - 1e-9);
        if (!rod) rods.push((rod = { left: stock, cuts: [] }));
        rod.left -= piece.len;
        rod.cuts.push(piece);
      });
      return {
        bar, system, stock, metres, netKg: metres * bar.kgm,
        bars: rods.length, buyKg: rods.length * stock * bar.kgm, patterns: patternsOf(rods),
      };
    });
}
REBAR_EOF

# 3. Use explicit slab/footing/staircase thickness in concrete.js
cat << 'REBAR_EOF' > src/logic/concrete.js
import { SYSTEMS } from './systems';

export function estimateConcreteAndFormwork(items, mixRatio = '1:2:4') {
  let volumeM3 = 0;
  let formworkM2 = 0;

  items.forEach((item) => {
    const sys = SYSTEMS[item.units || 'imperial'];
    const raw = item.raw || {};
    const n = (k, def = 0) => {
      const v = Number(String(raw[k] ?? '').replace(',', '.'));
      return Number.isFinite(v) && v > 0 ? v : def;
    };
    const count = Math.max(1, n('count', item.count || 1));
    const L = n('length') * sys.length.toSI;
    const W_len = n('width') * sys.length.toSI;
    const W_sm = (n('width') * sys.small.toSI) / 1000;
    const D_sm = (n('depth') * sys.small.toSI) / 1000;
    const H_len = n('depth') * sys.length.toSI;
    const thickM = (n('thickness', item.type === 'Footing' ? 300 : 150) * sys.small.toSI) / 1000;

    if (item.type === 'Slab') {
      volumeM3 += L * W_len * thickM * count;
      formworkM2 += (L * W_len + 2 * (L + W_len) * thickM) * count;
    } else if (item.type === 'Footing') {
      volumeM3 += L * W_len * thickM * count;
      formworkM2 += 2 * (L + W_len) * thickM * count;
    } else if (['Beam', 'Lintel', 'Ring Beam'].includes(item.type)) {
      volumeM3 += L * W_sm * D_sm * count;
      formworkM2 += L * (W_sm + 2 * D_sm) * count;
    } else if (item.type === 'Column') {
      volumeM3 += L * W_sm * D_sm * count;
      formworkM2 += 2 * (W_sm + D_sm) * L * count;
    } else if (item.type === 'Staircase') {
      const steps = n('steps', 12);
      volumeM3 += (L * W_len * thickM + steps * 0.5 * 0.25 * 0.175 * W_len) * count;
      formworkM2 += (L * W_len + steps * 0.175 * W_len) * count;
    } else if (item.type === 'Water Tank') {
      const t = (n('wallThick', 200) * sys.small.toSI) / 1000;
      const perim = 2 * (L + W_len);
      volumeM3 += ((L + 2 * t) * (W_len + 2 * t) * t + perim * H_len * t) * count;
      formworkM2 += perim * H_len * 2 * count;
    }
  });

  const dryVol = volumeM3 * 1.54;
  const parts = mixRatio === '1:1.5:3' ? [1, 1.5, 3] : [1, 2, 4];
  const totalParts = parts[0] + parts[1] + parts[2];
  const cementM3 = (dryVol * parts[0]) / totalParts;
  const cementBags = Math.ceil(cementM3 / 0.035);
  const sandM3 = (dryVol * parts[1]) / totalParts;
  const stoneM3 = (dryVol * parts[2]) / totalParts;
  const boards = Math.ceil((formworkM2 * 1.15) / 1.1);

  return { volumeM3, formworkM2, cementBags, sandM3, stoneM3, boards, mixRatio };
}
REBAR_EOF

# 4. Unit test suite using Node built-in test runner
cat << 'REBAR_EOF' > tests/calc.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, pieces, summarise, applyLaps } from '../src/logic/calculate.js';
import { SYSTEMS } from '../src/logic/systems.js';
import { estimateConcreteAndFormwork } from '../src/logic/concrete.js';

test('slab lacing calculates two perpendicular directions without double counting', () => {
  const y12 = SYSTEMS.metric.bars.find((b) => b.d === 12);
  const y10 = SYSTEMS.metric.bars.find((b) => b.d === 10);
  const groups = calculate('Slab', {
    length: 5,
    width: 4,
    thickness: 150,
    dia: y12,
    lacingDia: y10,
    lacingSpacing: 200,
    lacingLayers: 1,
    cover: 25,
    layers: 1,
    bend: 0,
    count: 1,
  });
  assert.equal(groups.length, 2);
  assert.equal(groups[0].bar.name, 'Y12');
  assert.equal(groups[1].bar.name, 'Y10');
});

test('pieces splits rods longer than stock using lap allowance', () => {
  const cuts = pieces(14, 9.144, 1.0);
  assert.equal(cuts.length, 2);
  assert.ok(cuts[0] <= 9.144);
});

test('concrete volume responds to explicit thickness input', () => {
  const thin = estimateConcreteAndFormwork([
    { type: 'Slab', count: 1, units: 'metric', raw: { length: '5', width: '4', thickness: '150', count: '1' } },
  ]);
  const thick = estimateConcreteAndFormwork([
    { type: 'Slab', count: 1, units: 'metric', raw: { length: '5', width: '4', thickness: '200', count: '1' } },
  ]);
  assert.ok(thick.volumeM3 > thin.volumeM3);
  assert.equal(Number((thick.volumeM3 - thin.volumeM3).toFixed(2)), 1.0);
});

test('summarise produces bar marks and stock totals', () => {
  const y16 = SYSTEMS.metric.bars.find((b) => b.d === 16);
  const y8 = SYSTEMS.metric.bars.find((b) => b.d === 8);
  const items = [
    {
      type: 'Beam',
      count: 1,
      units: 'metric',
      groups: [
        { label: 'Top bars', bar: y16, qty: 2, length: 4, shapeCode: '00' },
        { label: 'Stirrups', bar: y8, qty: 10, length: 1.2, shapeCode: '51' },
      ],
    },
  ];
  const lapped = applyLaps(items, { metric: 1, imperial: 1 });
  const res = summarise(lapped, { metric: 12, imperial: 12 }, { metric: 1, imperial: 1 });
  assert.equal(res.length, 2);
  assert.ok(res[0].patterns[0].cuts[0].tag.includes('MK'));
});
REBAR_EOF

echo "Industrial math and unit tests installed."
