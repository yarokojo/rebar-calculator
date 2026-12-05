#!/usr/bin/env bash
set -e
cd ~/rebar-calculator

node -e '
const fs = require("fs");
let code = fs.readFileSync("src/logic/calculate.js", "utf8");
const target = `    const out = [
      group(\x27Bars along length\x27, v.dia, countBars(y, gap) * v.layers * v.count, x + bend),
      group(\x27Bars along width\x27, v.dia, countBars(x, gap) * v.layers * v.count, y + bend),
    ];
    if (v.lacingDia) {
      const laceQty = countBars(y, gap) * (v.lacingLayers || 1) * v.count;
      out.push(group(\x27Lacing bars\x27, v.lacingDia, laceQty, x + bend));
    }
    return out;`;

const replacement = `    const distBar = v.lacingDia || v.dia;
    const distLayers = v.lacingDia ? (v.lacingLayers || v.layers) : v.layers;
    return [
      group(\x27Bars along length (Main)\x27, v.dia, countBars(y, gap) * v.layers * v.count, x + bend),
      group(\x27Bars along width (Lacing)\x27, distBar, countBars(x, gap) * distLayers * v.count, y + bend),
    ];`;

if (!code.includes(target)) {
  throw new Error("Target block not found in src/logic/calculate.js");
}
code = code.replace(target, replacement);
fs.writeFileSync("src/logic/calculate.js", code, "utf8");
console.log("Updated src/logic/calculate.js: Slab & Footing now count two directions only.");
'
