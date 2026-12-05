import { money, readAmount, rodsText } from './format.js';
import { SYSTEMS } from './systems.js';

export const rodPriceOf = (price, s) => price[s.bar.name] ?? (s.system === 'metric' ? price[s.bar.d] : undefined) ?? '';

export function estimateCost(summary, price, costs, units) {
  const weight = SYSTEMS[units].weight;
  const bad = [];
  const amount = (raw, label) => {
    const n = readAmount(raw);
    if (Number.isNaN(n)) { bad.push(label); return 0; }
    return n;
  };
  const rods = summary.map((s) => {
    const each = amount(rodPriceOf(price, s), `${s.bar.name} price`);
    return { name: s.bar.name, qty: s.bars, each: each ?? 0, priced: each > 0, total: s.bars * (each ?? 0) };
  });
  // Usual allowance for binding wire: about 1% of the steel weight
  const suggestedWire = Math.ceil(summary.reduce((sum, s) => sum + s.netKg, 0) * 0.01 * weight.perKg * 10 - 1e-9) / 10;
  const typedWire = amount(costs[`wireQty_${weight.unit}`], 'Binding wire amount');
  const wireQty = typedWire ?? suggestedWire;
  const wireEach = amount(costs[`wirePrice_${weight.unit}`], 'Binding wire price') ?? 0;
  const rodTotal = rods.reduce((sum, r) => sum + r.total, 0);
  const wireTotal = wireQty * wireEach;
  const labour = amount(costs.labour, 'Labour') ?? 0;
  const transport = amount(costs.transport, 'Transport') ?? 0;
  const other = amount(costs.other, 'Other costs') ?? 0;
  const missing = rods.filter((r) => !r.priced).map((r) => r.name);
  if (wireQty > 0 && wireEach === 0) missing.push('binding wire');
  return {
    rods, rodTotal, suggestedWire, wireQty, wireEach, wireTotal, labour, transport, other,
    unit: weight.unit, missing, bad, total: rodTotal + wireTotal + labour + transport + other,
  };
}

export function costText(e, projectName) {
  const lines = ['REBAR COST ESTIMATE', `Project: ${projectName}`, ''];
  e.rods.forEach((r) => lines.push(r.priced
    ? `${r.name}: ${rodsText(r.qty)} x ${money(r.each)} = ${money(r.total)}`
    : `${r.name}: ${rodsText(r.qty)} (no price yet)`));
  lines.push(
    `Binding wire: ${e.wireQty} ${e.unit} x ${money(e.wireEach)} = ${money(e.wireTotal)}`,
    `Labour: ${money(e.labour)}`,
    `Transport: ${money(e.transport)}`,
    `Other costs: ${money(e.other)}`,
    '',
    `TOTAL: ${money(e.total)}`,
  );
  if (e.missing.length) lines.push(`Not yet priced: ${e.missing.join(', ')}`);
  lines.push('Estimate only. Rebar work only: concrete and formwork are not included.');
  return lines.join('\n');
}
// END OF FILE
