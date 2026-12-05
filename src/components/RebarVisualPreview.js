import React from 'react';
import { Text, View } from 'react-native';
import { ringInfo } from '../logic/fields';
import { SYSTEMS } from '../logic/systems';
import { useTheme } from '../theme/themes';

export function RebarVisualPreview({ type, form, units }) {
  const { styles } = useTheme();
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
            <Text style={styles.captionText}>W: {form.width || '—'} · D: {form.depth || '—'} {smUnit}</Text>
            {rInfo && !rInfo.error && (
              <Text style={styles.captionText}>Stirrup w×h: {rInfo.ringW} × {rInfo.ringH}</Text>
            )}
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
          <Text style={styles.captionText}>{form.width || '—'} × {form.depth || '—'} {smUnit}</Text>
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
// END OF FILE
