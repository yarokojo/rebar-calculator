import { cutText, rodsText } from './format.js';

export function cuttingListText(summary, projectName) {
  const lines = ['REBAR CUTTING LIST'];
  if (projectName) lines.push(`Project: ${projectName}`);
  summary.forEach((s) => {
    lines.push('', `${s.bar.name}: ${rodsText(s.bars)} of ${cutText(s.stock, s.system)}`);
    s.patterns.forEach((p) => {
      lines.push(`Cut ${rodsText(p.count)} like this:`);
      p.cuts.forEach((c) => lines.push(`  ${c.qty} x ${cutText(c.len, s.system)}  (${c.tag})`));
      lines.push(`  Left over on each: ${cutText(p.left, s.system)}`);
    });
  });
  return lines.join('\n');
}
// END OF FILE
