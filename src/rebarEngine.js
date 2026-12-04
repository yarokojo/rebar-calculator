const FT = 0.3048;
const IN = 25.4;
const LB = 0.45359237;

export const metricBar = (d) => ({ name: `Y${d}`, d, kgm: (d * d) / 162 });
export const usBar = ([size, inches, lbft]) => ({ name: `#${size}`, size, d: inches * IN, kgm: (lbft * LB) / FT });

export const SYSTEMS = {
  metric: {
    title: 'Metric', defaultStock: '12', defaultLap: '1',
    bars: [6, 8, 10, 12, 14, 16, 20, 25, 32].map(metricBar),
    length: { unit: 'm', toSI: 1 }, small: { unit: 'mm', toSI: 1 },
    weight: { unit: 'kg', perKg: 1 }, minSpacing: 50,
  },
  imperial: {
    title: 'Imperial', defaultStock: '39.37', defaultLap: '3.28',
    bars: [
      [3, 0.375, 0.376], [4, 0.5, 0.668], [5, 0.625, 1.043], [6, 0.75, 1.502], [7, 0.875, 2.044],
      [8, 1.0, 2.67], [9, 1.128, 3.4], [10, 1.27, 4.303], [11, 1.41, 5.313],
    ].map(usBar),
    length: { unit: 'ft', toSI: FT }, small: { unit: 'in', toSI: IN },
    weight: { unit: 'lb', perKg: 1 / LB }, minSpacing: 2,
  },
};

export const barKey = (bar) => bar.size ?? bar.d;
const spaces = (distance, spacing) => Math.ceil(distance / spacing - 1e-9);
const countBars = (distance, spacing) => spaces(distance, spacing) + 1;

export function pieces(length, stock, lap) {
  if (length <= stock + 1e-9) return [{ len: length, fullStock: Math.abs(length - stock) < 1e-6 }];
  if (stock - lap <= 0) throw new Error('Stock bar length must be longer than lap length');
  const n = Math.ceil((length - lap) / (stock - lap) - 1e-9);
  const total = length + (n - 1) * lap;
  const rem = total - (n - 1) * stock;
  return [
    ...Array.from({ length: n - 1 }, () => ({ len: stock, fullStock: true })),
    { len: rem, fullStock: Math.abs(rem - stock) < 1e-6 },
  ];
}

const group = (label, bar, qty, length, perMemberQty = qty) => ({
  label, bar, qty, length, perMemberQty,
});

const stirrupLength = (width, depth, cover, d) =>
  (2 * (width - 2 * cover + (depth - 2 * cover)) + 8 * d) / 1000;

export function calculate(type, v) {
  const c = v.cover / 1000;
  if (type === 'Slab' || type === 'Footing') {
    const x = v.length - 2 * c;
    const y = v.width - 2 * c;
    if (x <= 0 || y <= 0) throw new Error('Cover is too large for this size');
    const bend = (2 * (v.bend || 0)) / 1000;
    if (!v.lacingSpacing || v.lacingSpacing <= 0) {
      throw new Error('Type Lacing gap - it is used to calculate total number of Irons');
    }
    const gap = v.lacingSpacing / 1000;
    const out = [
      group('Bars along length', v.dia, countBars(y, gap) * v.layers * v.count, x + bend, countBars(y, gap) * v.layers),
      group('Bars along width', v.dia, countBars(x, gap) * v.layers * v.count, y + bend, countBars(x, gap) * v.layers),
    ];
    if (v.lacingDia) {
      const perLace = countBars(y, gap) * (v.lacingLayers || 1);
      out.push(group('Lacing bars', v.lacingDia, perLace * v.count, x + bend, perLace));
    }
    return out;
  }
  if (!v.ringSize && (v.width <= 2 * v.cover || v.depth <= 2 * v.cover)) {
    throw new Error('Cover is too large for this section');
  }
  const tie = stirrupLength(v.width, v.depth, v.ringSize ? 0 : v.cover, v.tieDia.d);
  if (type === 'Beam') {
    const run = v.length - 2 * c;
    if (run <= 0) throw new Error('Beam is too short');
    const anchor = (2 * (v.anchor || 0)) / 1000;
    const perBeamStirrups = countBars(run, v.tieSpacing / 1000);
    return [
      group('Top bars', v.topDia, v.topQty * v.count, run + anchor, v.topQty),
      group('Bottom bars', v.bottomDia, v.bottomQty * v.count, run + anchor, v.bottomQty),
      group('Stirrups', v.tieDia, perBeamStirrups * v.count, tie, perBeamStirrups),
    ];
  }
  const run = v.length - 2 * c;
  if (run <= 0) throw new Error('Column is too short');
  const perColTies = countBars(run, v.tieSpacing / 1000);
  return [
    {
      ...group('Main bars (with one lap)', v.mainDia, v.mainQty * v.count, v.length + (v.anchor || 0) / 1000, v.mainQty),
      addLap: true,
    },
    group('Ties', v.tieDia, perColTies * v.count, tie, perColTies),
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

const STOCK_LIMITS = { metric: [3, 30], imperial: [10, 100] };
export function readStockAndLap(units, stockText, lapText) {
  const sys = SYSTEMS[units];
  const unit = sys.length.unit;
  const [min, max] = STOCK_LIMITS[units];
  const stock = Number(String(stockText).replace(',', '.'));
  const lap = Number(String(lapText).replace(',', '.'));
  if (!Number.isFinite(stock) || stock < min || stock > max) {
    throw new Error(`Stock bar length must be between ${min} and ${max} ${unit}`);
  }
  if (!Number.isFinite(lap) || lap <= 0 || lap > stock / 2) {
    throw new Error(`Lap length must be more than 0 and not more than half the stock bar (${unit})`);
  }
  return { stockSI: stock * sys.length.toSI, lapSI: lap * sys.length.toSI };
}

function packPiecesIntoRods(pieceList, stock) {
  const rods = [];
  let metres = 0;
  [...pieceList]
    .sort((a, b) => b.len - a.len)
    .forEach((piece) => {
      metres += piece.len;
      let rod = rods.find((r) => r.left >= piece.len - 1e-9);
      if (!rod) rods.push((rod = { left: stock, cuts: [] }));
      rod.left -= piece.len;
      rod.cuts.push(piece);
    });
  return { rods, metres };
}

export const cutText = (metres, system) =>
  `${(metres / SYSTEMS[system].length.toSI).toFixed(system === 'metric' ? 3 : 2)} ${SYSTEMS[system].length.unit}`;
export const rodsText = (n) => `${n} ${n === 1 ? 'rod' : 'rods'}`;

export function buildCutRows(items, stockBySystem, lapBySystem) {
  const rows = [];
  items.forEach((item, index) => {
    const memberCount = item.count || 1;
    const memberNoun = item.type.toLowerCase();
    const memberLabel = `${index + 1}. ${item.type} (×${memberCount})`;
    item.groups.map(upgrade).forEach((g) => {
      const system = g.bar.size ? 'imperial' : 'metric';
      const stock = stockBySystem[system];
      const lap = lapBySystem[system];
      const segs = pieces(g.length, stock, lap);
      const isLoop = /stirrup|tie/i.test(g.label);
      const perMemberQty = g.perMemberQty ?? Math.max(1, Math.round(g.qty / memberCount));
      const fullStockCount = segs.filter((s) => s.fullStock).length * g.qty;
      const cutSegs = segs.filter((s) => !s.fullStock);
      const cutPieces = cutSegs.map((s) => {
        const perStockRod = s.len > 0 ? Math.max(1, Math.floor((stock + 1e-9) / s.len)) : 1;
        const leftOnFullCutRod = Math.max(0, stock - perStockRod * s.len);
        return {
          len: s.len,
          totalQty: g.qty,
          perMemberQty,
          perStockRod,
          leftOnFullCutRod,
        };
      });
      const perStockRodLoops = isLoop && g.length > 0 ? Math.max(1, Math.floor((stock + 1e-9) / g.length)) : 0;
      rows.push({
        key: `${item.id}-${g.label}-${g.bar.name}`,
        memberLabel,
        memberCount,
        memberNoun,
        label: g.label,
        bar: g.bar,
        system,
        stock,
        isLoop,
        totalQty: g.qty,
        perMemberQty,
        pieceLength: g.length,
        fullStockCount,
        cutPieces,
        perStockRodLoops,
      });
    });
  });
  return rows;
}

export function buildBendingRows(items) {
  const rows = [];
  items.forEach((item, index) => {
    const memberTitle = `${index + 1}. ${item.type} (×${item.count || 1})`;
    const raw = item.raw || {};
    const u = item.units || 'imperial';
    const smUnit = SYSTEMS[u].small.unit;

    if ((item.type === 'Slab' || item.type === 'Footing') && Number(raw.bend) > 0) {
      rows.push({
        key: `${item.id}-bend`,
        memberTitle,
        detail: `2 end upturns of ${raw.bend} ${smUnit} each on main/lacing bars`,
      });
    }
    if (item.type === 'Beam') {
      const r = ringInfo(raw, u);
      const ringDesc = r && !r.error ? ` (loop ${r.ringW} × ${r.ringH}, cut ~${r.cut})` : '';
      rows.push({
        key: `${item.id}-beam-loops`,
        memberTitle,
        detail: `Closed stirrups @ ${raw.tieSpacing || '—'} ${smUnit} spacing${ringDesc}${Number(raw.anchor) > 0 ? ` · ${raw.anchor} ${smUnit} end anchorages` : ''}`,
      });
    }
    if (item.type === 'Column') {
      const r = ringInfo(raw, u);
      const ringDesc = r && !r.error ? ` (loop ${r.ringW} × ${r.ringH}, cut ~${r.cut})` : '';
      rows.push({
        key: `${item.id}-col-ties`,
        memberTitle,
        detail: `Closed ties @ ${raw.tieSpacing || '—'} ${smUnit} spacing${ringDesc} · main bars include 1 lap${Number(raw.anchor) > 0 ? ` + ${raw.anchor} ${smUnit} extra` : ''}`,
      });
    }
  });
  return rows;
}

export function cuttingListText(summary, cutRows, projectName = '') {
  const lines = ['REBAR CUTTING LIST'];
  if (projectName) lines.push(`Project: ${projectName}`);
  summary.forEach((s) => {
    lines.push('', `=== ${s.bar.name}: BUY ${rodsText(s.bars)} (${cutText(s.stock, s.system)} each) ===`);
    const barRows = cutRows.filter((r) => r.bar.name === s.bar.name);
    barRows.forEach((r) => {
      lines.push(`- ${r.memberLabel} — ${r.label} (${r.bar.name}):`);
      lines.push(
        `  Total needed: ${r.totalQty} pieces (${r.perMemberQty} per ${r.memberNoun} × ${r.memberCount} ${r.memberNoun}${r.memberCount > 1 ? 's' : ''})`
      );
      if (r.isLoop) {
        lines.push(
          `  1 ${r.label.toLowerCase().replace(/s$/, '')} cut length: ${cutText(r.pieceLength, r.system)} (about ${r.perStockRodLoops} per ${cutText(r.stock, r.system)} rod)`
        );
      }
      if (r.fullStockCount > 0) {
        lines.push(`  No cut (use full): ${rodsText(r.fullStockCount)} of ${cutText(r.stock, r.system)}`);
      }
      r.cutPieces.forEach((cp) => {
        lines.push(
          `  To cut: ${cp.totalQty} pieces × ${cutText(cp.len, r.system)} (${cp.perMemberQty} per ${r.memberNoun}; ~${cp.perStockRod} per ${cutText(r.stock, r.system)} rod)`
        );
      });
    });
  });
  return lines.join('\n');
}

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
  const isRing = form.sizeIs === 'ring';
  const extra = isRing ? 2 * cover : -2 * cover;
  const concrete = isRing ? [width + extra, depth + extra] : [width, depth];
  const ring = isRing ? [width, depth] : [width + extra, depth + extra];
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

export function summarise(items, stockBySystem, lapBySystem, scrapPercent = 0) {
  const scrapPct = Math.max(0, Math.min(50, Number(String(scrapPercent ?? 0).replace(',', '.')) || 0));
  const scrapFactor = 1 + scrapPct / 100;
  const byBar = {};
  items.forEach((item, index) => {
    const countTag = item.count > 1 ? ` (×${item.count})` : '';
    item.groups.map(upgrade).forEach((g) => {
      const system = g.bar.size ? 'imperial' : 'metric';
      const entry = (byBar[g.bar.name] = byBar[g.bar.name] || { bar: g.bar, system, list: [] });
      const cut = pieces(g.length, stockBySystem[system], lapBySystem[system]);
      const tag = `${index + 1}. ${item.type}${countTag} - ${g.label}`;
      for (let i = 0; i < g.qty; i++) {
        entry.list.push(...cut.map((p) => ({ len: p.len, fullStock: p.fullStock, tag })));
      }
    });
  });
  return Object.values(byBar)
    .sort((a, b) => a.bar.d - b.bar.d)
    .map(({ bar, system, list }) => {
      const stock = stockBySystem[system];
      const { rods, metres } = packPiecesIntoRods(list, stock);
      const packedBars = rods.length;
      const bars = Math.max(packedBars, Math.ceil(packedBars * scrapFactor - 1e-9));
      return {
        bar,
        system,
        stock,
        metres,
        netKg: metres * bar.kgm,
        packedBars,
        scrapPct,
        bars,
        buyKg: bars * stock * bar.kgm,
      };
    });
}

const COUNT = ['count', 'Number of identical members', 'number', '1', '1'];
const mesh = (cover, bend) => [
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
};

const OPTIONAL = ['bend', 'anchor'];

export function sectionOf(type, key) {
  if (['length', 'width', 'depth'].includes(key)) return `1. ${type} size`;
  if (key === 'count') return 'Quantity';
  if (['cover', 'bend', 'anchor'].includes(key)) return 'Concrete cover and bends';
  if (key.startsWith('lacing')) return 'Lacing - GAP HERE calculates total Irons';
  if (key.startsWith('top')) return '2. Top rods';
  if (key.startsWith('bottom')) return '3. Bottom rods';
  if (key.startsWith('main')) return '2. Upright rods';
  if (key.startsWith('tie')) return type === 'Beam' ? '4. Stirrups (iron loops)' : '3. Ties (iron loops)';
  return '2. Iron rods (size only - tap to select)';
}

export const defaults = (type, units) =>
  Object.fromEntries(FIELDS[type].map(([k, , , metric, imperial]) => [k, units === 'metric' ? metric : imperial]));

export function readValues(type, form, units) {
  const system = SYSTEMS[units];
  const values = {};
  for (const [key, , kind] of FIELDS[type]) {
    const label = infoFor(type, key, units)[0];
    const n = Number(String(form[key]).replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || (n === 0 && !OPTIONAL.includes(key))) throw new Error(`Check "${label}"`);
    if (key === 'lacingSpacing' && n > 0 && n < system.minSpacing) throw new Error(`${label} must be at least ${system.minSpacing} ${system.small.unit}`);
    if (kind === 'bar') {
      const bar = system.bars.find((b) => barKey(b) === n);
      if (!bar) throw new Error(`${label}: use ${system.bars.map(barKey).join(', ')}`);
      values[key] = bar;
      continue;
    }
    if ((key === 'count' || /Qty$/.test(key)) && !Number.isInteger(n)) throw new Error(`"${label}" must be a whole number`);
    if ((key === 'layers' || key === 'lacingLayers') && n !== 1 && n !== 2) throw new Error(`"${label}" must be 1 or 2`);
    if (key !== 'lacingSpacing' && /spacing/i.test(key) && n < system.minSpacing) throw new Error(`${label} must be at least ${system.minSpacing} ${system.small.unit}`);
    values[key] = kind === 'number' ? n : n * system[kind].toSI;
  }
  const widthKind = FIELDS[type].find(([k]) => k === 'width')?.[2];
  const widthM = widthKind === 'small' ? values.width / 1000 : values.width;
  values.ringSize = (type === 'Beam' || type === 'Column') && form.sizeIs === 'ring';
  if (values.count > 500 || values.length > 500 || widthM > 500) throw new Error('That value is too large. Check the units');
  return values;
}

export function infoFor(type, key, units) {
  const m = units === 'metric';
  const thing = type.toLowerCase();
  const sizeHelp = m ? 'Tap to select thickness. Y12 = 12mm thick. Use the size on your drawing.' : 'Tap to select bar number. #4 = 1/2 inch thick. #4 (12.7mm) is close to Y12.';
  const sides = {
    length: {
      Slab: ['How long is the floor?', 'Measure the slab from one end to the other.', m ? 'Example: 5' : 'Example: 16'],
      Footing: ['How long is the footing?', 'Measure one side of the concrete base.', m ? 'Example: 1.2' : 'Example: 4'],
      Beam: ['How long is the beam?', 'Measure it end to end.', m ? 'Example: 4' : 'Example: 13'],
      Column: ['How tall is the column?', 'Measure from bottom to top.', m ? 'Example: 3' : 'Example: 10'],
    },
    width: {
      Slab: ['How wide is the floor?', 'The other side of the slab.', m ? 'Example: 4' : 'Example: 12'],
      Footing: ['How wide is the footing?', 'The other side of the base.', m ? 'Example: 1.2' : 'Example: 4'],
      Beam: ['How thick is the beam, side to side?', 'Look at the cut end and measure left to right.', m ? 'Example: 230' : 'Example: 10'],
      Column: ['How wide is one side of the column?', 'Measure one side.', m ? 'Example: 230' : 'Example: 12'],
    },
  };
  if (sides[key]) return sides[key][type];
  const loop = type === 'Beam' ? 'stirrup' : 'tie';
  const coverExample = m ? `Example: ${type === 'Footing' ? 50 : type === 'Column' ? 40 : 25}` : `Example: ${type === 'Footing' ? 3 : type === 'Column' || type === 'Beam' ? 1.5 : 0.75}`;
  return {
    depth: type === 'Beam' ? ['How deep is the beam, top to bottom?', 'The height of the beam itself.', m ? 'Example: 450' : 'Example: 18'] : ['How wide is the other side of the column?', 'For a square column, same as first.', m ? 'Example: 230' : 'Example: 12'],
    dia: ['Iron rod size - tap to select (size only, no gap)', 'Iron has size only. Gap comes from Lacing below. Tap Y12, Y10, Y16 to change.', m ? 'Selected: Y12 (starting choice)' : 'Selected: #4'],
    lacingDia: ['Lacing iron rod size - tap to select', 'Starts at 12mm. Tap to change if your drawing says different.', m ? 'Selected: Y12 (starting choice)' : 'Selected: #4'],
    lacingSpacing: ['Lacing gap - this gap calculates TOTAL NUMBER of Irons', 'Type the gap here. This one gap is used for Iron and Lacing. Iron has no gap of its own.', m ? 'Example: 200' : 'Example: 12'],
    lacingLayers: ['How many lacing layers?', 'Type 1 or 2.', 'Example: 1'],
    layers: ['How many nets of rods?', 'Type 1 for one net, 2 for bottom + top.', 'Example: 1'],
    cover: ['Concrete covering the iron', 'Distance from outside of concrete to iron.', coverExample],
    bend: ['Bent-up end of each rod', 'Height of ONE folded end. 0 if straight.', m ? 'Example: 150' : 'Example: 6'],
    anchor: type === 'Column' ? ['Extra rod for bending or joining below', 'Any extra iron on each upright rod.', m ? 'Example: 300' : 'Example: 12'] : ['Extra rod going into the support', 'Extra length at ONE end into column/wall.', m ? 'Example: 200' : 'Example: 8'],
    topQty: ['How many rods at the TOP?', 'Count long rods along top of one beam.', 'Example: 2'],
    topDia: ['Top bar size - tap to select', sizeHelp, m ? 'Example: 12' : 'Example: 4'],
    bottomQty: ['How many rods at the BOTTOM?', 'Count long rods along bottom.', 'Example: 3'],
    bottomDia: ['Bottom bar size - tap to select', sizeHelp, m ? 'Example: 16' : 'Example: 5'],
    mainQty: ['How many upright rods?', 'Count rods inside one column.', 'Example: 4'],
    mainDia: ['Main bar size - tap to select', sizeHelp, m ? 'Example: 16' : 'Example: 6'],
    tieDia: [`${loop} size - tap to select`, `A ${loop} is a small loop around long rods. ${sizeHelp}`, m ? 'Example: 8' : 'Example: 3'],
    tieSpacing: [`Gap between ${loop}s`, `Distance from one ${loop} to next.`, m ? 'Example: 200' : 'Example: 8'],
    count: [`How many ${thing}s like this?`, `If several are exactly same, enter how many. Otherwise 1.`, 'Example: 6'],
  }[key];
}

export const GUIDE = [
  ['Simple words', 'Iron rod / Rebar: the iron inside concrete.\nSlab: flat concrete floor/roof.\nFooting: concrete base in ground.\nBeam: horizontal concrete support.\nColumn: upright concrete pillar.\nLacing: smaller iron rods that hold the main iron. Lacing gap calculates total number of Irons in Slab.'],
  ['What this app does', 'Estimates rebar for slabs, footings, beams and columns: number of bars, cut lengths, stock bars to buy, weight and cost.'],
  ['Steps', '1. Choose Metric or Imperial.\n2. Set Stock bar length and Lap length.\n3. Choose Slab, Footing, Beam or Column.\n4. For Slab: Tap to select Iron size (default Y12) and Lacing size (default Y12). Type Lacing gap. That gap calculates total Irons.\n5. Tap "Calculate & View Total".'],
  ['Iron vs Lacing - Slab - Ghana', 'Iron: size only, tap to select, default Y12.\nLacing: size + gap, tap to select, default Y12. Use the size on your drawing. That gap calculates total number of Irons.'],
  ['Units - CORRECT CONVERSION', 'Metric: lengths in m, small sizes in mm. Y12 = 12mm.\nImperial: lengths in ft, small in inches. #4 = 1/2 inch.\nCORRECT: 12m = 39.37 ft. 30 ft = 9.14m. Switching units now CONVERTS, it does not reset to a different iron.'],
  ['Cover', 'Concrete between face and steel. Taken off at both ends.'],
  ['Number of bars', 'Distance across (less cover) / Lacing gap, rounded up, plus 1. Example: 3950 / 200 = 19.75 -> 20 + 1 = 21 bars.'],
  ['Stirrups and ties', 'Length = 2(a + b) + 8d, where a,b are the ring width and depth, d is loop bar thickness. For a beam, stirrup w and h are calculated automatically and shown in the Stirrups section.'],
  ['Laps and stock bars', 'Longer bars are split and overlapped. Short pieces packed into stock bars to reduce waste.'],
  ['Cutting list', 'On the Total page, tap "Show Cutting List". It shows total pieces to cut, per-member counts, visual cutting bars, and stock rods to buy. It does not allow for steel lost at each cut.'],
  ['Weight and cost', 'Metric kg/m = d x d / 162. Cost = stock bars x price per bar.'],
  ['Important', 'Estimate only, not structural design. Use sizes from engineer drawings. Binding wire not included. Confirm with engineer drawings.'],
];

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const parseMoney = (val) => {
  const n = Number(String(val ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function buildQuotationHtml({
  businessName,
  clientName,
  quoteNote,
  projectName,
  items,
  summary,
  extras,
  priceOf,
  showLength,
  showWeight,
}) {
  const dateStr = new Date().toLocaleDateString();
  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const netKg = summary.reduce((sum, s) => sum + s.netKg, 0);
  const buyKg = summary.reduce((sum, s) => sum + s.buyKg, 0);
  const steelCost = summary.reduce((sum, s) => sum + s.bars * parseMoney(priceOf(s)), 0);
  const wireCost = parseMoney(extras?.wire);
  const labourCost = parseMoney(extras?.labour);
  const transportCost = parseMoney(extras?.transport);
  const grandTotal = steelCost + wireCost + labourCost + transportCost;
  const bendingRows = buildBendingRows(items);

  const summaryRowsHtml = summary
    .map((s) => {
      const unitPrice = parseMoney(priceOf(s));
      const lineTotal = s.bars * unitPrice;
      const scrapNote = s.scrapPct > 0 ? ` <span style="color:#64748b;">(incl. ${s.scrapPct}% scrap)</span>` : '';
      return `
        <tr>
          <td><strong>${escapeHtml(s.bar.name)}</strong></td>
          <td>${s.bars} rods (${escapeHtml(showLength(s.stock, s.system))} each)${scrapNote}</td>
          <td>${escapeHtml(showLength(s.metres, s.system))}</td>
          <td>${escapeHtml(showWeight(s.buyKg, s.system))}</td>
          <td style="text-align:right;">GH₵${unitPrice.toFixed(2)}</td>
          <td style="text-align:right;"><strong>GH₵${lineTotal.toFixed(2)}</strong></td>
        </tr>
      `;
    })
    .join('');

  const extrasRowsHtml = [
    ['Steel Rods Subtotal', steelCost],
    ['Binding Wire', wireCost],
    ['Bending / Fabrication Labour', labourCost],
    ['Transport / Haulage', transportCost],
  ]
    .filter(([, amt], idx) => idx === 0 || amt > 0)
    .map(
      ([label, amt]) => `
        <tr>
          <td colspan="5" style="text-align:right;"><strong>${escapeHtml(label)}</strong></td>
          <td style="text-align:right;"><strong>GH₵${amt.toFixed(2)}</strong></td>
        </tr>
      `
    )
    .join('');

  const membersHtml = items
    .map((item, idx) => {
      const groupLines = item.groups
        .map(upgrade)
        .map(
          (g) =>
            `<li>${escapeHtml(g.label)}: <strong>${g.qty}</strong> no. ${escapeHtml(g.bar.name)} × ${escapeHtml(
              showLength(g.length, g.bar.size ? 'imperial' : 'metric')
            )}</li>`
        )
        .join('');
      return `
        <div class="member-box">
          <div class="member-title">${idx + 1}. ${escapeHtml(item.type)} × ${item.count}</div>
          <ul>${groupLines}</ul>
        </div>
      `;
    })
    .join('');

  const bendingHtml =
    bendingRows.length > 0
      ? `<h2>Site Bending & Loop Notes</h2><ul>${bendingRows
          .map((b) => `<li><strong>${escapeHtml(b.memberTitle)}:</strong> ${escapeHtml(b.detail)}</li>`)
          .join('')}</ul>`
      : '';

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 24px; font-size: 13px; }
          .header { display: flex; justify-content: space-between; border-bottom: 3px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 18px; }
          .biz-name { font-size: 20px; font-weight: 800; color: #1e3a8a; }
          .doc-title { font-size: 18px; font-weight: 800; color: #0f766e; text-align: right; }
          .meta-grid { display: flex; justify-content: space-between; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 18px; }
          h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: #1e3a8a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 18px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; font-size: 12px; }
          th { background: #eff6ff; color: #1e3a8a; text-align: left; }
          .totals-box { margin-top: 14px; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 12px; }
          .member-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; margin-top: 8px; background: #ffffff; }
          .member-title { font-weight: 700; color: #0f172a; margin-bottom: 4px; }
          ul { margin: 4px 0 0 18px; padding: 0; }
          li { margin-bottom: 3px; }
          .note-box { margin-top: 14px; padding: 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; font-size: 12px; }
          .footer { margin-top: 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="biz-name">${escapeHtml(businessName || 'Rebar & Steel Estimate')}</div>
            <div>Prepared on ${escapeHtml(dateStr)}</div>
          </div>
          <div>
            <div class="doc-title">REBAR QUOTATION</div>
            <div>Project: ${escapeHtml(projectName || 'Site Estimate')}</div>
          </div>
        </div>
        <div class="meta-grid">
          <div><strong>Client / Site:</strong> ${escapeHtml(clientName || '—')}</div>
          <div><strong>Total Stock Rods:</strong> ${totalBars}</div>
          <div><strong>Estimated Total:</strong> GH₵${grandTotal.toFixed(2)}</div>
        </div>
        <h2>Material & Rod Schedule</h2>
        <table>
          <thead>
            <tr>
              <th>Bar</th>
              <th>Stock Rods</th>
              <th>Cut Length Total</th>
              <th>Buy Weight</th>
              <th style="text-align:right;">Rate</th>
              <th style="text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${summaryRowsHtml}
            ${extrasRowsHtml}
            <tr>
              <td colspan="5" style="text-align:right; background:#f0fdfa;"><strong>TOTAL JOB ESTIMATE</strong></td>
              <td style="text-align:right; background:#f0fdfa; color:#0f766e;"><strong>GH₵${grandTotal.toFixed(2)}</strong></td>
            </tr>
          </tbody>
        </table>
        <div class="totals-box">
          <div><strong>Total Stock Rods to Buy:</strong> ${totalBars} rods</div>
          <div><strong>Estimated Buy Weight:</strong> ${escapeHtml(showWeight(buyKg))} &nbsp;|&nbsp; <strong>Net Steel:</strong> ${escapeHtml(showWeight(netKg))}</div>
          <div style="font-size:15px; margin-top:4px; color:#0f766e;"><strong>Full Job Estimate:</strong> GH₵${grandTotal.toFixed(2)}</div>
        </div>
        <h2>Structural Member Breakdown</h2>
        ${membersHtml}
        ${bendingHtml}
        ${quoteNote ? `<div class="note-box"><strong>Notes & Terms:</strong> ${escapeHtml(quoteNote)}</div>` : ''}
        <div class="footer">
          Estimate generated for planning and quoting purposes. Confirm structural sizes and quantities against engineer drawings.
        </div>
      </body>
    </html>
  `;
}
