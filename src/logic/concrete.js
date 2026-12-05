import { SYSTEMS } from './systems.js';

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
