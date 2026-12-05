import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Share, Alert } from 'react-native';
import { SYSTEMS, cutText, rodsText, cuttingListText, buildBendingRows, ringInfo, upgrade, parseMoney } from '../rebarEngine';
import { styles } from '../styles';

function CuttingList({ summary, cutRows, projectName }) {
  const share = () =>
    Share.share({ message: cuttingListText(summary, cutRows, projectName) }).catch((e) =>
      Alert.alert('Could not share', e.message)
    );
  return (
    <View>
      <Text style={styles.cutHelp}>
        Each bar shows one stock rod: blue parts are pieces to cut, grey is left over. Measure and check before cutting.
      </Text>
      {summary.map((s) => {
        const barRows = cutRows.filter((r) => r.bar.name === s.bar.name);
        return (
          <View key={s.bar.name} style={styles.summaryCard}>
            <Text style={styles.cardTitle}>
              {s.bar.name}: Buy {rodsText(s.bars)} ({cutText(s.stock, s.system)} each)
            </Text>
            {barRows.map((r) => (
              <View key={r.key} style={styles.pattern}>
                <Text style={styles.label}>
                  {r.memberLabel} — {r.label} ({r.bar.name})
                </Text>
                <Text style={styles.line}>
                  Total: {r.totalQty} pieces ({r.perMemberQty} per {r.memberNoun} × {r.memberCount} {r.memberNoun}{r.memberCount > 1 ? 's' : ''})
                </Text>
                {r.isLoop && (
                  <Text style={styles.hint}>
                    1 {r.label.toLowerCase().replace(/s$/, '')} = {cutText(r.pieceLength, r.system)} cut (~{r.perStockRodLoops} per {cutText(r.stock, r.system)} rod)
                  </Text>
                )}
                {r.fullStockCount > 0 && (
                  <View style={{ marginTop: 6 }}>
                    <Text style={styles.line}>
                      • Use full length (no cut): {rodsText(r.fullStockCount)} of {cutText(r.stock, r.system)}
                    </Text>
                    <View style={styles.strip}>
                      <View style={[styles.stripPiece, { flex: r.stock }]} />
                    </View>
                  </View>
                )}
                {r.cutPieces.map((cp, i) => (
                  <View key={i} style={{ marginTop: 6 }}>
                    <Text style={styles.cutHighlight}>
                      • Cut {cp.totalQty} pieces of {cutText(cp.len, r.system)} ({cp.perMemberQty} per {r.memberNoun})
                    </Text>
                    <Text style={styles.hint}>
                      1 stock rod ({cutText(r.stock, r.system)}) gives ~{cp.perStockRod} × {cutText(cp.len, r.system)} (left over: {cutText(cp.leftOnFullCutRod, r.system)})
                    </Text>
                    <View style={styles.strip}>
                      {Array.from({ length: Math.min(cp.perStockRod, 60) }, (_, k) => (
                        <View key={k} style={[styles.stripPiece, { flex: cp.len }]} />
                      ))}
                      {cp.leftOnFullCutRod > 0.001 && <View style={{ flex: cp.leftOnFullCutRod }} />}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        );
      })}
      <Pressable style={styles.button} onPress={share}>
        <Text style={styles.buttonText}>Share cutting list</Text>
      </Pressable>
    </View>
  );
}

function BendingSchedule({ items, projectName }) {
  const rows = buildBendingRows(items);
  const shareNotes = () => {
    const header = projectName ? `BENDING SCHEDULE — ${projectName}` : 'BENDING SCHEDULE';
    const body = rows.map((r) => `• ${r.memberTitle}: ${r.detail}`).join('\n');
    Share.share({ message: `${header}\n\n${body}` }).catch((e) =>
      Alert.alert('Could not share', e.message)
    );
  };
  if (rows.length === 0) {
    return (
      <View style={styles.summaryCard}>
        <Text style={styles.hint}>No stirrup loops, tie loops, or end upturns/anchorages on the current members.</Text>
      </View>
    );
  }
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.cardTitle}>Bending & Loop Fabrication Notes</Text>
      {rows.map((r) => (
        <View key={r.key} style={styles.pattern}>
          <Text style={styles.label}>{r.memberTitle}</Text>
          <Text style={styles.line}>{r.detail}</Text>
        </View>
      ))}
      <Pressable style={[styles.button, { marginTop: 10 }]} onPress={shareNotes}>
        <Text style={styles.buttonText}>Share bending notes</Text>
      </Pressable>
    </View>
  );
}

function RebarVisualPreview({ type, form, units }) {
  const system = SYSTEMS[units];
  const lenUnit = system.length.unit;
  const smUnit = system.small.unit;
  const prefix = units === 'metric' ? 'Y' : '#';
  const toSmallFromLen = units === 'metric' ? 1000 : 12;
  const num = (k, fallback) => {
    const n = Number(String(form[k] ?? '').replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  const formatBar = (k, fallback) => `${prefix}${form[k] || fallback}`;
  const positionsFor = (count, maxDraw = 18) => {
    const safeCount = Math.max(2, count);
    const n = Math.min(safeCount, maxDraw);
    return Array.from({ length: n }, (_, i) => (i / (n - 1)) * 100);
  };

  if (type === 'Slab' || type === 'Footing') {
    const L = num('length', units === 'metric' ? 5 : 16) || (units === 'metric' ? 5 : 16);
    const W = num('width', units === 'metric' ? 4 : 12) || (units === 'metric' ? 4 : 12);
    const coverSm = num('cover', units === 'metric' ? 25 : 0.75);
    const layers = Math.min(2, Math.max(1, Math.round(num('layers', 1) || 1)));
    const barLabel = formatBar('dia', units === 'metric' ? '12' : '4');
    const hasBend = num('bend', 0) > 0;
    const clearLenSm = Math.max(1, L * toSmallFromLen - 2 * coverSm);
    const clearWidSm = Math.max(1, W * toSmallFromLen - 2 * coverSm);
    const gap = Math.max(1, num('lacingSpacing', units === 'metric' ? 200 : 12) || (units === 'metric' ? 200 : 12));
    const spacesAlongWidth = Math.ceil(clearWidSm / gap - 1e-9);
    const barsAlongLength = spacesAlongWidth + 1;
    const spacesAlongLength = Math.ceil(clearLenSm / gap - 1e-9);
    const barsAlongWidth = spacesAlongLength + 1;
    const hasLacing = num('lacingSpacing', 0) >= system.minSpacing;
    const lacingLabel = formatBar('lacingDia', units === 'metric' ? '12' : '4');
    const lacingSpaces = hasLacing ? Math.ceil(clearWidSm / gap - 1e-9) : 0;
    const lacingBars = hasLacing ? lacingSpaces + 1 : 0;
    const ratio = Math.min(1.45, Math.max(0.75, L / W));
    const boxW = ratio >= 1 ? 220 : Math.round(160 * ratio);
    const boxH = ratio >= 1 ? Math.round(220 / ratio) : 160;
    const hPos = positionsFor(barsAlongLength, 16);
    const vPos = positionsFor(barsAlongWidth, 18);
    const lacePos = hasLacing ? positionsFor(lacingBars, 14) : [];
    const sameSize = String(form.dia) === String(form.lacingDia);
    return (
      <View style={styles.visualCard}>
        <View style={styles.visualHeader}>
          <Text style={styles.visualTitle}>Rebar Mesh Preview ({type})</Text>
          <View style={styles.visualBadge}><Text style={styles.visualBadgeText}>{layers === 2 ? '2-Layer Mesh' : '1-Layer Mesh'}</Text></View>
        </View>
        <View style={styles.visualStage}>
          <Text style={styles.dimTop}>Length {L} {lenUnit} → {spacesAlongLength} spaces ({barsAlongWidth} bars @ {gap} {smUnit} - from Lacing)</Text>
          <View style={styles.planRow}>
            <View style={[styles.concreteBox, { width: boxW, height: boxH }]}>
              {layers === 2 && <View style={styles.secondLayerOffset} />}
              <View style={styles.meshGrid}>
                {hPos.map((pct, rIdx) => (
                  <View key={`r-${rIdx}`} pointerEvents="none" style={[styles.absHorizBar, { top: `${pct}%`, height: sameSize ? 2.5 : 3 }]}>{hasBend && <View style={styles.upturnTickLeft} />}{hasBend && <View style={styles.upturnTickRight} />}</View>
                ))}
                {lacePos.map((pct, lIdx) => (
                  <View key={`l-${lIdx}`} pointerEvents="none" style={[styles.absLaceBar, { top: `${pct}%`, height: sameSize ? 2.5 : 2 }]} />
                ))}
                {vPos.map((pct, cIdx) => (
                  <View key={`c-${cIdx}`} pointerEvents="none" style={[styles.absVertBar, { left: `${pct}%`, width: sameSize ? 2.5 : 3 }]} />
                ))}
                {hPos.map((yPct, rIdx) => vPos.map((xPct, cIdx) => (
                  <View key={`n-${rIdx}-${cIdx}`} pointerEvents="none" style={[styles.absNodeDot, { top: `${yPct}%`, left: `${xPct}%` }]} />
                )))}
              </View>
            </View>
            <View style={styles.sideDimBox}>
              <Text style={styles.dimSide}>Width: {W} {lenUnit}</Text>
              <Text style={styles.dimSideBold}>{spacesAlongWidth} spaces</Text>
              <Text style={styles.dimSideSub}>{barsAlongLength} bars @ {gap} {smUnit} (Lacing gap)</Text>
              {hasLacing && <Text style={styles.dimSideLace}>Lace: {lacingSpaces} sp ({lacingBars} {lacingLabel})</Text>}
            </View>
          </View>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}><View style={[styles.legendSwatch, { backgroundColor: '#1E3A8A' }]} /><Text style={styles.legendText}>Along length: {barsAlongLength} {barLabel} per layer</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendSwatch, { backgroundColor: '#0F766E' }]} /><Text style={styles.legendText}>Along width: {barsAlongWidth} {barLabel} per layer</Text></View>
          {hasLacing && <View style={styles.legendItem}><View style={[styles.legendSwatch, { backgroundColor: '#D97706' }]} /><Text style={styles.legendText}>Lacing: {lacingBars} {lacingLabel}</Text></View>}
        </View>
      </View>
    );
  }

  if (type === 'Beam') {
    const topQty = Math.min(6, Math.max(1, Math.round(num('topQty', 2) || 2)));
    const botQty = Math.min(6, Math.max(1, Math.round(num('bottomQty', 3) || 3)));
    const topBar = formatBar('topDia', units === 'metric' ? '12' : '4');
    const botBar = formatBar('bottomDia', units === 'metric' ? '16' : '5');
    const tieBar = formatBar('tieDia', units === 'metric' ? '8' : '3');
    const hasAnchor = num('anchor', 0) > 0;
    const L = num('length', units === 'metric' ? 4 : 13) || (units === 'metric' ? 4 : 13);
    const coverSm = num('cover', units === 'metric' ? 25 : 1.5);
    const tieSp = Math.max(1, num('tieSpacing', units === 'metric' ? 200 : 8) || (units === 'metric' ? 200 : 8));
    const clearRunSm = Math.max(1, L * toSmallFromLen - 2 * coverSm);
    const stirrupSpaces = Math.ceil(clearRunSm / tieSp - 1e-9);
    const stirrupQty = stirrupSpaces + 1;
    const ribPos = positionsFor(stirrupQty, 18);
    const rInfo = ringInfo(form, units);
    return (
      <View style={styles.visualCard}>
        <View style={styles.visualHeader}><Text style={styles.visualTitle}>Rebar Layout Preview (Beam)</Text><View style={styles.visualBadge}><Text style={styles.visualBadgeText}>{stirrupSpaces} spaces · {stirrupQty} stirrups</Text></View></View>
        <View style={styles.splitStage}>
          <View style={styles.subDiagram}>
            <Text style={styles.subDiagramLabel}>Cross-Section</Text>
            <View style={styles.beamSectionBox}><View style={styles.stirrupLoop}><View style={styles.stirrupHook} />
              <View style={styles.rebarDotRow}>{Array.from({ length: topQty }).map((_, i) => (<View key={`t-${i}`} style={[styles.rebarDot, { backgroundColor: '#1E3A8A' }]} />))}</View>
              <View style={styles.rebarDotRow}>{Array.from({ length: botQty }).map((_, i) => (<View key={`b-${i}`} style={[styles.rebarDot, { backgroundColor: '#DC2626' }]} />))}</View>
            </View></View>
            <Text style={styles.captionText}>{form.sizeIs === 'ring' ? 'Ring ' : ''}W: {form.width || '—'} · D: {form.depth || '—'} {smUnit}</Text>
            {rInfo && !rInfo.error && <Text style={styles.captionText}>Stirrup w×h: {rInfo.ringW} × {rInfo.ringH}</Text>}
          </View>
          <View style={[styles.subDiagram, { flex: 1.35 }]}>
            <Text style={styles.subDiagramLabel}>Elevation ({L} {lenUnit} · {stirrupSpaces} sp)</Text>
            <View style={styles.beamElevBox}>
              <View style={styles.beamTopLine}>{hasAnchor && <View style={styles.anchorDownLeft} />}{hasAnchor && <View style={styles.anchorDownRight} />}</View>
              <View style={styles.absRibArea}>{ribPos.map((pct, i) => (<View key={`st-${i}`} style={[styles.absStirrupRib, { left: `${pct}%` }]} />))}</View>
              <View style={styles.beamBotLine}>{hasAnchor && <View style={styles.anchorUpLeft} />}{hasAnchor && <View style={styles.anchorUpRight} />}</View>
            </View>
            <Text style={styles.captionText}>{stirrupQty} {tieBar} @ {tieSp} {smUnit}</Text>
          </View>
        </View>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#1E3A8A' }]} /><Text style={styles.legendText}>Top: {form.topQty || topQty} {topBar}</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} /><Text style={styles.legendText}>Bottom: {form.bottomQty || botQty} {botBar}</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendSwatch, { backgroundColor: '#0F766E' }]} /><Text style={styles.legendText}>Stirrups: {stirrupQty} {tieBar}</Text></View>
        </View>
      </View>
    );
  }

  const mainQty = Math.min(10, Math.max(4, Math.round(num('mainQty', 4) || 4)));
  const mainBar = formatBar('mainDia', units === 'metric' ? '16' : '6');
  const tieBar = formatBar('tieDia', units === 'metric' ? '8' : '3');
  const midCount = Math.max(0, mainQty - 4);
  const leftSideCount = Math.ceil(midCount / 2);
  const rightSideCount = Math.floor(midCount / 2);
  const H = num('length', units === 'metric' ? 3 : 10) || (units === 'metric' ? 3 : 10);
  const tieSp = Math.max(1, num('tieSpacing', units === 'metric' ? 200 : 10) || (units === 'metric' ? 200 : 10));
  const coverSmCol = num('cover', units === 'metric' ? 40 : 1.5);
  const clearRunSm = Math.max(1, H * toSmallFromLen - 2 * coverSmCol);
  const tieSpaces = Math.ceil(clearRunSm / tieSp - 1e-9);
  const tieQty = tieSpaces + 1;
  const ringPos = positionsFor(tieQty, 16);
  return (
    <View style={styles.visualCard}>
      <View style={styles.visualHeader}><Text style={styles.visualTitle}>Rebar Layout Preview (Column)</Text><View style={styles.visualBadge}><Text style={styles.visualBadgeText}>{tieSpaces} spaces · {tieQty} ties</Text></View></View>
      <View style={styles.splitStage}>
        <View style={styles.subDiagram}>
          <Text style={styles.subDiagramLabel}>Plan Section</Text>
          <View style={styles.colSectionBox}><View style={styles.stirrupLoop}><View style={styles.stirrupHook} />
            <View style={styles.rebarDotRow}><View style={[styles.rebarDot, { backgroundColor: '#DC2626' }]} /><View style={[styles.rebarDot, { backgroundColor: '#DC2626' }]} /></View>
            {midCount > 0 && (<View style={styles.rebarDotRow}><View style={styles.sideColDots}>{Array.from({ length: leftSideCount }).map((_, i) => (<View key={`cl-${i}`} style={[styles.rebarDot, { backgroundColor: '#1E3A8A' }]} />))}</View><View style={styles.sideColDots}>{Array.from({ length: rightSideCount }).map((_, i) => (<View key={`cr-${i}`} style={[styles.rebarDot, { backgroundColor: '#1E3A8A' }]} />))}</View></View>)}
            <View style={styles.rebarDotRow}><View style={[styles.rebarDot, { backgroundColor: '#DC2626' }]} /><View style={[styles.rebarDot, { backgroundColor: '#DC2626' }]} /></View>
          </View></View>
          <Text style={styles.captionText}>{form.sizeIs === 'ring' ? 'Ring ' : ''}{form.width || '—'} × {form.depth || '—'} {smUnit}</Text>
        </View>
        <View style={[styles.subDiagram, { flex: 1.2 }]}>
          <Text style={styles.subDiagramLabel}>Height ({H} {lenUnit} · {tieSpaces} sp)</Text>
          <View style={styles.colElevBox}><View style={styles.lapTopBarLeft} /><View style={styles.lapTopBarRight} /><View style={styles.colMainLeft} /><View style={styles.colMainRight} /><View style={styles.absRingArea}>{ringPos.map((pct, i) => (<View key={`tr-${i}`} style={[styles.absTieRing, { top: `${pct}%` }]} />))}</View></View>
          <Text style={styles.captionText}>{tieQty} {tieBar} @ {tieSp} {smUnit}</Text>
        </View>
      </View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} /><Text style={styles.legendText}>Upright: {form.mainQty || mainQty} {mainBar} (+ lap)</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendSwatch, { backgroundColor: '#0F766E' }]} /><Text style={styles.legendText}>Ties: {tieQty} {tieBar}</Text></View>
      </View>
    </View>
  );
}

export default function TotalSummaryScreen({
  projectName,
  warning,
  items,
  summary,
  cutRows,
  price,
  setPrice,
  savedPrices,
  onSavePriceList,
  scrapPercent,
  setScrapPercent,
  extras,
  setExtras,
  isPremium,
  onTogglePremiumDemo,
  onRemoveItem,
  onClearAll,
  onBackToCalculator,
  onOpenProjects,
  onOpenPdfModal,
  showLength,
  showWeight,
}) {
  const [showEngineer, setShowEngineer] = useState(false);
  const [showCuts, setShowCuts] = useState(false);
  const [showBending, setShowBending] = useState(true);

  const priceOf = (s) =>
    price[s.bar.name] ??
    (s.system === 'metric' ? price[s.bar.d] : undefined) ??
    savedPrices[s.bar.name] ??
    '';

  const handlePriceChange = (barName, text) => {
    setPrice((p) => ({ ...p, [barName]: text }));
    if (isPremium) {
      onSavePriceList((prev) => ({ ...prev, [barName]: text }));
    }
  };

  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const netKg = summary.reduce((sum, s) => sum + s.netKg, 0);
  const buyKg = summary.reduce((sum, s) => sum + s.buyKg, 0);
  const steelCost = summary.reduce((sum, s) => sum + s.bars * parseMoney(priceOf(s)), 0);
  const wireCost = parseMoney(extras?.wire);
  const labourCost = parseMoney(extras?.labour);
  const transportCost = parseMoney(extras?.transport);
  const extrasTotal = isPremium ? wireCost + labourCost + transportCost : 0;
  const grandTotal = steelCost + extrasTotal;

  const useFor = {};
  items.forEach((item) => {
    item.groups.map(upgrade).forEach((g) => {
      const barName = g.bar.name;
      if (!useFor[barName]) useFor[barName] = new Set();
      if (g.label.toLowerCase().includes('lacing')) useFor[barName].add('Lacing');
      else if (g.label.toLowerCase().includes('stirrup') || g.label.toLowerCase().includes('tie')) useFor[barName].add(g.label);
      else if (item.type === 'Slab' || item.type === 'Footing') useFor[barName].add('Iron (Slab)');
      else useFor[barName].add(item.type);
    });
  });

  const useText = (barName) => {
    const arr = [...(useFor[barName] || [])];
    return arr.length === 0 ? '' : ` — for ${arr.join(', ')}`;
  };
  const shopText = summary.map((s) => `${s.bars} ${s.bar.name}`).join(' and ');

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.between, { alignItems: 'center', marginBottom: 14 }]}>
        <Pressable style={styles.backPill} onPress={onBackToCalculator} hitSlop={8}>
          <Text style={styles.backPillText}>← Calculator</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pressable style={styles.projPill} onPress={onOpenProjects}>
            <Text style={styles.projPillText}>Projects</Text>
          </Pressable>
          <Text style={styles.screenBadge}>{items.length} {items.length === 1 ? 'member' : 'members'}</Text>
        </View>
      </View>

      <Text style={styles.heading}>Total Order Summary</Text>
      <Text style={styles.subtitle}>{projectName ? `${projectName} · ` : ''}Visual layouts and combined rebar shopping list</Text>
      {!!warning && <Text style={styles.warning}>{warning}</Text>}

      {summary.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No members added yet</Text>
          <Text style={styles.hint}>Go back, enter a Slab, Beam, Column, or Footing, and tap "Calculate & View Total".</Text>
          <Pressable style={[styles.button, { marginTop: 14 }]} onPress={onBackToCalculator}>
            <Text style={styles.buttonText}>Add a member</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.laymanCard}>
            <Text style={styles.laymanTitle}>Buy {totalBars} Long Irons in total</Text>
            <Text style={styles.laymanSub}>Buy them by size — don't mix them:</Text>
            {summary.map((s) => (
              <Text key={s.bar.name} style={styles.laymanLine}>
                • Buy {s.bars} Long Irons ({s.bar.name})
                {s.scrapPct > 0 ? ` (${s.packedBars} packed + ${s.scrapPct}% scrap)` : ''}
                {useText(s.bar.name)}
              </Text>
            ))}
            <View style={styles.shopBox}>
              <Text style={styles.shopLabel}>What to tell the shop man:</Text>
              <Text style={styles.shopText}>“Give me {shopText}.”</Text>
            </View>
          </View>

          <View style={styles.heroCard}>
            <View style={styles.heroRow}>
              <View style={styles.heroStat}>
                <Text style={styles.heroLabel}>TOTAL STOCK RODS</Text>
                <Text style={styles.heroValue}>{totalBars}</Text>
                <Text style={styles.heroSub}>bars to buy</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroLabel}>JOB ESTIMATE</Text>
                <Text style={styles.heroValue}>GH₵{grandTotal.toFixed(2)}</Text>
                <Text style={styles.heroSub}>{extrasTotal > 0 ? `steel + GH₵${extrasTotal.toFixed(0)} extras` : 'priced bars'}</Text>
              </View>
            </View>
            <View style={styles.heroWeightRow}>
              <View style={styles.weightChip}><Text style={styles.weightChipLabel}>Weight to buy</Text><Text style={styles.weightChipValue}>{showWeight(buyKg)}</Text></View>
              <View style={styles.weightChip}><Text style={styles.weightChipLabel}>Net steel used</Text><Text style={styles.weightChipValue}>{showWeight(netKg)}</Text></View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={[styles.between, { alignItems: 'center', marginBottom: 6 }]}>
              <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Scrap Buffer & Extra Job Costs</Text>
              <Pressable style={styles.smallBtnSecondary} onPress={onTogglePremiumDemo}>
                <Text style={styles.smallBtnSecondaryText}>{isPremium ? 'Premium On' : 'Unlock'}</Text>
              </Pressable>
            </View>
            <Text style={styles.hint}>
              Set a scrap buffer (%) for offcuts/bends, and enter binding wire, bending labour, and transport.
            </Text>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.priceLabel}>Scrap buffer (%)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  value={scrapPercent}
                  onChangeText={setScrapPercent}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.priceLabel}>Binding wire (GH₵)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  value={extras?.wire ?? ''}
                  onChangeText={(t) => setExtras((prev) => ({ ...prev, wire: t }))}
                />
              </View>
            </View>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.priceLabel}>Labour / bending (GH₵)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  value={extras?.labour ?? ''}
                  onChangeText={(t) => setExtras((prev) => ({ ...prev, labour: t }))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.priceLabel}>Transport (GH₵)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  value={extras?.transport ?? ''}
                  onChangeText={(t) => setExtras((prev) => ({ ...prev, transport: t }))}
                />
              </View>
            </View>
          </View>

          <Pressable style={styles.pdfBtn} onPress={onOpenPdfModal}>
            <Text style={styles.pdfBtnText}>Export PDF Quotation</Text>
          </Pressable>

          <Pressable style={styles.engineerToggle} onPress={() => setShowEngineer(!showEngineer)}>
            <Text style={styles.engineerToggleText}>{showEngineer ? 'Hide Engineer Details ▲' : 'Show Engineer Details ▼'}</Text>
          </Pressable>

          {showEngineer && (
            <>
              <Text style={styles.groupHeader}>Rods to Buy by Size</Text>
              {summary.map((s) => {
                const unitPrice = parseMoney(priceOf(s));
                const lineCost = s.bars * unitPrice;
                return (
                  <View key={s.bar.name} style={styles.summaryCard}>
                    <View style={[styles.between, { alignItems: 'center', marginBottom: 8 }]}>
                      <View style={styles.barBadge}><Text style={styles.barBadgeText}>{s.bar.name}</Text></View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.buyCountText}>{s.bars} rods</Text>
                        <Text style={styles.stockSubText}>of {showLength(s.stock, s.system)} each</Text>
                      </View>
                    </View>
                    <Text style={styles.metaText}>Used for: {useText(s.bar.name).replace(' — for ', '') || '—'}</Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaText}>Used: {showLength(s.metres, s.system)}</Text>
                      <Text style={styles.metaText}>Buy weight: {showWeight(s.buyKg, s.system)}</Text>
                    </View>
                    <View style={styles.priceRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.priceLabel}>Price per {s.bar.name} rod (GH₵)</Text>
                        <TextInput
                          style={[styles.input, { marginBottom: 0 }]}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          value={String(priceOf(s))}
                          onChangeText={(text) => handlePriceChange(s.bar.name, text)}
                        />
                      </View>
                      <View style={styles.lineTotalBox}>
                        <Text style={styles.priceLabel}>Subtotal</Text>
                        <Text style={styles.lineTotalValue}>GH₵{lineCost.toFixed(2)}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          )}

          <Pressable style={styles.engineerToggle} onPress={() => setShowCuts(!showCuts)}>
            <Text style={styles.engineerToggleText}>{showCuts ? 'Hide Cutting List ▲' : 'Show Cutting List ▼'}</Text>
          </Pressable>
          {showCuts && <CuttingList summary={summary} cutRows={cutRows} projectName={projectName} />}

          <Pressable style={styles.engineerToggle} onPress={() => setShowBending(!showBending)}>
            <Text style={styles.engineerToggleText}>{showBending ? 'Hide Bending Notes ▲' : 'Show Bending Notes ▼'}</Text>
          </Pressable>
          {showBending && <BendingSchedule items={items} projectName={projectName} />}

          <View style={[styles.between, { alignItems: 'center', marginTop: 18, marginBottom: 8 }]}>
            <Text style={[styles.groupHeader, { marginTop: 0, marginBottom: 0 }]}>Included Members & Visuals ({items.length})</Text>
            <Pressable onPress={onClearAll} hitSlop={10}><Text style={styles.remove}>Clear all</Text></Pressable>
          </View>

          {items.map((item, index) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.between}>
                <Text style={styles.cardTitle}>{index + 1}. {item.type} × {item.count}</Text>
                <Pressable onPress={() => onRemoveItem(item.id)} hitSlop={10}><Text style={styles.remove}>Remove</Text></Pressable>
              </View>
              {item.raw && <RebarVisualPreview type={item.type} form={item.raw} units={item.units || 'imperial'} />}
              {item.groups.map(upgrade).map((g) => (
                <Text key={g.label} style={styles.line}>
                  {g.label}: {g.qty} no. {g.bar.name} × {showLength(g.length, g.bar.size ? 'imperial' : 'metric')}
                </Text>
              ))}
            </View>
          ))}

          <Pressable style={[styles.button, { marginTop: 18 }]} onPress={onBackToCalculator}>
            <Text style={styles.buttonText}>+ Add Another Member</Text>
          </Pressable>
        </>
      )}

      <Text style={styles.note}>Estimates only. Stock length and lap follow your calculator settings. Confirm with engineer drawings.</Text>
    </ScrollView>
  );
}
