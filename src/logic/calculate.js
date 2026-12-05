import { SYSTEMS, metricBar } from './systems.js';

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
