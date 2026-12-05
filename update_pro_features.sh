#!/usr/bin/env bash
set -e
cd ~/rebar-calculator

mkdir -p src/components src/hooks src/logic src/screens

# 1. Pro status hook (free vs pro gate, ready for Google Play Billing / dev build)
cat << 'REBAR_EOF' > src/hooks/usePro.js
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PRO_KEY = 'rebar_pro_unlocked';

export function usePro() {
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PRO_KEY).then((v) => {
      if (v === 'true') setIsPro(true);
    }).catch(() => {});
  }, []);

  const setProStatus = (val) => {
    const next = Boolean(val);
    setIsPro(next);
    AsyncStorage.setItem(PRO_KEY, next ? 'true' : 'false').catch(() => {});
  };

  return { isPro, setProStatus };
}
REBAR_EOF

# 2. Update systems & fields for Staircase, Lintel, Ring Beam, Water Tank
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
  const cut = 2 * (ring[0] + ring[1]) + (8 * bar.d) / system.small.toSI;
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

export const mesh = (cover, bend) => [
  ['length', 'Length', 'length', '', ''],
  ['width', 'Width', 'length', '', ''],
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
  Slab: mesh(['25', '0.75'], ['0', '0']),
  Footing: mesh(['50', '3'], ['150', '6']),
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
  if (['length', 'width', 'depth', 'wallThick', 'steps'].includes(key)) return `1. ${type} size`;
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

# 3. Extend calculate.js to support Lintel, Ring Beam, Staircase, Water Tank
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

export const group = (label, bar, qty, length) => ({ label, bar, qty, length });

export const stirrupLength = (width, depth, cover, d) =>
  (2 * (width - 2 * cover + (depth - 2 * cover)) + 8 * d) / 1000;

export function calculate(type, v) {
  const c = v.cover / 1000;

  if (type === 'Slab' || type === 'Footing') {
    const x = v.length - 2 * c;
    const y = v.width - 2 * c;
    if (x <= 0 || y <= 0) throw new Error('Cover is too large for this size');
    const bend = (2 * (v.bend || 0)) / 1000;
    const gap = v.lacingSpacing / 1000;
    const out = [
      group('Bars along length', v.dia, countBars(y, gap) * v.layers * v.count, x + bend),
      group('Bars along width', v.dia, countBars(x, gap) * v.layers * v.count, y + bend),
    ];
    if (v.lacingDia) {
      const laceQty = countBars(y, gap) * (v.lacingLayers || 1) * v.count;
      out.push(group('Lacing bars', v.lacingDia, laceQty, x + bend));
    }
    return out;
  }

  if (type === 'Staircase') {
    const gap = v.lacingSpacing / 1000;
    const anchor = (2 * (v.anchor || 0)) / 1000;
    const mainQty = countBars(v.width - 2 * c, gap) * v.count;
    const distQty = countBars(v.length, gap) * v.count;
    const stepNosings = v.steps * v.count;
    return [
      group('Main inclined waist bars', v.dia, mainQty, v.length + anchor),
      group('Distribution & step bars', v.lacingDia, distQty + stepNosings, Math.max(0.2, v.width - 2 * c)),
    ];
  }

  if (type === 'Water Tank') {
    const gap = v.lacingSpacing / 1000;
    const layers = v.layers || 2;
    const L = v.length;
    const W = v.width;
    const H = v.depth;
    const starter = 0.45; // wall-to-base starter lap
    const baseLong = countBars(W, gap) * layers * v.count;
    const baseShort = countBars(L, gap) * layers * v.count;
    const perimeter = 2 * (L + W);
    const wallVert = countBars(perimeter, gap) * layers * v.count;
    const wallHoriz = countBars(H, gap) * layers * v.count;
    return [
      group('Base slab main bars', v.dia, baseLong + baseShort, (L + W) / 2),
      group('Wall vertical bars (+ starter)', v.dia, wallVert, H + starter),
      group('Wall horizontal ring bars', v.lacingDia, wallHoriz, perimeter + 0.6),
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
    return [
      group('Top bars', v.topDia, v.topQty * v.count, run + anchor),
      group('Bottom bars', v.bottomDia, v.bottomQty * v.count, run + anchor),
      group('Stirrups', v.tieDia, countBars(run, v.tieSpacing / 1000) * v.count, tie),
    ];
  }

  const run = v.length - 2 * c;
  if (run <= 0) throw new Error('Column is too short');
  return [
    { ...group('Main bars (with one lap)', v.mainDia, v.mainQty * v.count, v.length + (v.anchor || 0) / 1000), addLap: true },
    group('Ties', v.tieDia, countBars(run, v.tieSpacing / 1000) * v.count, tie),
  ];
}

export const upgrade = (g) => (g.bar ? g : { ...g, bar: metricBar(g.d) });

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
  items.forEach((item, index) =>
    item.groups.map(upgrade).forEach((g) => {
      const system = g.bar.size ? 'imperial' : 'metric';
      const entry = (byBar[g.bar.name] = byBar[g.bar.name] || { bar: g.bar, system, list: [] });
      const cut = pieces(g.length, stockBySystem[system], lapBySystem[system]);
      const tag = `${index + 1}. ${item.type} - ${g.label}`;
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

# 4. Concrete & Formwork Estimator logic + component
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

    if (item.type === 'Slab') {
      const thick = 0.15; // standard 150mm (6 in) slab thickness
      volumeM3 += L * W_len * thick * count;
      formworkM2 += (L * W_len + 2 * (L + W_len) * thick) * count;
    } else if (item.type === 'Footing') {
      const thick = 0.3; // 300mm pad footing
      volumeM3 += L * W_len * thick * count;
      formworkM2 += 2 * (L + W_len) * thick * count;
    } else if (['Beam', 'Lintel', 'Ring Beam'].includes(item.type)) {
      volumeM3 += L * W_sm * D_sm * count;
      formworkM2 += L * (W_sm + 2 * D_sm) * count;
    } else if (item.type === 'Column') {
      volumeM3 += L * W_sm * D_sm * count;
      formworkM2 += 2 * (W_sm + D_sm) * L * count;
    } else if (item.type === 'Staircase') {
      const waist = 0.15;
      const steps = n('steps', 12);
      volumeM3 += (L * W_len * waist + steps * 0.5 * 0.25 * 0.175 * W_len) * count;
      formworkM2 += (L * W_len + steps * 0.175 * W_len) * count;
    } else if (item.type === 'Water Tank') {
      const t = (n('wallThick', 200) * sys.small.toSI) / 1000;
      const perim = 2 * (L + W_len);
      volumeM3 += ((L + 2 * t) * (W_len + 2 * t) * t + perim * H_len * t) * count;
      formworkM2 += perim * H_len * 2 * count;
    }
  });

  // Dry volume factor 1.54; 1 bag cement = 0.035 m3 (50 kg)
  const dryVol = volumeM3 * 1.54;
  const parts = mixRatio === '1:1.5:3' ? [1, 1.5, 3] : [1, 2, 4];
  const totalParts = parts[0] + parts[1] + parts[2];
  const cementM3 = (dryVol * parts[0]) / totalParts;
  const cementBags = Math.ceil(cementM3 / 0.035);
  const sandM3 = (dryVol * parts[1]) / totalParts;
  const stoneM3 = (dryVol * parts[2]) / totalParts;
  // Standard 1ft x 12ft (0.3m x 3.66m = 1.1 m2) formwork board + 15% waste
  const boards = Math.ceil((formworkM2 * 1.15) / 1.1);

  return { volumeM3, formworkM2, cementBags, sandM3, stoneM3, boards, mixRatio };
}
REBAR_EOF

cat << 'REBAR_EOF' > src/components/ConcreteFormworkEstimate.js
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { estimateConcreteAndFormwork } from '../logic/concrete';
import { useTheme } from '../theme/themes';

export function ConcreteFormworkEstimate({ items }) {
  const { styles } = useTheme();
  const [mix, setMix] = useState('1:2:4');
  const est = estimateConcreteAndFormwork(items, mix);

  return (
    <View style={styles.summaryCard}>
      <Text style={styles.cardTitle}>Concrete & Formwork Estimate</Text>
      <View style={styles.tabs}>
        {['1:2:4', '1:1.5:3'].map((ratio) => (
          <Pressable
            key={ratio}
            style={[styles.tab, mix === ratio && styles.tabOn]}
            onPress={() => setMix(ratio)}
          >
            <Text style={[styles.tabText, mix === ratio && styles.white]}>
              Mix {ratio} ({ratio === '1:2:4' ? 'Standard' : 'High Strength'})
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Wet concrete volume</Text>
        <Text style={styles.costValue}>{est.volumeM3.toFixed(2)} m³</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Cement (50 kg bags)</Text>
        <Text style={styles.costValue}>{est.cementBags} bags</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Sharp Sand</Text>
        <Text style={styles.costValue}>{est.sandM3.toFixed(2)} m³</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Crushed Stones / Chippings</Text>
        <Text style={styles.costValue}>{est.stoneM3.toFixed(2)} m³</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Formwork / Shuttering area</Text>
        <Text style={styles.costValue}>{est.formworkM2.toFixed(1)} m² (~{est.boards} boards)</Text>
      </View>
      <Text style={styles.hint}>Includes 54% dry bulkage factor and 15% formwork wastage.</Text>
    </View>
  );
}
REBAR_EOF

# 5. Saved Price List & Supplier Directory Screen
cat << 'REBAR_EOF' > src/screens/PriceListScreen.js
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/themes';

export const PRICE_BOOK_KEY = 'rebar_saved_price_book';

export function PriceListScreen({ visible, onClose, onApplyToProject }) {
  const { styles } = useTheme();
  const [supplier, setSupplier] = useState('');
  const [phone, setPhone] = useState('');
  const [rates, setRates] = useState({
    Y8: '', Y10: '', Y12: '', Y16: '', Y20: '', Y25: '',
    '#3': '', '#4': '', '#5': '', '#6': '', '#8': '',
  });

  useEffect(() => {
    AsyncStorage.getItem(PRICE_BOOK_KEY).then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.supplier) setSupplier(parsed.supplier);
      if (parsed.phone) setPhone(parsed.phone);
      if (parsed.rates) setRates((r) => ({ ...r, ...parsed.rates }));
    }).catch(() => {});
  }, [visible]);

  const saveBook = () => {
    AsyncStorage.setItem(PRICE_BOOK_KEY, JSON.stringify({ supplier, phone, rates }))
      .then(() => Alert.alert('Saved', 'Default rod prices and supplier info saved.'))
      .catch(() => {});
  };

  const applyNow = () => {
    const clean = Object.fromEntries(Object.entries(rates).filter(([, v]) => String(v).trim() !== ''));
    onApplyToProject(clean);
    Alert.alert('Applied', 'Saved rod prices applied to your current project.');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Saved Price List & Supplier</Text>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Preferred Supplier</Text>
              <Text style={styles.label}>Hardware / Depot Name</Text>
              <TextInput style={styles.input} value={supplier} onChangeText={setSupplier} placeholder="e.g. Tema Steel Depot" placeholderTextColor="#9CA3AF" />
              <Text style={styles.label}>Supplier Phone</Text>
              <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="e.g. 024 000 0000" placeholderTextColor="#9CA3AF" />
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Default Rod Unit Prices (GH₵)</Text>
              {Object.keys(rates).map((bar) => (
                <View key={bar} style={styles.costLine}>
                  <Text style={[styles.label, { flex: 1 }]}>{bar} rod price</Text>
                  <TextInput
                    style={[styles.input, { width: 130, marginBottom: 4 }]}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    value={rates[bar]}
                    onChangeText={(t) => setRates((r) => ({ ...r, [bar]: t }))}
                  />
                </View>
              ))}
            </View>
            <Pressable style={styles.button} onPress={saveBook}><Text style={styles.buttonText}>Save Price Book</Text></Pressable>
            {onApplyToProject && (
              <Pressable style={styles.secondaryButton} onPress={applyNow}><Text style={styles.secondaryButtonText}>Apply Saved Prices to Current Project</Text></Pressable>
            )}
            <Pressable style={styles.secondaryButton} onPress={onClose}><Text style={styles.secondaryButtonText}>Close</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
REBAR_EOF

# 6. Formal Quotation Generator Modal (Business Name, Client, Printable/Shareable Quote)
cat << 'REBAR_EOF' > src/components/QuoteModal.js
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { estimateConcreteAndFormwork } from '../logic/concrete';
import { estimateCost } from '../logic/cost';
import { money, rodsText } from '../logic/format';
import { useTheme } from '../theme/themes';

const BIZ_KEY = 'rebar_business_profile';

export function QuoteModal({ visible, onClose, projectName, items, summary, price, costs, units }) {
  const { styles } = useTheme();
  const [bizName, setBizName] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [clientName, setClientName] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(BIZ_KEY).then((raw) => {
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.bizName) setBizName(d.bizName);
      if (d.bizPhone) setBizPhone(d.bizPhone);
    }).catch(() => {});
  }, []);

  const est = estimateCost(summary, price, costs, units);
  const conc = estimateConcreteAndFormwork(items);

  const buildQuoteText = () => {
    AsyncStorage.setItem(BIZ_KEY, JSON.stringify({ bizName, bizPhone })).catch(() => {});
    const date = new Date().toLocaleDateString();
    const lines = [
      '====================================',
      (bizName || 'STRUCTURAL STEEL & WORKS QUOTATION').toUpperCase(),
      bizPhone ? `Tel: ${bizPhone}` : '',
      `Date: ${date}`,
      clientName ? `Client: ${clientName}` : '',
      `Project: ${projectName}`,
      '====================================',
      '',
      '1. REINFORCEMENT STEEL (REBAR)',
      ...est.rods.map((r) => `• ${r.name}: ${rodsText(r.qty)} @ ${money(r.each)} = ${money(r.total)}`),
      `• Binding wire: ${est.wireQty} ${est.unit} @ ${money(est.wireEach)} = ${money(est.wireTotal)}`,
      `• Steel Bending & Tying Labour: ${money(est.labour)}`,
      `• Transport & Other: ${money(est.transport + est.other)}`,
      `SUBTOTAL REBAR: ${money(est.total)}`,
      '',
      '2. CONCRETE & FORMWORK ESTIMATE (Mix 1:2:4)',
      `• Concrete Volume: ${conc.volumeM3.toFixed(2)} m³`,
      `• Cement (50kg): ${conc.cementBags} bags`,
      `• Sand: ${conc.sandM3.toFixed(2)} m³ | Stones: ${conc.stoneM3.toFixed(2)} m³`,
      `• Formwork: ${conc.formworkM2.toFixed(1)} m² (~${conc.boards} boards)`,
      '====================================',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const shareQuote = () => {
    Share.share({ message: buildQuoteText() }).catch((e) => Alert.alert('Error', e.message));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Client Quotation</Text>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Business Header</Text>
              <Text style={styles.label}>Your Business / Contractor Name</Text>
              <TextInput style={styles.input} value={bizName} onChangeText={setBizName} placeholder="e.g. Kojo Steel & Construction" placeholderTextColor="#9CA3AF" />
              <Text style={styles.label}>Your Phone Number</Text>
              <TextInput style={styles.input} value={bizPhone} onChangeText={setBizPhone} keyboardType="phone-pad" placeholder="e.g. 024 123 4567" placeholderTextColor="#9CA3AF" />
              <Text style={styles.label}>Client Name</Text>
              <TextInput style={styles.input} value={clientName} onChangeText={setClientName} placeholder="e.g. Mr. Mensah" placeholderTextColor="#9CA3AF" />
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.cardTitle}>Quotation Preview</Text>
              <Text style={styles.line}>{buildQuoteText()}</Text>
            </View>
            <Pressable style={styles.button} onPress={shareQuote}><Text style={styles.buttonText}>Share / Export Quotation</Text></Pressable>
            <Pressable style={styles.secondaryButton} onPress={onClose}><Text style={styles.secondaryButtonText}>Close</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
REBAR_EOF

# 7. Backup & Restore Screen
cat << 'REBAR_EOF' > src/screens/BackupScreen.js
import React, { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/themes';

export function BackupScreen({ visible, onClose, onRestored }) {
  const { styles } = useTheme();
  const [importJson, setImportJson] = useState('');

  const exportBackup = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const entries = await AsyncStorage.multiGet(keys);
      const payload = JSON.stringify(Object.fromEntries(entries));
      await Share.share({ message: payload, title: 'Rebar App Backup' });
    } catch (e) {
      Alert.alert('Backup failed', e.message);
    }
  };

  const restoreBackup = async () => {
    try {
      const parsed = JSON.parse(importJson.trim());
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup text');
      const pairs = Object.entries(parsed).map(([k, v]) => [k, String(v)]);
      await AsyncStorage.multiSet(pairs);
      Alert.alert('Restored', 'Backup restored successfully. Restart or reload your project.');
      if (onRestored) onRestored();
      onClose();
    } catch (e) {
      Alert.alert('Restore error', 'Paste valid backup JSON text first.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Backup & Restore</Text>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Export All Projects & Prices</Text>
              <Text style={styles.hint}>Save a copy of all your projects, saved rod prices, and settings to WhatsApp, Email, or Notes.</Text>
              <Pressable style={styles.button} onPress={exportBackup}><Text style={styles.buttonText}>Export Backup</Text></Pressable>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Restore from Backup</Text>
              <Text style={styles.hint}>Paste your previously exported backup text below:</Text>
              <TextInput
                style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
                multiline
                value={importJson}
                onChangeText={setImportJson}
                placeholder='{"rebar_estimate": "..."}'
                placeholderTextColor="#9CA3AF"
              />
              <Pressable style={styles.secondaryButton} onPress={restoreBackup}><Text style={styles.secondaryButtonText}>Restore Data</Text></Pressable>
            </View>
            <Pressable style={styles.secondaryButton} onPress={onClose}><Text style={styles.secondaryButtonText}>Close</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
REBAR_EOF

# 8. Wire SettingsScreen with PriceList, Backup, and Pro Upgrade Lock
cat << 'REBAR_EOF' > src/screens/SettingsScreen.js
import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { THEMES, useTheme } from '../theme/themes';
import { BackupScreen } from './BackupScreen';
import { Guide } from './GuideScreen';
import { PriceListScreen } from './PriceListScreen';

export function Settings({ visible, onClose, isPro, setProStatus, onApplySavedPrices }) {
  const { styles, themeKey, setThemeKey } = useTheme();
  const [showGuide, setShowGuide] = useState(false);
  const [showPrices, setShowPrices] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Settings</Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pro Features ({isPro ? 'Unlocked' : 'Free Plan'})</Text>
            <Text style={styles.hint}>
              Pro unlocks Unlimited Projects, Staircase, Lintel, Ring Beam, Water Tank, Concrete & Formwork, Saved Price Book, Quotations, and Backup.
            </Text>
            <Pressable
              style={styles.button}
              onPress={() => {
                setProStatus(!isPro);
                Alert.alert(!isPro ? 'Pro Unlocked' : 'Switched to Free Plan', !isPro ? 'All Pro tools are now active.' : 'Free limits active.');
              }}
            >
              <Text style={styles.buttonText}>{isPro ? 'Pro Active (Tap to test Free mode)' : 'Unlock Pro Features'}</Text>
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Tools & Data</Text>
            <Pressable style={styles.secondaryButton} onPress={() => setShowPrices(true)}><Text style={styles.secondaryButtonText}>Saved Price List & Supplier</Text></Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setShowBackup(true)}><Text style={styles.secondaryButtonText}>Backup & Restore</Text></Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setShowGuide(true)}><Text style={styles.secondaryButtonText}>How to use (Guide)</Text></Pressable>
          </View>

          <Guide visible={showGuide} onClose={() => setShowGuide(false)} />
          <PriceListScreen visible={showPrices} onClose={() => setShowPrices(false)} onApplyToProject={onApplySavedPrices} />
          <BackupScreen visible={showBackup} onClose={() => setShowBackup(false)} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Theme</Text>
            {Object.entries(THEMES).map(([key, t]) => (
              <Pressable key={key} style={[styles.themeOption, themeKey === key && styles.themeOptionOn]} onPress={() => setThemeKey(key)}>
                <View style={[styles.themeDot, { backgroundColor: t.swatch }]} />
                <Text style={styles.themeName}>{t.name}</Text>
                <Text style={styles.themeTick}>{themeKey === key ? '✓' : ''}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={styles.button} onPress={onClose}><Text style={styles.buttonText}>Back to calculator</Text></Pressable>
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}
REBAR_EOF

# 9. Wire TotalSummaryScreen with Concrete & Formwork + Client Quotation
cat << 'REBAR_EOF' > src/screens/TotalSummaryScreen.js
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ConcreteFormworkEstimate } from '../components/ConcreteFormworkEstimate';
import { CostEstimate } from '../components/CostEstimate';
import { CuttingList } from '../components/CuttingList';
import { QuoteModal } from '../components/QuoteModal';
import { RebarVisualPreview } from '../components/RebarVisualPreview';
import { upgrade } from '../logic/calculate';
import { estimateCost } from '../logic/cost';
import { money, readAmount, rodsText } from '../logic/format';
import { useTheme } from '../theme/themes';

export function TotalSummaryScreen({ costs, setCosts, units, projectName, warning, items, summary, price, setPrice, onRemoveItem, onClearAll, onBackToCalculator, showLength, showWeight }) {
  const { styles } = useTheme();
  const [showEngineer, setShowEngineer] = useState(false);
  const [showCuts, setShowCuts] = useState(false);
  const [showCost, setShowCost] = useState(false);
  const [showConcrete, setShowConcrete] = useState(false);
  const [showQuote, setShowQuote] = useState(false);

  const priceOf = (s) => price[s.bar.name] ?? (s.system === 'metric' ? price[s.bar.d] : undefined) ?? '';
  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const netKg = summary.reduce((sum, s) => sum + s.netKg, 0);
  const buyKg = summary.reduce((sum, s) => sum + s.buyKg, 0);
  const estimate = estimateCost(summary, price, costs, units);
  const shopText = summary.map((s) => `${s.bars} ${s.bar.name}`).join(' and ');

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.between, { alignItems: 'center', marginBottom: 14 }]}>
        <Pressable style={styles.backPill} onPress={onBackToCalculator} hitSlop={8}><Text style={styles.backPillText}>← Calculator</Text></Pressable>
        <Text style={styles.screenBadge}>{items.length} {items.length === 1 ? 'member' : 'members'}</Text>
      </View>
      <Text style={styles.heading}>Total Order Summary</Text>
      <Text style={styles.subtitle}>📁 {projectName} · rebar shopping list</Text>
      {!!warning && <Text style={styles.warning}>{warning}</Text>}

      {summary.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No members added yet</Text>
          <Pressable style={[styles.button, { marginTop: 14 }]} onPress={onBackToCalculator}><Text style={styles.buttonText}>Add a member</Text></Pressable>
        </View>
      ) : (<>
        <View style={styles.laymanCard}>
          <Text style={styles.laymanTitle}>Buy {totalBars} Long Irons in total</Text>
          {summary.map((s) => (
            <Text key={s.bar.name} style={styles.laymanLine}>• Buy {s.bars} Long Irons ({s.bar.name})</Text>
          ))}
          <View style={styles.shopBox}>
            <Text style={styles.shopLabel}>What to tell the shop man:</Text>
            <Text style={styles.shopText}>“Give me {shopText}.”</Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroStat}><Text style={styles.heroLabel}>TOTAL STOCK RODS</Text><Text style={styles.heroValue}>{totalBars}</Text><Text style={styles.heroSub}>bars to buy</Text></View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}><Text style={styles.heroLabel}>ESTIMATED COST</Text><Text style={styles.heroValue}>{money(estimate.total)}</Text><Text style={styles.heroSub}>{estimate.missing.length ? 'some prices missing' : 'full estimate'}</Text></View>
          </View>
          <View style={styles.heroWeightRow}>
            <View style={styles.weightChip}><Text style={styles.weightChipLabel}>Weight to buy</Text><Text style={styles.weightChipValue}>{showWeight(buyKg)}</Text></View>
            <View style={styles.weightChip}><Text style={styles.weightChipLabel}>Net steel used</Text><Text style={styles.weightChipValue}>{showWeight(netKg)}</Text></View>
          </View>
        </View>

        <Pressable style={styles.button} onPress={() => setShowQuote(true)}>
          <Text style={styles.buttonText}>Create Client Quotation</Text>
        </Pressable>

        <Pressable style={styles.engineerToggle} onPress={() => setShowCost(!showCost)}>
          <Text style={styles.engineerToggleText}>{showCost ? 'Hide Full Cost Estimate ▲' : 'Enter Prices & Full Cost ▼'}</Text>
        </Pressable>
        {showCost && <CostEstimate summary={summary} price={price} setPrice={setPrice} costs={costs} setCosts={setCosts} units={units} projectName={projectName} />}

        <Pressable style={styles.engineerToggle} onPress={() => setShowConcrete(!showConcrete)}>
          <Text style={styles.engineerToggleText}>{showConcrete ? 'Hide Concrete & Formwork ▲' : 'Concrete & Formwork Estimate ▼'}</Text>
        </Pressable>
        {showConcrete && <ConcreteFormworkEstimate items={items} />}

        <Pressable style={styles.engineerToggle} onPress={() => setShowEngineer(!showEngineer)}>
          <Text style={styles.engineerToggleText}>{showEngineer ? 'Hide Engineer Details ▲' : 'Show Engineer Details ▼'}</Text>
        </Pressable>
        {showEngineer && summary.map((s) => {
          const unitPrice = readAmount(priceOf(s)) || 0;
          return (
            <View key={s.bar.name} style={styles.summaryCard}>
              <View style={[styles.between, { alignItems: 'center', marginBottom: 8 }]}>
                <View style={styles.barBadge}><Text style={styles.barBadgeText}>{s.bar.name}</Text></View>
                <Text style={styles.buyCountText}>{rodsText(s.bars)} ({showLength(s.stock, s.system)})</Text>
              </View>
              <View style={styles.priceRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.priceLabel}>Price per {s.bar.name} rod (GH₵)</Text>
                  <TextInput style={[styles.input, { marginBottom: 0 }]} keyboardType="decimal-pad" placeholder="0.00" value={priceOf(s)} onChangeText={(text) => setPrice((p) => ({ ...p, [s.bar.name]: text }))} />
                </View>
                <View style={styles.lineTotalBox}><Text style={styles.priceLabel}>Subtotal</Text><Text style={styles.lineTotalValue}>GH₵{(s.bars * unitPrice).toFixed(2)}</Text></View>
              </View>
            </View>
          );
        })}

        <Pressable style={styles.engineerToggle} onPress={() => setShowCuts(!showCuts)}>
          <Text style={styles.engineerToggleText}>{showCuts ? 'Hide Cutting List ▲' : 'Show Cutting List ▼'}</Text>
        </Pressable>
        {showCuts && <CuttingList summary={summary} projectName={projectName} />}

        <View style={[styles.between, { alignItems: 'center', marginTop: 18, marginBottom: 8 }]}>
          <Text style={[styles.groupHeader, { marginTop: 0, marginBottom: 0 }]}>Included Members ({items.length})</Text>
          <Pressable onPress={onClearAll} hitSlop={10}><Text style={styles.remove}>Clear all</Text></Pressable>
        </View>
        {items.map((item, index) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.between}>
              <Text style={styles.cardTitle}>{index + 1}. {item.type} × {item.count}</Text>
              <Pressable onPress={() => onRemoveItem(item.id)} hitSlop={10}><Text style={styles.remove}>Remove</Text></Pressable>
            </View>
            {['Slab', 'Footing', 'Beam', 'Column'].includes(item.type) && item.raw && (
              <RebarVisualPreview type={item.type} form={item.raw} units={item.units || 'imperial'} />
            )}
            {item.groups.map(upgrade).map((g) => (
              <Text key={g.label} style={styles.line}>{g.label}: {g.qty} no. {g.bar.name} × {showLength(g.length, g.bar.size ? 'imperial' : 'metric')}</Text>
            ))}
          </View>
        ))}
        <Pressable style={[styles.button, { marginTop: 18 }]} onPress={onBackToCalculator}><Text style={styles.buttonText}>+ Add Another Member</Text></Pressable>
      </>)}

      <QuoteModal
        visible={showQuote}
        onClose={() => setShowQuote(false)}
        projectName={projectName}
        items={items}
        summary={summary}
        price={price}
        costs={costs}
        units={units}
      />
    </ScrollView>
  );
}
REBAR_EOF

# 10. Wire CalculatorScreen with Pro member/project gating & wrapped member tabs
cat << 'REBAR_EOF' > src/screens/CalculatorScreen.js
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { MemberForm } from '../components/MemberForm';
import { StockSettings } from '../components/StockSettings';
import { usePro } from '../hooks/usePro';
import { useProjects } from '../hooks/useProjects';
import { applyLaps, calculate, readStockAndLap, summarise } from '../logic/calculate';
import { convertForm, convertSetting } from '../logic/convert';
import { FIELDS, PRO_MEMBERS, defaults, readValues } from '../logic/fields';
import { membersText, showLength, showWeight } from '../logic/format';
import { SYSTEMS } from '../logic/systems';
import { useTheme } from '../theme/themes';
import { Projects } from './ProjectsScreen';
import { Settings } from './SettingsScreen';
import { TotalSummaryScreen } from './TotalSummaryScreen';

export const SAVE_KEY = 'rebar_estimate';

export function Calculator() {
  const { styles, theme } = useTheme();
  const { isPro, setProStatus } = usePro();
  const [showSettings, setShowSettings] = useState(false);
  const [units, setUnits] = useState('imperial');
  const [type, setType] = useState('Slab');
  const [form, setForm] = useState(defaults('Slab', 'imperial'));
  const [stockInput, setStockInput] = useState({ metric: '', imperial: '' });
  const [lapInput, setLapInput] = useState({ metric: '', imperial: '' });
  const [showProjects, setShowProjects] = useState(false);
  const {
    projects, project, items, price, setItems, setPrice, setCosts,
    openProject, createProject, renameProject, deleteProject, restoreProjects,
  } = useProjects();
  const [loaded, setLoaded] = useState(false);
  const [activeScreen, setActiveScreen] = useState('calculator');

  useEffect(() => {
    AsyncStorage.getItem(SAVE_KEY).then((json) => {
      const saved = JSON.parse(json || '{}');
      restoreProjects(saved);
      if (saved.stockInput) setStockInput((prev) => ({ ...prev, ...saved.stockInput }));
      if (saved.lapInput) setLapInput((prev) => ({ ...prev, ...saved.lapInput }));
      const u = SYSTEMS[saved.units] ? saved.units : 'imperial';
      const t = FIELDS[saved.type] ? saved.type : 'Slab';
      setUnits(u); setType(t);
      setForm({ ...defaults(t, u), ...(saved.form || {}) });
    }).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ projects, activeId: project.id, units, stockInput, lapInput, type, form })).catch(() => {});
    }
  }, [projects, project.id, units, stockInput, lapInput, type, form, loaded]);

  const add = () => {
    try {
      readStockAndLap(units, stockInput[units], lapInput[units]);
      const values = readValues(type, form, units);
      const groups = calculate(type, values);
      setItems((list) => [...list, { id: String(Date.now()), type, count: values.count, units, raw: { ...form }, groups }]);
      setActiveScreen('summary');
    } catch (error) { Alert.alert('Check your input', error.message); }
  };

  const handleCreateProject = (name) => {
    if (!isPro && projects.length >= 1) {
      Alert.alert('Pro Feature', 'Free plan supports 1 project. Unlock Pro in Settings for unlimited projects.');
      return;
    }
    createProject(name);
  };

  const selectMember = (name) => {
    if (name === type) return;
    if (!isPro && PRO_MEMBERS.includes(name)) {
      Alert.alert('Pro Member', `${name} is a Pro feature. Unlock Pro in Settings to use ${name}.`);
      return;
    }
    setType(name);
    setForm(defaults(name, units));
  };

  const emptyBoxes = () => {
    setForm(defaults(type, units));
    setStockInput((prev) => ({ ...prev, [units]: '' }));
    setLapInput((prev) => ({ ...prev, [units]: '' }));
  };

  const clearAllFields = () =>
    Alert.alert('Clear project?', `Project "${project.name}": ${membersText(items.length)} saved`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Empty this project', style: 'destructive', onPress: () => { emptyBoxes(); setItems([]); setPrice({}); setCosts({}); } },
    ]);

  const removeItem = (id) => setItems((l) => l.filter((i) => i.id !== id));
  const clearAll = () => Alert.alert('Clear all items?', 'Remove every calculated member?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear all', style: 'destructive', onPress: () => { setItems([]); setActiveScreen('calculator'); } }]);

  let warning = '';
  const safeStockAndLap = (u) => {
    try {
      return readStockAndLap(u, stockInput[u], lapInput[u]);
    } catch (error) {
      const sys = SYSTEMS[u];
      if (u === units || items.some((i) => i.units === u)) warning = error.message;
      return readStockAndLap(u, sys.defaultStock, sys.defaultLap);
    }
  };
  const metricSettings = safeStockAndLap('metric');
  const imperialSettings = safeStockAndLap('imperial');
  const laps = { metric: metricSettings.lapSI, imperial: imperialSettings.lapSI };
  const lappedItems = applyLaps(items, laps);
  const summary = summarise(lappedItems, { metric: metricSettings.stockSI, imperial: imperialSettings.stockSI }, laps);

  useEffect(() => {
    if (activeScreen !== 'summary') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setActiveScreen('calculator'); return true; });
    return () => sub.remove();
  }, [activeScreen]);

  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const changeUnits = (next) => {
    if (next === units) return;
    setStockInput((prev) => ({ ...prev, [next]: convertSetting(stockInput[units], units, next, 12) }));
    setLapInput((prev) => ({ ...prev, [next]: convertSetting(lapInput[units], units, next, 1) }));
    setForm((prev) => convertForm(prev, type, units, next));
    setUnits(next);
  };

  if (activeScreen === 'summary') {
    return (
      <TotalSummaryScreen
        costs={project.costs || {}} setCosts={setCosts} units={units} projectName={project.name}
        warning={warning} items={lappedItems} summary={summary} price={price} setPrice={setPrice}
        onRemoveItem={removeItem} onClearAll={clearAll} onBackToCalculator={() => setActiveScreen('calculator')}
        showLength={showLength} showWeight={(kg, u = units) => showWeight(kg, u)}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ marginBottom: 12 }}>
        <View style={styles.titleRow}>
          <Text style={[styles.heading, { color: theme.ink }]}>Rebar Estimator</Text>
          <Pressable style={styles.settingsButton} hitSlop={8} onPress={() => setShowSettings(true)}>
            <Text style={styles.white}>⚙ Settings</Text>
          </Pressable>
        </View>
        <View style={styles.banner}>{theme.accents.map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {items.length > 0 && (
            <Pressable style={styles.summaryTopBtn} onPress={() => setActiveScreen('summary')}>
              <Text style={styles.summaryTopBtnText}>Total ({totalBars})</Text>
            </Pressable>
          )}
          <Pressable style={styles.clearTopBtn} onPress={clearAllFields}>
            <Text style={styles.clearTopBtnText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      <Settings
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        isPro={isPro}
        setProStatus={setProStatus}
        onApplySavedPrices={(rates) => setPrice((p) => ({ ...p, ...rates }))}
      />

      <Pressable style={styles.projectBar} onPress={() => setShowProjects(true)}>
        <Text style={styles.projectName} numberOfLines={1}>📁 {project.name}</Text>
        <Text style={styles.projectLink}>Change ▾</Text>
      </Pressable>

      <Projects
        visible={showProjects} projects={projects} activeId={project.id}
        onOpen={openProject} onCreate={handleCreateProject} onRename={renameProject}
        onDelete={deleteProject} onClose={() => setShowProjects(false)}
      />

      <View style={styles.tabs}>
        {Object.keys(SYSTEMS).map((key) => (
          <Pressable key={key} style={[styles.tab, units === key && styles.tabOn]} onPress={() => changeUnits(key)}>
            <Text style={[styles.tabText, units === key && styles.white]}>{SYSTEMS[key].title} ({SYSTEMS[key].length.unit}, {SYSTEMS[key].small.unit})</Text>
          </Pressable>
        ))}
      </View>

      <StockSettings units={units} stockInput={stockInput} lapInput={lapInput} setStockInput={setStockInput} setLapInput={setLapInput} />
      {!!warning && <Text style={styles.warning}>{warning}</Text>}

      <View style={styles.chipRow}>
        {Object.keys(FIELDS).map((name) => {
          const locked = !isPro && PRO_MEMBERS.includes(name);
          return (
            <Pressable key={name} style={[styles.chip, type === name && styles.chipOn]} onPress={() => selectMember(name)}>
              <Text style={[styles.chipText, type === name && styles.white]}>{name}{locked ? ' 🔒' : ''}</Text>
            </Pressable>
          );
        })}
      </View>

      <MemberForm type={type} units={units} form={form} setForm={setForm} />
      <Pressable style={styles.clearButton} onPress={clearAllFields}><Text style={styles.clearButtonText}>Clear All Fields</Text></Pressable>
      <Pressable style={styles.button} onPress={add}><Text style={styles.buttonText}>Calculate & View Total</Text></Pressable>
      {items.length > 0 && (
        <Pressable style={styles.secondaryButton} onPress={() => setActiveScreen('summary')}>
          <Text style={styles.secondaryButtonText}>View Total Order ({items.length} {items.length === 1 ? 'member' : 'members'} · {totalBars} rods)</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
REBAR_EOF

echo "All Pro features installed cleanly."
