#!/usr/bin/env bash
set -e
cd ~/rebar-calculator

cat << 'REBAR_EOF' > src/logic/pdfQuote.js
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { estimateConcreteAndFormwork } from './concrete.js';
import { estimateCost } from './cost.js';
import { money, rodsText } from './format.js';

export async function exportQuotationPdf({
  bizName,
  bizPhone,
  clientName,
  projectName,
  items,
  summary,
  price,
  costs,
  units,
}) {
  const est = estimateCost(summary, price, costs, units);
  const conc = estimateConcreteAndFormwork(items);
  const dateStr = new Date().toLocaleDateString();

  const rodRows = est.rods
    .map(
      (r) => `
      <tr>
        <td>${r.name}</td>
        <td>${rodsText(r.qty)}</td>
        <td>${money(r.each)}</td>
        <td style="text-align:right;">${money(r.total)}</td>
      </tr>`
    )
    .join('');

  const html = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: Arial, sans-serif; color: #111827; padding: 24px; font-size: 12px; }
      h1 { margin: 0 0 4px 0; font-size: 20px; color: #1E3A8A; }
      .meta { color: #4B5563; margin-bottom: 16px; line-height: 1.5; }
      h2 { font-size: 14px; margin: 18px 0 8px 0; border-bottom: 1px solid #D1D5DB; padding-bottom: 4px; color: #0F172A; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
      th, td { border: 1px solid #E5E7EB; padding: 8px; text-align: left; }
      th { background: #F3F4F6; font-weight: 700; }
      .total-row td { font-weight: 700; background: #EFF6FF; }
      .note { margin-top: 16px; font-size: 10px; color: #6B7280; }
    </style>
  </head>
  <body>
    <h1>${bizName || 'Structural Steel & Works Quotation'}</h1>
    <div class="meta">
      ${bizPhone ? `Tel: ${bizPhone}<br/>` : ''}
      <strong>Date:</strong> ${dateStr} &nbsp;|&nbsp;
      <strong>Project:</strong> ${projectName}
      ${clientName ? `<br/><strong>Client:</strong> ${clientName}` : ''}
    </div>

    <h2>1. Reinforcement Steel & Sundries</h2>
    <table>
      <thead>
        <tr><th>Item</th><th>Quantity</th><th>Unit Rate</th><th style="text-align:right;">Amount</th></tr>
      </thead>
      <tbody>
        ${rodRows}
        <tr>
          <td>Binding wire (${est.wireQty} ${est.unit})</td>
          <td>${est.wireQty} ${est.unit}</td>
          <td>${money(est.wireEach)}</td>
          <td style="text-align:right;">${money(est.wireTotal)}</td>
        </tr>
        <tr>
          <td>Bending, cutting & tying labour</td>
          <td>1 lot</td>
          <td>—</td>
          <td style="text-align:right;">${money(est.labour)}</td>
        </tr>
        <tr>
          <td>Transport & other charges</td>
          <td>1 lot</td>
          <td>—</td>
          <td style="text-align:right;">${money(est.transport + est.other)}</td>
        </tr>
        <tr class="total-row">
          <td colspan="3">TOTAL REBAR & WORKS ESTIMATE</td>
          <td style="text-align:right;">${money(est.total)}</td>
        </tr>
      </tbody>
    </table>

    <h2>2. Concrete & Formwork Materials (Mix ${conc.mixRatio})</h2>
    <table>
      <thead>
        <tr><th>Material</th><th>Estimated Quantity</th></tr>
      </thead>
      <tbody>
        <tr><td>Concrete volume</td><td>${conc.volumeM3.toFixed(2)} m³</td></tr>
        <tr><td>Cement (50 kg bags)</td><td>${conc.cementBags} bags</td></tr>
        <tr><td>Sharp sand</td><td>${conc.sandM3.toFixed(2)} m³</td></tr>
        <tr><td>Crushed stones / chippings</td><td>${conc.stoneM3.toFixed(2)} m³</td></tr>
        <tr><td>Formwork / shuttering area</td><td>${conc.formworkM2.toFixed(1)} m² (~${conc.boards} boards)</td></tr>
      </tbody>
    </table>

    <div class="note">
      Estimate for site planning and quotation purposes. Verify structural bar sizes, lap lengths, and cover against approved engineer drawings.
    </div>
  </body>
  </html>`;

  const { uri } = await Print.printToFileAsync({ html });
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error(`PDF generated at ${uri}, but sharing is unavailable on this device.`);
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Quotation - ${projectName}`,
    UTI: 'com.adobe.pdf',
  });
}
REBAR_EOF

node -e '
const fs = require("fs");
let code = fs.readFileSync("src/components/QuoteModal.js", "utf8");
if (!code.includes("exportQuotationPdf")) {
  code = code.replace(
    "import { useTheme } from '\''../theme/themes'\'';",
    "import { exportQuotationPdf } from '\''../logic/pdfQuote.js'\'';\nimport { useTheme } from '\''../theme/themes'\'';"
  );
  code = code.replace(
    "<Pressable style={styles.button} onPress={shareQuote}><Text style={styles.buttonText}>Share / Export Quotation</Text></Pressable>",
    `<Pressable style={styles.button} onPress={shareQuote}><Text style={styles.buttonText}>Share Text Quotation</Text></Pressable>
            <Pressable style={[styles.button, { backgroundColor: "#0F766E" }]} onPress={() => exportQuotationPdf({ bizName, bizPhone, clientName, projectName, items, summary, price, costs, units }).catch((e) => Alert.alert("PDF Error", e.message))}><Text style={styles.buttonText}>Export & Share PDF Quotation</Text></Pressable>`
  );
  fs.writeFileSync("src/components/QuoteModal.js", code, "utf8");
}
console.log("PDF quotation export wired into QuoteModal.");
'
