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
