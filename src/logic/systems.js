export const FT = 0.3048;

export const IN = 25.4;

export const LB = 0.45359237;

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
// END OF FILE
