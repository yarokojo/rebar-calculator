import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert,
  KeyboardAvoidingView, Modal, BackHandler, Share, StatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ───────── Calculations ─────────
const FT = 0.3048;
const IN = 25.4;
const LB = 0.45359237;

const metricBar = (d) => ({ name: `Y${d}`, d, kgm: (d * d) / 162 });
const usBar = ([size, inches, lbft]) => ({ name: `#${size}`, size, d: inches * IN, kgm: (lbft * LB) / FT });

const SYSTEMS = {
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

const barKey = (bar) => bar.size ?? bar.d;
const spaces = (distance, spacing) => Math.ceil(distance / spacing - 1e-9);
const countBars = (distance, spacing) => spaces(distance, spacing) + 1;

function pieces(length, stock, lap) {
  if (length <= stock + 1e-9) return [length];
  if (stock - lap <= 0) throw new Error('Stock bar length must be longer than lap length');
  const n = Math.ceil((length - lap) / (stock - lap) - 1e-9);
  const total = length + (n - 1) * lap;
  return [...Array(n - 1).fill(stock), total - (n - 1) * stock];
}
const group = (label, bar, qty, length) => ({ label, bar, qty, length });
const stirrupLength = (width, depth, cover, d) =>
  (2 * (width - 2 * cover + (depth - 2 * cover)) + 8 * d) / 1000;

function calculate(type, v) {
  const c = v.cover / 1000;
  if (type === 'Slab' || type === 'Footing') {
    const x = v.length - 2 * c;
    const y = v.width - 2 * c;
    if (x <= 0 || y <= 0) throw new Error('Cover is too large for this size');
    const bend = (2 * (v.bend || 0)) / 1000;
    if (!v.lacingSpacing || v.lacingSpacing <= 0) {
      throw new Error('Type Lacing gap - it is used to calculate total number of Irons');
    }
    const gap = v.lacingSpacing / 1000;
    const out = [
      group('Bars along length', v.dia, countBars(y, gap) * v.layers * v.count, x + bend),
      group('Bars along width', v.dia, countBars(x, gap) * v.layers * v.count, y + bend),
    ];
    if (v.lacingDia) {
      const laceQty = countBars(y, gap) * (v.lacingLayers || 1) * v.count;
      out.push(group('Lacing bars', v.lacingDia, laceQty, x + bend));
    }
    return out;
  }
  if ((v.width <= 2 * v.cover || v.depth <= 2 * v.cover)) {
    throw new Error('Cover is too large for this section');
  }
  const tie = stirrupLength(v.width, v.depth, v.cover, v.tieDia.d);
  if (type === 'Beam') {
    const run = v.length - 2 * c;
    if (run <= 0) throw new Error('Beam is too short');
    const anchor = (2 * (v.anchor || 0)) / 1000;
    return [
      group('Top bars', v.topDia, v.topQty * v.count, run + anchor),
      group('Bottom bars', v.bottomDia, v.bottomQty * v.count, run + anchor),
      group('Stirrups', v.tieDia, countBars(run, v.tieSpacing / 1000) * v.count, tie),
    ];
  }
  const run = v.length - 2 * c;
  if (run <= 0) throw new Error('Column is too short');
  return [
    { ...group('Main bars (with one lap)', v.mainDia, v.mainQty * v.count, v.length + (v.anchor || 0) / 1000), addLap: true },
    group('Ties', v.tieDia, countBars(run, v.tieSpacing / 1000) * v.count, tie),
  ];
}

const upgrade = (g) => (g.bar ? g : { ...g, bar: metricBar(g.d) });

// Adds the current lap length to bars that need one (column upright bars)
const applyLaps = (items, lapBySystem) =>
  items.map((item) => ({
    ...item,
    groups: item.groups.map(upgrade).map((g) =>
      g.addLap ? { ...g, length: g.length + lapBySystem[g.bar.size ? 'imperial' : 'metric'] } : g
    ),
  }));

const STOCK_LIMITS = { metric: [3, 30], imperial: [10, 100] };
function readStockAndLap(units, stockText, lapText) {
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

// Rods that are cut the same way are listed once, with a count
function patternsOf(rods) {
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

// Cut lengths need more decimals in metres (to the millimetre)
const cutText = (metres, system) =>
  `${(metres / SYSTEMS[system].length.toSI).toFixed(system === 'metric' ? 3 : 2)} ${SYSTEMS[system].length.unit}`;
const rodsText = (n) => `${n} ${n === 1 ? 'rod' : 'rods'}`;

function cuttingListText(summary, projectName) {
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

function CuttingList({ summary, projectName }) {
  const { styles } = useTheme();
  const share = () => Share.share({ message: cuttingListText(summary, projectName) }).catch((e) => Alert.alert('Could not share', e.message));
  return (
    <View>
      <Text style={styles.cutHelp}>Each strip is one long rod. Blue parts are the pieces to cut. Grey is left over. Measure and check before cutting.</Text>
      {summary.map((s) => {
        const left = s.stock * s.bars - s.metres;
        return (
          <View key={s.bar.name} style={styles.summaryCard}>
            <Text style={styles.cardTitle}>{s.bar.name}: {rodsText(s.bars)} of {cutText(s.stock, s.system)}</Text>
            <Text style={styles.hint}>Total left over: {cutText(left, s.system)} ({((left / (s.stock * s.bars)) * 100).toFixed(0)}%)</Text>
            {s.patterns.map((p, i) => (
              <View key={i} style={styles.pattern}>
                <Text style={styles.label}>Cut {rodsText(p.count)} like this:</Text>
                <View style={styles.strip}>
                  {p.cuts.flatMap((c, j) => Array.from({ length: Math.min(c.qty, 60) }, (_, k) => (
                    <View key={`${j}-${k}`} style={[styles.stripPiece, { flex: c.len }]} />
                  )))}
                  {p.left > 0.001 && <View style={{ flex: p.left }} />}
                </View>
                {p.cuts.map((c, j) => (
                  <Text key={j} style={styles.line}>{c.qty} × {cutText(c.len, s.system)}  ({c.tag})</Text>
                ))}
                <Text style={styles.hint}>Left over on each: {cutText(p.left, s.system)}</Text>
              </View>
            ))}
          </View>
        );
      })}
      <Pressable style={styles.button} onPress={share}><Text style={styles.buttonText}>Share cutting list</Text></Pressable>
    </View>
  );
}

// Live check shown while typing: concrete size, ring size and cut length
function ringInfo(form, units) {
  const system = SYSTEMS[units];
  const read = (k) => {
    const text = String(form[k] ?? '').replace(',', '.').trim();
    return text === '' ? NaN : Number(text);
  };
  const width = read('width');
  const depth = read('depth');
  const cover = read('cover');
  const bar = system.bars.find((b) => barKey(b) === read('tieDia'));
  if (!(width > 0 && depth > 0 && cover > 0 && bar)) return null;
  const concrete = [width, depth];
  const ring = [width - 2 * cover, depth - 2 * cover];
  if (ring[0] <= 0 || ring[1] <= 0) return { error: 'Cover is too large for this size. Check width, depth and cover.' };
  const unit = system.small.unit;
  const cut = 2 * (ring[0] + ring[1]) + (8 * bar.d) / system.small.toSI;
  const tidy = (n) => String(Number(n.toFixed(units === 'metric' ? 0 : 2)));
  return {
    concrete: `${tidy(concrete[0])} × ${tidy(concrete[1])} ${unit}`,
    ring: `${tidy(ring[0])} × ${tidy(ring[1])} ${unit}`,
    ringW: `${tidy(ring[0])} ${unit}`,
    ringH: `${tidy(ring[1])} ${unit}`,
    cut: `${tidy(cut)} ${unit}`,
    cover: `${tidy(cover)} ${unit}`,
    bar: bar.name,
  };
}

function BeamStirrupDimensionsBox({ form, units }) {
  const { styles } = useTheme();
  const info = ringInfo(form, units);
  const unit = SYSTEMS[units].small.unit;
  return (
    <View style={styles.autoStirrupBox}>
      <Text style={styles.autoStirrupTitle}>Auto Stirrup Dimensions (w × h)</Text>
      {!info ? (
        <Text style={styles.hint}>
          Set beam width, depth, and cover to auto-calculate stirrup w and h ({unit}).
        </Text>
      ) : info.error ? (
        <Text style={styles.warning}>{info.error}</Text>
      ) : (
        <View style={styles.autoStirrupRow}>
          <View style={styles.autoDimPill}>
            <Text style={styles.autoDimLabel}>Stirrup w (width)</Text>
            <Text style={styles.autoDimVal}>{info.ringW}</Text>
          </View>
          <View style={styles.autoDimPill}>
            <Text style={styles.autoDimLabel}>Stirrup h (height)</Text>
            <Text style={styles.autoDimVal}>{info.ringH}</Text>
          </View>
          <View style={styles.autoDimPill}>
            <Text style={styles.autoDimLabel}>Cut length</Text>
            <Text style={styles.autoDimVal}>{info.cut}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function RingCheck({ type, form, units }) {
  const { styles } = useTheme();
  const info = ringInfo(form, units);
  const loop = type === 'Beam' ? 'stirrup' : 'tie';
  if (!info) return <Text style={styles.hint}>Type width, depth and cover to see the {loop} size here.</Text>;
  if (info.error) return <Text style={styles.warning}>{info.error}</Text>;
  return (
    <View style={styles.ringBox}>
      <Text style={styles.ringSmall}>Cut end of the {type.toLowerCase()} (width × {type === 'Beam' ? 'depth' : 'other side'}). Not to scale.</Text>
      <View style={styles.picOuter}>
        <Text style={styles.picOuterText}>{type.toUpperCase()} (outside): {info.concrete}</Text>
        <View style={styles.picRing}>
          <View style={styles.rebarDotRow}><View style={styles.picDot} /><View style={styles.picDot} /></View>
          <Text style={styles.picRingText}>{loop.toUpperCase()} (iron): {info.ring}</Text>
          <View style={styles.rebarDotRow}><View style={styles.picDot} /><View style={styles.picDot} /></View>
        </View>
        <Text style={styles.picCover}>Gap all round = cover: {info.cover}</Text>
      </View>
      <Text style={styles.ringCut}>Cut each {loop}: about {info.cut}</Text>
      <Text style={styles.ringSmall}>Using {info.cover} cover and {info.bar} iron</Text>
      <Text style={styles.ringSmall}>Change the {type.toLowerCase()} size and the {loop} changes with it.</Text>
    </View>
  );
}

function summarise(items, stockBySystem, lapBySystem) {
  const byBar = {};
  items.forEach((item, index) =>
    item.groups.map(upgrade).forEach((g) => {
      const system = g.bar.size ? 'imperial' : 'metric';
      const entry = (byBar[g.bar.name] = byBar[g.bar.name] || { bar: g.bar, system, list: [] });
      const cut = pieces(g.length, stockBySystem[system], lapBySystem[system]);
      const tag = `${index + 1}. ${item.type} - ${g.label}`;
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

// ───────── Themes ─────────
const makeTheme = (name, primary, secondary, bg, tint, tintBorder, soft, accents, extra) => ({
  name, primary, secondary, bg, tint, tintBorder, soft, accents,
  dark: false, surface: '#fff', text: '#111', muted: '#556',
  ink: primary, ink2: secondary, onPrimary: tint, swatch: primary,
  ...extra,
});
const THEMES = {
  black: makeTheme('Black', '#2563EB', '#0F766E', '#000000', '#1F2937', '#374151', '#CCFBF1', ['#60A5FA', '#F472B6', '#A78BFA', '#2DD4BF'],
    { dark: true, surface: '#111827', text: '#F9FAFB', muted: '#CBD5E1', ink: '#93C5FD', ink2: '#5EEAD4', onPrimary: '#DBEAFE', swatch: '#000000' }),
  sunset: makeTheme('Sunset', '#C2410C', '#BE185D', '#FFF7ED', '#FFEDD5', '#FDBA74', '#FCE7F3', ['#C2410C', '#BE185D', '#7C3AED', '#0F766E']),
  ocean: makeTheme('Ocean', '#1D4ED8', '#0F766E', '#ECFEFF', '#CFFAFE', '#67E8F9', '#CCFBF1', ['#1D4ED8', '#0E7490', '#0F766E', '#7C3AED']),
  grape: makeTheme('Grape', '#6D28D9', '#BE185D', '#F5F3FF', '#EDE9FE', '#C4B5FD', '#FCE7F3', ['#6D28D9', '#BE185D', '#1D4ED8', '#C2410C']),
  forest: makeTheme('Forest', '#166534', '#92400E', '#F0FDF4', '#DCFCE7', '#86EFAC', '#FEF3C7', ['#166534', '#92400E', '#0E7490', '#4D7C0F']),
  classic: makeTheme('Classic', '#1E3A8A', '#0F766E', '#F4F5F7', '#E0E7FF', '#C7D2FE', '#CCFBF1', ['#1E3A8A', '#1E3A8A', '#1E3A8A', '#1E3A8A']),
};
const THEME_KEY = 'rebar_theme';
const ThemeContext = createContext(null);
const useTheme = () => useContext(ThemeContext);

// ───────── Visual ─────────
function RebarVisualPreview({ type, form, units }) {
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

// ───────── Form fields ─────────
const COUNT = ['count', 'Number of identical members', 'number', '1', '1'];
const mesh = (cover, bend) => [
  ['length', 'Length', 'length', '', ''],
  ['width', 'Width', 'length', '', ''],
  ['dia', 'Iron rod size - tap to select', 'bar', '12', '4'],
  ['lacingDia', 'Lacing iron rod size - tap to select', 'bar', '12', '4'],
  ['lacingSpacing', 'Lacing gap (spacing) - calculates total number of Irons', 'small', '200', '12'],
  ['lacingLayers', 'Lacing layers (1 or 2)', 'number', '1', '1'],
  ['cover', 'Cover', 'small', ...cover],
  ['layers', 'Layers (1 or 2)', 'number', '1', '1'],
  ['bend', 'Upturn at each end', 'small', ...bend],
  COUNT,
];
const FIELDS = {
  Slab: mesh(['25', '0.75'], ['0', '0']),
  Footing: mesh(['50', '3'], ['150', '6']),
  Beam: [
    ['length', 'Beam length', 'length', '', ''],
    ['width', 'Width', 'small', '230', '10'],
    ['depth', 'Depth', 'small', '450', '18'],
    ['topQty', 'Number of top bars', 'number', '2', '2'],
    ['topDia', 'Top bar size - tap to select', 'bar', '12', '4'],
    ['bottomQty', 'Number of bottom bars', 'number', '3', '3'],
    ['bottomDia', 'Bottom bar size - tap to select', 'bar', '16', '5'],
    ['tieDia', 'Stirrup size - tap to select', 'bar', '8', '3'],
    ['tieSpacing', 'Stirrup spacing', 'small', '200', '8'],
    ['cover', 'Cover', 'small', '25', '1.5'],
    ['anchor', 'Anchorage at each end', 'small', '0', '0'],
    COUNT,
  ],
  Column: [
    ['length', 'Column height', 'length', '', ''],
    ['width', 'Width', 'small', '230', '12'],
    ['depth', 'Depth', 'small', '230', '12'],
    ['mainQty', 'Number of main bars', 'number', '4', '4'],
    ['mainDia', 'Main bar size - tap to select', 'bar', '16', '6'],
    ['tieDia', 'Tie size - tap to select', 'bar', '8', '3'],
    ['tieSpacing', 'Tie spacing', 'small', '200', '10'],
    ['cover', 'Cover', 'small', '40', '1.5'],
    ['anchor', 'Extra starter or bend', 'small', '0', '0'],
    COUNT,
  ],
};
const OPTIONAL = ['bend', 'anchor'];
function sectionOf(type, key) {
  if (['length', 'width', 'depth'].includes(key)) return `1. ${type} size`;
  if (key === 'count') return 'Quantity';
  if (['cover', 'bend', 'anchor'].includes(key)) return 'Concrete cover and bends';
  if (key.startsWith('lacing')) return 'Lacing - GAP HERE calculates total Irons';
  if (key.startsWith('top')) return '2. Top rods';
  if (key.startsWith('bottom')) return '3. Bottom rods';
  if (key.startsWith('main')) return '2. Upright rods';
  if (key.startsWith('tie')) return type === 'Beam' ? '4. Stirrups (iron loops)' : '3. Ties (iron loops)';
  return '2. Iron rods (size only - tap to select)';
}
const defaults = (type, units) =>
  Object.fromEntries(FIELDS[type].map(([k, , kind, metric, imperial]) =>
    [k, kind === 'bar' ? (units === 'metric' ? metric : imperial) : '']));
// These may be left empty
const BLANK_MEANS = { count: '1', layers: '1', lacingLayers: '1', bend: '0', anchor: '0' };
// Grey example text shown inside an empty box
function placeholderFor(type, key, units) {
  const m = units === 'metric';
  if (key === 'bend') return type === 'Footing' ? `e.g. ${m ? 150 : 6} (empty = 0)` : 'Empty = 0';
  if (key === 'anchor') return `e.g. ${m ? 200 : 8} (empty = 0)`;
  if (BLANK_MEANS[key]) return `Empty = ${BLANK_MEANS[key]}`;
  const lengths = { Slab: m ? [5, 4] : [16, 12], Footing: m ? [1.2, 1.2] : [4, 4] };
  if (key === 'length') return `e.g. ${lengths[type]?.[0] ?? (type === 'Beam' ? (m ? 4 : 13) : (m ? 3 : 10))}`;
  if (key === 'width' && lengths[type]) return `e.g. ${lengths[type][1]}`;
  const field = FIELDS[type].find(([k]) => k === key);
  return `e.g. ${m ? field[3] : field[4]}`;
}
function readPositiveLength(raw, unitObj, label) {
  const n = Number(String(raw).replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) throw new Error(`Check "${label}"`);
  return n * unitObj.toSI;
}
function readValues(type, form, units) {
  const system = SYSTEMS[units];
  const values = {};
  for (const [key, , kind] of FIELDS[type]) {
    const label = infoFor(type, key, units)[0];
    const text = String(form[key] ?? '').trim() || BLANK_MEANS[key] || '';
    const n = text === '' ? NaN : Number(text.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || (n === 0 && !OPTIONAL.includes(key))) throw new Error(`Check "${label}"`);
    if (key === 'lacingSpacing' && n > 0 && n < system.minSpacing) throw new Error(`${label} must be at least ${system.minSpacing} ${system.small.unit}`);
    if (kind === 'bar') {
      const bar = system.bars.find((b) => barKey(b) === n);
      if (!bar) throw new Error(`${label}: use ${system.bars.map(barKey).join(', ')}`);
      values[key] = bar; continue;
    }
    if ((key === 'count' || /Qty$/.test(key)) && !Number.isInteger(n)) throw new Error(`"${label}" must be a whole number`);
    if ((key === 'layers' || key === 'lacingLayers') && n !== 1 && n !== 2) throw new Error(`"${label}" must be 1 or 2`);
    if (key !== 'lacingSpacing' && /spacing/i.test(key) && n < system.minSpacing) throw new Error(`${label} must be at least ${system.minSpacing} ${system.small.unit}`);
    values[key] = kind === 'number' ? n : n * system[kind].toSI;
  }
  const widthKind = FIELDS[type].find(([k]) => k === 'width')?.[2];
  const widthM = widthKind === 'small' ? values.width / 1000 : values.width;
  if (values.count > 500 || values.length > 500 || widthM > 500) throw new Error('That value is too large. Check the units');
  return values;
}
function infoFor(type, key, units) {
  const m = units === 'metric';
  const thing = type.toLowerCase();
  const sizeHelp = m ? 'Tap to select thickness. Y12 = 12mm thick. Use the size on your drawing.' : 'Tap to select bar number. #4 = 1/2 inch thick. #4 (12.7mm) is close to Y12.';
  const sides = {
    length: {
      Slab: ['How long is the floor?', 'Measure the slab from one end to the other.', m ? 'Example: 5' : 'Example: 16'],
      Footing: ['How long is the footing?', 'Measure one side of the concrete base.', m ? 'Example: 1.2' : 'Example: 4'],
      Beam: ['How long is the beam?', 'Measure it end to end.', m ? 'Example: 4' : 'Example: 13'],
      Column: ['How tall is the column?', 'Measure from bottom to top.', m ? 'Example: 3' : 'Example: 10'],
    },
    width: {
      Slab: ['How wide is the floor?', 'The other side of the slab.', m ? 'Example: 4' : 'Example: 12'],
      Footing: ['How wide is the footing?', 'The other side of the base.', m ? 'Example: 1.2' : 'Example: 4'],
      Beam: ['How thick is the beam, side to side?', 'Look at the cut end and measure left to right.', m ? 'Example: 230' : 'Example: 10'],
      Column: ['How wide is one side of the column?', 'Measure one side.', m ? 'Example: 230' : 'Example: 12'],
    },
  };
  if (sides[key]) return sides[key][type];
  const loop = type === 'Beam' ? 'stirrup' : 'tie';
  const coverExample = m ? `Example: ${type === 'Footing' ? 50 : type === 'Column' ? 40 : 25}` : `Example: ${type === 'Footing' ? 3 : type === 'Column' || type === 'Beam' ? 1.5 : 0.75}`;
  return {
    depth: type === 'Beam' ? ['How deep is the beam, top to bottom?', 'The height of the beam itself.', m ? 'Example: 450' : 'Example: 18'] : ['How wide is the other side of the column?', 'For a square column, same as first.', m ? 'Example: 230' : 'Example: 12'],
    dia: ['Iron rod size - tap to select (size only, no gap)', 'Iron has size only. Gap comes from Lacing below. Tap Y12, Y10, Y16 to change.', m ? 'Selected: Y12 (starting choice)' : 'Selected: #4'],
    lacingDia: ['Lacing iron rod size - tap to select', 'Starts at 12mm. Tap to change if your drawing says different.', m ? 'Selected: Y12 (starting choice)' : 'Selected: #4'],
    lacingSpacing: ['Lacing gap - this gap calculates TOTAL NUMBER of Irons', 'Type the gap here. This one gap is used for Iron and Lacing. Iron has no gap of its own.', m ? 'Example: 200' : 'Example: 12'],
    lacingLayers: ['How many lacing layers?', 'Type 1 or 2.', 'Example: 1'],
    layers: ['How many nets of rods?', 'Type 1 for one net, 2 for bottom + top.', 'Example: 1'],
    cover: ['Concrete covering the iron', 'Distance from outside of concrete to iron.', coverExample],
    bend: ['Bent-up end of each rod', 'Height of ONE folded end. 0 if straight.', m ? 'Example: 150' : 'Example: 6'],
    anchor: type === 'Column' ? ['Extra rod for bending or joining below', 'Any extra iron on each upright rod.', m ? 'Example: 300' : 'Example: 12'] : ['Extra rod going into the support', 'Extra length at ONE end into column/wall.', m ? 'Example: 200' : 'Example: 8'],
    topQty: ['How many rods at the TOP?', 'Count long rods along top of one beam.', 'Example: 2'],
    topDia: ['Top bar size - tap to select', sizeHelp, m ? 'Example: 12' : 'Example: 4'],
    bottomQty: ['How many rods at the BOTTOM?', 'Count long rods along bottom.', 'Example: 3'],
    bottomDia: ['Bottom bar size - tap to select', sizeHelp, m ? 'Example: 16' : 'Example: 5'],
    mainQty: ['How many upright rods?', 'Count rods inside one column.', 'Example: 4'],
    mainDia: ['Main bar size - tap to select', sizeHelp, m ? 'Example: 16' : 'Example: 6'],
    tieDia: [`${loop} size - tap to select`, `A ${loop} is a small loop around long rods. ${sizeHelp}`, m ? 'Example: 8' : 'Example: 3'],
    tieSpacing: [`Gap between ${loop}s`, `Distance from one ${loop} to next.`, m ? 'Example: 200' : 'Example: 8'],
    count: [`How many ${thing}s like this?`, `If several are exactly same, enter how many. Otherwise 1.`, 'Example: 6'],
  }[key];
}
const GUIDE = [
  ['Simple words', 'Iron rod / Rebar: the iron inside concrete.\nSlab: flat concrete floor/roof.\nFooting: concrete base in ground.\nBeam: horizontal concrete support.\nColumn: upright concrete pillar.\nLacing: smaller iron rods that hold the main iron. Lacing gap calculates total number of Irons in Slab.'],
  ['What this app does', 'Estimates rebar for slabs, footings, beams and columns: number of bars, cut lengths, stock bars to buy, weight and cost.'],
  ['Steps', '1. Choose Metric or Imperial.\n2. Set Stock bar length and Lap length.\n3. Choose Slab, Footing, Beam or Column.\n4. For Slab: Tap to select Iron size (default Y12) and Lacing size (default Y12). Type Lacing gap. That gap calculates total Irons.\n5. Tap "Calculate & View Total".'],
  ['Iron vs Lacing - Slab - Ghana', 'Iron: size only, tap to select, default Y12.\nLacing: size + gap, tap to select, default Y12. Use the size on your drawing. That gap calculates total number of Irons.'],
  ['Units - CORRECT CONVERSION', 'Metric: lengths in m, small sizes in mm. Y12 = 12mm.\nImperial: lengths in ft, small in inches. #4 = 1/2 inch.\nCORRECT: 12m = 39.37 ft. 30 ft = 9.14m. Switching units now CONVERTS, it does not reset to a different iron.'],
  ['Cover', 'Concrete between face and steel. Taken off at both ends.'],
  ['Number of bars', 'Distance across (less cover) / Lacing gap, rounded up, plus 1. Example: 3950 / 200 = 19.75 -> 20 + 1 = 21 bars.'],
  ['Stirrups and ties', 'Length = 2(a + b) + 8d, where a,b are the ring width and depth, d is loop bar thickness. For a beam, stirrup w and h are calculated automatically and shown in the Stirrups section.'],
  ['Laps and stock bars', 'Longer bars are split and overlapped. Short pieces packed into stock bars to reduce waste.'],
  ['Projects', 'Keep a separate order for each client or site. Tap the project name under the title to create, open, rename or delete one. Each project keeps its own members and prices.'],
  ['Cutting list', 'On the Total page, tap "Show Cutting List". It shows how to cut each long rod and what is left over. The number before each member (1., 2.) matches the member list. It does not allow for steel lost at each cut.'],
  ['Weight and cost', 'Metric kg/m = d x d / 162. Cost = stock bars x price per bar.'],
  ['Important', 'Estimate only, not structural design. Use sizes from engineer drawings. Binding wire not included.'],
];
function Guide({ visible, onClose }) {
  const { styles, theme } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>How to use</Text>
          {GUIDE.map(([title, body], index) => (<View key={title} style={[styles.section, { borderLeftColor: theme.accents[index % 4] }]}><Text style={[styles.sectionTitle, { color: theme.accents[index % 4] }]}>{title}</Text><Text style={styles.line}>{body}</Text></View>))}
          <Pressable style={styles.button} onPress={onClose}><Text style={styles.buttonText}>Back to Settings</Text></Pressable>
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}

// ───────── Settings ─────────
function Settings({ visible, onClose }) {
  const { styles, themeKey, setThemeKey } = useTheme();
  const [showGuide, setShowGuide] = useState(false);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Settings</Text>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Help</Text>
            <Text style={styles.hint}>What the words mean and how to calculate.</Text>
            <Pressable style={styles.secondaryButton} onPress={() => setShowGuide(true)}><Text style={styles.secondaryButtonText}>How to use</Text></Pressable>
          </View>
          <Guide visible={showGuide} onClose={() => setShowGuide(false)} />
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Theme</Text>
            <Text style={styles.hint}>Tap a colour. The app remembers your choice.</Text>
            {Object.entries(THEMES).map(([key, t]) => (
              <Pressable key={key} style={[styles.themeOption, themeKey === key && styles.themeOptionOn]} onPress={() => setThemeKey(key)}>
                <View style={[styles.themeDot, { backgroundColor: t.swatch }]} />
                <Text style={styles.themeName}>{t.name}</Text>
                <Text style={styles.themeTick}>{themeKey === key ? '✓' : ''}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={styles.button} onPress={onClose}><Text style={styles.buttonText}>Back to calculator</Text></Pressable>
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}

// ───────── Projects ─────────
const newProject = (name, items = [], price = {}) =>
  ({ id: `p${Date.now()}${Math.floor(Math.random() * 1000)}`, name, items, price });
const FIRST_PROJECT = { id: 'first', name: 'My Project', items: [], price: {} };
const membersText = (n) => `${n} ${n === 1 ? 'member' : 'members'}`;

function Projects({ visible, projects, activeId, onOpen, onCreate, onRename, onDelete, onClose }) {
  const { styles } = useTheme();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const reset = () => { setName(''); setEditingId(null); };
  const close = () => { reset(); onClose(); };
  const save = () => {
    const text = name.trim();
    if (!text) { Alert.alert('Name needed', 'Type a name, such as the client or site name.'); return; }
    if (projects.some((p) => p.id !== editingId && p.name.toLowerCase() === text.toLowerCase())) {
      Alert.alert('Name already used', 'Choose a different project name.'); return;
    }
    if (editingId) { onRename(editingId, text); reset(); } else { onCreate(text); close(); }
  };
  const confirmDelete = (p) => Alert.alert(`Delete "${p.name}"?`, `Its ${membersText(p.items.length)} and prices will be removed. This cannot be undone.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { reset(); onDelete(p.id); } },
  ]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Projects</Text>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{editingId ? 'Rename project' : 'New project'}</Text>
            <TextInput style={styles.input} placeholder="e.g. Mr. Client - House" placeholderTextColor="#9CA3AF" maxLength={40} value={name} onChangeText={setName} />
            <Pressable style={styles.button} onPress={save}><Text style={styles.buttonText}>{editingId ? 'Save name' : 'Create project'}</Text></Pressable>
            {!!editingId && <Pressable style={styles.secondaryButton} onPress={reset}><Text style={styles.secondaryButtonText}>Cancel rename</Text></Pressable>}
          </View>
          {projects.map((p) => (
            <View key={p.id} style={[styles.themeOption, styles.projectCard, p.id === activeId && styles.themeOptionOn]}>
              <Pressable onPress={() => { onOpen(p.id); close(); }}>
                <Text style={styles.themeName}>{p.id === activeId ? '✓ ' : ''}{p.name}</Text>
                <Text style={styles.hint}>{membersText(p.items.length)} · tap to open</Text>
              </Pressable>
              <View style={styles.projectActions}>
                <Pressable onPress={() => { setEditingId(p.id); setName(p.name); }} hitSlop={10}><Text style={styles.projectLink}>Rename</Text></Pressable>
                <Pressable onPress={() => confirmDelete(p)} hitSlop={10}><Text style={styles.remove}>Delete</Text></Pressable>
              </View>
            </View>
          ))}
          <Pressable style={styles.button} onPress={close}><Text style={styles.buttonText}>Back to calculator</Text></Pressable>
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}

// ───────── Total Summary ─────────
function TotalSummaryScreen({ projectName, warning, items, summary, price, setPrice, onRemoveItem, onClearAll, onBackToCalculator, showLength, showWeight }) {
  const { styles } = useTheme();
  const [showEngineer, setShowEngineer] = useState(false);
  const [showCuts, setShowCuts] = useState(false);
  const priceOf = (s) => price[s.bar.name] ?? (s.system === 'metric' ? price[s.bar.d] : undefined) ?? '';
  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const netKg = summary.reduce((sum, s) => sum + s.netKg, 0);
  const buyKg = summary.reduce((sum, s) => sum + s.buyKg, 0);
  const cost = summary.reduce((sum, s) => sum + s.bars * (Number(String(priceOf(s)).replace(',', '.')) || 0), 0);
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
    if (arr.length === 0) return '';
    return ` — for ${arr.join(', ')}`;
  };
  const shopText = summary.map((s) => `${s.bars} ${s.bar.name}`).join(' and ');
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.between, { alignItems: 'center', marginBottom: 14 }]}>
        <Pressable style={styles.backPill} onPress={onBackToCalculator} hitSlop={8}><Text style={styles.backPillText}>← Calculator</Text></Pressable>
        <Text style={styles.screenBadge}>{items.length} {items.length === 1 ? 'member' : 'members'}</Text>
      </View>
      <Text style={styles.heading}>Total Order Summary</Text>
      <Text style={styles.subtitle}>📁 {projectName} · rebar shopping list</Text>
      {!!warning && <Text style={styles.warning}>{warning}</Text>}
      {summary.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.cardTitle}>No members added yet</Text><Text style={styles.hint}>Go back, enter a Slab, Beam, Column, or Footing, and tap "Calculate & View Total".</Text><Pressable style={[styles.button, { marginTop: 14 }]} onPress={onBackToCalculator}><Text style={styles.buttonText}>Add a member</Text></Pressable></View>
      ) : (<>
        <View style={styles.laymanCard}>
          <Text style={styles.laymanTitle}>Buy {totalBars} Long Irons in total</Text>
          <Text style={styles.laymanSub}>Buy them by size — don't mix them:</Text>
          {summary.map((s) => (
            <Text key={s.bar.name} style={styles.laymanLine}>• Buy {s.bars} Long Irons ({s.bar.name}){useText(s.bar.name)}</Text>
          ))}
          <View style={styles.shopBox}>
            <Text style={styles.shopLabel}>What to tell the shop man:</Text>
            <Text style={styles.shopText}>“Give me {shopText}.”</Text>
          </View>
        </View>
        <View style={styles.heroCard}><View style={styles.heroRow}><View style={styles.heroStat}><Text style={styles.heroLabel}>TOTAL STOCK RODS</Text><Text style={styles.heroValue}>{totalBars}</Text><Text style={styles.heroSub}>bars to buy</Text></View><View style={styles.heroDivider} /><View style={styles.heroStat}><Text style={styles.heroLabel}>ESTIMATED COST</Text><Text style={styles.heroValue}>GH₵{cost.toFixed(2)}</Text><Text style={styles.heroSub}>priced bars</Text></View></View>
          <View style={styles.heroWeightRow}><View style={styles.weightChip}><Text style={styles.weightChipLabel}>Weight to buy</Text><Text style={styles.weightChipValue}>{showWeight(buyKg)}</Text></View><View style={styles.weightChip}><Text style={styles.weightChipLabel}>Net steel used</Text><Text style={styles.weightChipValue}>{showWeight(netKg)}</Text></View></View></View>
        <Pressable style={styles.engineerToggle} onPress={() => setShowEngineer(!showEngineer)}>
          <Text style={styles.engineerToggleText}>{showEngineer ? 'Hide Engineer Details ▲' : 'Show Engineer Details ▼'}</Text>
        </Pressable>
        {showEngineer && (<>
          <Text style={styles.groupHeader}>Rods to Buy by Size</Text>
          {summary.map((s) => {
            const unitPrice = Number(String(priceOf(s)).replace(',', '.')) || 0;
            const lineCost = s.bars * unitPrice;
            return (<View key={s.bar.name} style={styles.summaryCard}><View style={[styles.between, { alignItems: 'center', marginBottom: 8 }]}><View style={styles.barBadge}><Text style={styles.barBadgeText}>{s.bar.name}</Text></View><View style={{ alignItems: 'flex-end' }}><Text style={styles.buyCountText}>{rodsText(s.bars)}</Text><Text style={styles.stockSubText}>of {showLength(s.stock, s.system)} each</Text></View></View>
              <Text style={styles.metaText}>Used for: {useText(s.bar.name).replace(' — for ', '') || '—'}</Text>
              <View style={styles.metaRow}><Text style={styles.metaText}>Used: {showLength(s.metres, s.system)}</Text><Text style={styles.metaText}>Buy weight: {showWeight(s.buyKg, s.system)}</Text></View>
              <View style={styles.priceRow}><View style={{ flex: 1 }}><Text style={styles.priceLabel}>Price per {s.bar.name} rod (GH₵)</Text><TextInput style={[styles.input, { marginBottom: 0 }]} keyboardType="decimal-pad" placeholder="0.00" value={priceOf(s)} onChangeText={(text) => setPrice((p) => ({ ...p, [s.bar.name]: text }))} /></View><View style={styles.lineTotalBox}><Text style={styles.priceLabel}>Subtotal</Text><Text style={styles.lineTotalValue}>GH₵{lineCost.toFixed(2)}</Text></View></View></View>);
          })}
        </>)}
        <Pressable style={styles.engineerToggle} onPress={() => setShowCuts(!showCuts)}>
          <Text style={styles.engineerToggleText}>{showCuts ? 'Hide Cutting List ▲' : 'Show Cutting List ▼'}</Text>
        </Pressable>
        {showCuts && <CuttingList summary={summary} projectName={projectName} />}
        <View style={[styles.between, { alignItems: 'center', marginTop: 18, marginBottom: 8 }]}><Text style={[styles.groupHeader, { marginTop: 0, marginBottom: 0 }]}>Included Members & Visuals ({items.length})</Text><Pressable onPress={onClearAll} hitSlop={10}><Text style={styles.remove}>Clear all</Text></Pressable></View>
        {items.map((item, index) => (<View key={item.id} style={styles.card}><View style={styles.between}><Text style={styles.cardTitle}>{index + 1}. {item.type} × {item.count}</Text><Pressable onPress={() => onRemoveItem(item.id)} hitSlop={10}><Text style={styles.remove}>Remove</Text></Pressable></View>
          {item.raw && (<RebarVisualPreview type={item.type} form={item.raw} units={item.units || 'imperial'} />)}
          {item.groups.map(upgrade).map((g) => (<Text key={g.label} style={styles.line}>{g.label}: {g.qty} no. {g.bar.name} × {showLength(g.length, g.bar.size ? 'imperial' : 'metric')}</Text>))}
        </View>))}
        <Pressable style={[styles.button, { marginTop: 18 }]} onPress={onBackToCalculator}><Text style={styles.buttonText}>+ Add Another Member</Text></Pressable>
      </>)}
      <Text style={styles.note}>Estimates only. Stock length and lap follow your calculator settings. Binding wire is not included. Confirm with engineer drawings.</Text>
    </ScrollView>
  );
}
const SAVE_KEY = 'rebar_estimate';
function Calculator() {
  const { styles, theme } = useTheme();
  const [showSettings, setShowSettings] = useState(false);
  const [units, setUnits] = useState('imperial');
  const [type, setType] = useState('Slab');
  const [form, setForm] = useState(defaults('Slab', 'imperial'));
  const [stockInput, setStockInput] = useState({ metric: '', imperial: '' });
  const [lapInput, setLapInput] = useState({ metric: '', imperial: '' });
  const [projects, setProjects] = useState([FIRST_PROJECT]);
  const [activeId, setActiveId] = useState(FIRST_PROJECT.id);
  const [showProjects, setShowProjects] = useState(false);
  const project = projects.find((p) => p.id === activeId) || projects[0];
  const { items, price } = project;
  // Changes always go to the open project
  const changeProject = (key) => (value) => setProjects((list) => list.map(
    (p) => (p.id === project.id ? { ...p, [key]: typeof value === 'function' ? value(p[key]) : value } : p)));
  const setItems = changeProject('items');
  const setPrice = changeProject('price');
  const [loaded, setLoaded] = useState(false);
  const [activeScreen, setActiveScreen] = useState('calculator');
  useEffect(() => {
    AsyncStorage.getItem(SAVE_KEY).then((json) => {
      const saved = JSON.parse(json || '{}');
      // An order saved before projects existed becomes the first project
      const list = Array.isArray(saved.projects) && saved.projects.length
        ? saved.projects
        : [{ ...FIRST_PROJECT, items: saved.items || [], price: saved.price || {} }];
      setProjects(list);
      setActiveId(list.some((p) => p.id === saved.activeId) ? saved.activeId : list[0].id);
      // Boxes saved by the older version held pre-filled numbers, so start those empty
      const keepBoxes = saved.blankBoxes === true;
      const typed = (values, name) => Object.fromEntries(Object.entries(values || {}).map(
        ([u, v]) => [u, !keepBoxes && v === SYSTEMS[u]?.[name] ? '' : v]));
      if (saved.stockInput) setStockInput((prev) => ({ ...prev, ...typed(saved.stockInput, 'defaultStock') }));
      if (saved.lapInput) setLapInput((prev) => ({ ...prev, ...typed(saved.lapInput, 'defaultLap') }));
      const u = SYSTEMS[saved.units] ? saved.units : 'imperial';
      const t = FIELDS[saved.type] ? saved.type : 'Slab';
      setUnits(u); setType(t);
      // A stirrup size saved with the removed button is not a beam size, so start those boxes empty
      setForm({ ...defaults(t, u), ...(keepBoxes && saved.form?.sizeIs !== 'ring' ? saved.form : {}), sizeIs: undefined });
    }).catch(() => {}).finally(() => setLoaded(true));
  }, []);
  useEffect(() => { if (loaded) AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ projects, activeId: project.id, units, stockInput, lapInput, type, form, blankBoxes: true })).catch(() => {}); }, [projects, activeId, units, stockInput, lapInput, type, form, loaded]);
  const system = SYSTEMS[units];
  const add = () => {
    try {
      readStockAndLap(units, stockInput[units], lapInput[units]);
      const values = readValues(type, form, units);
      const groups = calculate(type, values);
      setItems((list) => [...list, { id: String(Date.now()), type, count: values.count, units, raw: { ...form }, groups }]);
      setActiveScreen('summary');
    } catch (error) { Alert.alert('Check your input', error.message); }
  };
  // Empties the typed boxes. Saved members and prices are kept.
  const emptyBoxes = () => {
    setForm(defaults(type, units));
    setStockInput((prev) => ({ ...prev, [units]: '' }));
    setLapInput((prev) => ({ ...prev, [units]: '' }));
  };
  const deleteEverything = () => {
    emptyBoxes();
    setItems([]);
    setPrice({});
  };
  const clearAllFields = () =>
    Alert.alert('What do you want to clear?', `Project "${project.name}": ${membersText(items.length)} saved`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Empty this project', style: 'destructive', onPress: deleteEverything },
      { text: 'Empty boxes only', onPress: emptyBoxes },
    ]);
  const createProject = (name) => {
    const made = newProject(name, [], { ...price }); // start with the current prices
    setProjects((list) => [...list, made]);
    setActiveId(made.id);
  };
  const renameProject = (id, name) => setProjects((list) => list.map((p) => (p.id === id ? { ...p, name } : p)));
  const deleteProject = (id) => {
    const rest = projects.filter((p) => p.id !== id);
    const list = rest.length ? rest : [newProject('My Project')];
    setProjects(list);
    if (id === project.id) setActiveId(list[0].id);
  };
  const removeItem = (id) => setItems((l) => l.filter((i) => i.id !== id));
  const clearAll = () => Alert.alert('Clear all items?', 'This will remove every calculated member.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear all', style: 'destructive', onPress: () => { setItems([]); setActiveScreen('calculator'); } }]);
  let warning = '';
  const safeStockAndLap = (u) => {
    try {
      return readStockAndLap(u, stockInput[u], lapInput[u]);
    } catch (error) {
      const sys = SYSTEMS[u];
      if (u === units || items.some((i) => i.units === u)) {
        warning = `${error.message}. Totals are using the standard ${sys.defaultStock} ${sys.length.unit} bar and ${sys.defaultLap} ${sys.length.unit} lap until you correct it.`;
      }
      return readStockAndLap(u, sys.defaultStock, sys.defaultLap);
    }
  };
  const metricSettings = safeStockAndLap('metric');
  const imperialSettings = safeStockAndLap('imperial');
  const laps = { metric: metricSettings.lapSI, imperial: imperialSettings.lapSI };
  const lappedItems = applyLaps(items, laps);
  const summary = summarise(lappedItems, { metric: metricSettings.stockSI, imperial: imperialSettings.stockSI }, laps);
  // Phone back button returns from the summary to the calculator
  useEffect(() => {
    if (activeScreen !== 'summary') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setActiveScreen('calculator');
      return true;
    });
    return () => sub.remove();
  }, [activeScreen]);
  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const barToNext = (val, nextSys) => {
    const n = Number(String(val).replace(',', '.'));
    if (!Number.isFinite(n)) return val;
    if (nextSys === 'imperial') {
      if (n <= 10) return '3';
      if (n <= 12) return '4';
      if (n <= 16) return '5';
      if (n <= 20) return '6';
      if (n <= 25) return '8';
      return '10';
    } else {
      const map = { '2': '6', '3': '10', '4': '12', '5': '16', '6': '20', '7': '20', '8': '25', '9': '25', '10': '32', '11': '32' };
      return map[String(n)] ?? val;
    }
  };
  const convertForm = (curForm, fromUnits, toUnits) => {
    const fromSys = SYSTEMS[fromUnits];
    const toSys = SYSTEMS[toUnits];
    const out = {};
    for (const [key, , kind] of FIELDS[type]) {
      const raw = curForm[key];
      if (raw === '' || raw == null) { out[key] = raw; continue; }
      if (kind === 'bar') { out[key] = barToNext(raw, toUnits); continue; }
      if (kind === 'number') { out[key] = raw; continue; }
      const n = Number(String(raw).replace(',', '.'));
      if (!Number.isFinite(n)) { out[key] = raw; continue; }
      const si = n * fromSys[kind].toSI;
      const converted = si / toSys[kind].toSI;
      out[key] = toUnits === 'metric' && kind === 'small' ? String(Math.round(converted)) : String(Number(converted.toFixed(2)));
    }
    return out;
  };
  const changeUnits = (next) => {
    if (next === units) return;
    const curSys = SYSTEMS[units];
    const nextSys = SYSTEMS[next];
    const curStock = Number(String(stockInput[units]).replace(',', '.'));
    const curLap = Number(String(lapInput[units]).replace(',', '.'));
    const stockSI = Number.isFinite(curStock) && curStock > 0 ? curStock * curSys.length.toSI : 12;
    const lapSI = Number.isFinite(curLap) && curLap > 0 ? curLap * curSys.length.toSI : 1;
    const newStock = (stockSI / nextSys.length.toSI).toFixed(2);
    const newLap = (lapSI / nextSys.length.toSI).toFixed(2);
    setStockInput((prev) => ({ ...prev, [next]: String(stockInput[units]).trim() ? newStock : '' }));
    setLapInput((prev) => ({ ...prev, [next]: String(lapInput[units]).trim() ? newLap : '' }));
    setForm((prev) => convertForm(prev, units, next));
    setUnits(next);
  };
  const showLength = (metres, itemUnits) => `${(metres / SYSTEMS[itemUnits].length.toSI).toFixed(2)} ${SYSTEMS[itemUnits].length.unit}`;
  const showWeight = (kg, u = units) => `${(kg * SYSTEMS[u].weight.perKg).toFixed(1)} ${SYSTEMS[u].weight.unit}`;
  if (activeScreen === 'summary') return (<TotalSummaryScreen projectName={project.name} warning={warning} items={lappedItems} summary={summary} price={price} setPrice={setPrice} onRemoveItem={removeItem} onClearAll={clearAll} onBackToCalculator={() => setActiveScreen('calculator')} showLength={showLength} showWeight={showWeight} />);
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ marginBottom: 12 }}><View style={styles.titleRow}><Text style={[styles.heading, { color: theme.ink }]}>Rebar Estimator</Text><Pressable style={styles.settingsButton} hitSlop={8} onPress={() => setShowSettings(true)}><Text style={styles.white}>⚙ Settings</Text></Pressable></View><View style={styles.banner}>{theme.accents.map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}</View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{items.length > 0 && (<Pressable style={styles.summaryTopBtn} onPress={() => setActiveScreen('summary')}><Text style={styles.summaryTopBtnText}>Total ({totalBars})</Text></Pressable>)}<Pressable style={styles.clearTopBtn} onPress={clearAllFields}><Text style={styles.clearTopBtnText}>Clear</Text></Pressable></View></View>
      <Settings visible={showSettings} onClose={() => setShowSettings(false)} />
      <Pressable style={styles.projectBar} onPress={() => setShowProjects(true)}>
        <Text style={styles.projectName} numberOfLines={1}>📁 {project.name}</Text>
        <Text style={styles.projectLink}>Change ▾</Text>
      </Pressable>
      <Projects visible={showProjects} projects={projects} activeId={project.id} onOpen={setActiveId} onCreate={createProject} onRename={renameProject} onDelete={deleteProject} onClose={() => setShowProjects(false)} />
      <View style={styles.tabs}>{Object.keys(SYSTEMS).map((key) => (<Pressable key={key} style={[styles.tab, units === key && styles.tabOn]} onPress={() => changeUnits(key)}><Text style={[styles.tabText, units === key && styles.white]}>{SYSTEMS[key].title} ({SYSTEMS[key].length.unit}, {SYSTEMS[key].small.unit})</Text></Pressable>))}</View>
      <View style={styles.section}><Text style={styles.sectionTitle}>Stock bar & lap settings</Text><Text style={styles.hint}>Same iron in both units: 12m = 39.37 ft</Text><View style={styles.row}><View style={styles.half}><Text style={styles.label}>Stock bar length ({system.length.unit})</Text><Text style={styles.hint}>{units === 'imperial' ? 'e.g. 39.37 ft (12 m)' : 'e.g. 12 m'}</Text><TextInput style={styles.input} keyboardType="decimal-pad" placeholder={`Empty = ${system.defaultStock}`} placeholderTextColor="#9CA3AF" value={stockInput[units]} onChangeText={(text) => setStockInput((prev) => ({ ...prev, [units]: text }))} /></View><View style={styles.half}><Text style={styles.label}>Lap length ({system.length.unit})</Text><Text style={styles.hint}>{units === 'imperial' ? 'e.g. 3.28 ft (1 m)' : 'e.g. 1 m'}</Text><TextInput style={styles.input} keyboardType="decimal-pad" placeholder={`Empty = ${system.defaultLap}`} placeholderTextColor="#9CA3AF" value={lapInput[units]} onChangeText={(text) => setLapInput((prev) => ({ ...prev, [units]: text }))} /></View></View></View>
      {!!warning && <Text style={styles.warning}>{warning}</Text>}
      <View style={styles.tabs}>{Object.keys(FIELDS).map((name) => (<Pressable key={name} style={[styles.tab, type === name && styles.tabOn]} onPress={() => { if (name === type) return; setType(name); setForm(defaults(name, units)); }}><Text style={[styles.tabText, type === name && styles.white]}>{name}</Text></Pressable>))}</View>
      {[...new Set(FIELDS[type].map(([key]) => sectionOf(type, key)))].map((section, index) => (
        <View key={section} style={[styles.section, { borderLeftColor: theme.accents[index % 4] }]}><Text style={[styles.sectionTitle, { color: theme.accents[index % 4] }]}>{section}</Text>
          {FIELDS[type].filter(([key]) => sectionOf(type, key) === section).map(([key, , kind]) => {
            const [name, meaning, example] = infoFor(type, key, units);
            if (kind === 'bar') {
              const prefix = units === 'metric' ? 'Y' : '#';
              return (
                <View key={key}>
                  <Text style={styles.label}>{name}</Text>
                  <Text style={styles.hint}>{meaning}</Text>
                  <Text style={styles.example}>{example}</Text>
                  <View style={styles.chipRow}>
                    {system.bars.map((b) => {
                      const v = String(barKey(b));
                      const selected = String(form[key]) === v;
                      return (
                        <Pressable key={v} style={[styles.chip, selected && styles.chipOn]} onPress={() => setForm((f) => ({ ...f, [key]: v }))}>
                          <Text style={[styles.chipText, selected && styles.white]}>{prefix}{v}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.selectedBarText}>Selected: {prefix}{form[key]}</Text>
                </View>
              );
            }
            return (<View key={key}><Text style={styles.label}>{name}{system[kind]?.unit ? ` (${system[kind].unit})` : ''}</Text><Text style={styles.hint}>{meaning}</Text><Text style={styles.example}>{example}</Text><TextInput style={styles.input} keyboardType="decimal-pad" placeholder={placeholderFor(type, key, units)} placeholderTextColor="#9CA3AF" value={form[key]} onChangeText={(text) => setForm((f) => ({ ...f, [key]: text }))} /></View>);
          })}
          {section.startsWith('1.') && (type === 'Beam' || type === 'Column') && <RingCheck type={type} form={form} units={units} />}
        </View>
      ))}
      <Pressable style={styles.clearButton} onPress={clearAllFields}><Text style={styles.clearButtonText}>Clear All Fields</Text></Pressable>
      <Pressable style={styles.button} onPress={add}><Text style={styles.buttonText}>Calculate & View Total</Text></Pressable>
      {items.length > 0 && (<Pressable style={styles.secondaryButton} onPress={() => setActiveScreen('summary')}><Text style={styles.secondaryButtonText}>View Total Order ({items.length} {items.length === 1 ? 'member' : 'members'} · {totalBars} rods)</Text></Pressable>)}
    </ScrollView>
  );
}
export default function App() {
  const [themeKey, setTheme] = useState('sunset');
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((key) => { if (THEMES[key]) setTheme(key); }).catch(() => {});
  }, []);
  const setThemeKey = (key) => {
    setTheme(key);
    AsyncStorage.setItem(THEME_KEY, key).catch(() => {});
  };
  const theme = THEMES[themeKey];
  const styles = makeStyles(theme);
  return (
    <ThemeContext.Provider value={{ styles, theme, themeKey, setThemeKey }}>
      <SafeAreaProvider>
        <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
        <SafeAreaView style={styles.screen}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding"><Calculator /></KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}
const makeStyles = (t) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg }, content: { padding: 16, paddingBottom: 60 },
  heading: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: t.text, marginBottom: 4 }, subtitle: { color: t.muted, fontSize: 13, marginBottom: 14 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 }, tab: { flex: 1, padding: 10, borderRadius: 8, backgroundColor: t.tint, alignItems: 'center' }, tabOn: { backgroundColor: t.primary }, tabText: { color: t.text, fontWeight: '600' }, white: { color: '#fff' },
  section: { backgroundColor: t.surface, borderRadius: 10, padding: 12, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: t.primary }, sectionTitle: { fontSize: 16, fontWeight: '700', color: t.ink, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 }, half: { flex: 1 }, label: { color: t.text, fontWeight: '700', marginBottom: 2, marginTop: 4 }, example: { color: t.ink, fontSize: 12, fontStyle: 'italic', marginBottom: 6 }, hint: { color: t.muted, fontSize: 13, marginBottom: 2 },
  projectBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, backgroundColor: t.surface, borderWidth: 1, borderColor: t.tintBorder, borderRadius: 10, padding: 12, marginBottom: 10 },
  projectName: { flex: 1, color: t.text, fontWeight: '700', fontSize: 15 },
  projectLink: { color: t.ink, fontWeight: '700' },
  projectCard: { flexDirection: 'column', alignItems: 'stretch', gap: 8, backgroundColor: t.surface },
  projectActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 22 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 },
  settingsButton: { backgroundColor: t.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  helpButton: { backgroundColor: t.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' }, summaryTopBtn: { backgroundColor: t.secondary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' }, summaryTopBtnText: { color: '#fff', fontWeight: '700' },
  input: { backgroundColor: t.surface, borderWidth: 1, borderColor: t.tintBorder, borderRadius: 8, padding: 10, marginBottom: 10, color: t.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintBorder },
  chipOn: { backgroundColor: t.primary, borderColor: t.primary },
  chipText: { color: t.ink, fontWeight: '700' },
  selectedBarText: { color: t.ink2, fontWeight: '700', fontSize: 13, marginBottom: 10 },
  button: { backgroundColor: t.primary, padding: 14, borderRadius: 10, alignItems: 'center', marginVertical: 8 }, buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryButton: { backgroundColor: t.tint, padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 2, borderWidth: 1, borderColor: t.primary }, secondaryButtonText: { color: t.ink, fontWeight: '700', fontSize: 15 },
  card: { backgroundColor: t.surface, borderRadius: 10, padding: 12, marginTop: 8 }, between: { flexDirection: 'row', justifyContent: 'space-between' }, cardTitle: { fontSize: 16, fontWeight: '700', color: t.text, marginBottom: 6 }, remove: { color: '#c62828', fontWeight: '600' }, line: { color: t.text, marginBottom: 4 }, note: { color: t.muted, fontSize: 12, marginTop: 16 },
  visualCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#CBD5E1' },
  visualHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }, visualTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' }, visualBadge: { backgroundColor: t.dark ? '#EFF6FF' : t.tint, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }, visualBadgeText: { color: t.primary, fontSize: 11, fontWeight: '700' },
  visualStage: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' }, dimTop: { fontSize: 11, fontWeight: '700', color: '#334155', marginBottom: 8 }, planRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  concreteBox: { backgroundColor: '#F1F5F9', borderWidth: 2, borderColor: '#475569', borderRadius: 6, padding: 7, position: 'relative' },
  secondLayerOffset: { position: 'absolute', top: 10, left: 10, right: 4, bottom: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: '#64748B', borderRadius: 3 },
  meshGrid: { width: '100%', height: '100%', position: 'relative' },
  absHorizBar: { position: 'absolute', left: 0, right: 0, height: 2.5, marginTop: -1.25, backgroundColor: '#1E3A8A', borderRadius: 2 },
  absLaceBar: { position: 'absolute', left: 0, right: 0, height: 2, marginTop: -1, backgroundColor: '#D97706', borderRadius: 2 },
  upturnTickLeft: { position: 'absolute', left: 0, top: -4, width: 3, height: 6, backgroundColor: '#DC2626' }, upturnTickRight: { position: 'absolute', right: 0, top: -4, width: 3, height: 6, backgroundColor: '#DC2626' },
  absVertBar: { position: 'absolute', top: 0, bottom: 0, width: 2.5, marginLeft: -1.25, backgroundColor: '#0F766E', borderRadius: 2 },
  absNodeDot: { position: 'absolute', width: 4.5, height: 4.5, borderRadius: 2.25, marginLeft: -2.25, marginTop: -2.25, backgroundColor: '#DC2626' },
  sideDimBox: { alignItems: 'flex-start', maxWidth: 96 }, dimSide: { fontSize: 11, color: '#64748B' }, dimSideBold: { fontSize: 12, fontWeight: '700', color: '#0F172A' }, dimSideSub: { fontSize: 11, color: '#1E3A8A', fontWeight: '600', marginTop: 2 }, dimSideLace: { fontSize: 10, color: '#B45309', fontWeight: '700', marginTop: 4 },
  splitStage: { flexDirection: 'row', gap: 10, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2E8F0' }, subDiagram: { flex: 1, alignItems: 'center' }, subDiagramLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 6 }, captionText: { fontSize: 11, color: '#334155', fontWeight: '600', marginTop: 6 },
  beamSectionBox: { width: 78, height: 112, backgroundColor: '#E2E8F0', borderWidth: 2, borderColor: '#64748B', borderRadius: 4, padding: 7 }, colSectionBox: { width: 96, height: 96, backgroundColor: '#E2E8F0', borderWidth: 2, borderColor: '#64748B', borderRadius: 4, padding: 8 },
  stirrupLoop: { flex: 1, borderWidth: 2.5, borderColor: '#0F766E', borderRadius: 5, padding: 4, justifyContent: 'space-between', position: 'relative' }, stirrupHook: { position: 'absolute', top: 1, left: 1, width: 7, height: 7, borderBottomWidth: 2, borderRightWidth: 2, borderColor: '#0F766E' },
  rebarDotRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, sideLaceColumn: { gap: 4 }, sideColDots: { gap: 6 }, rebarDot: { width: 8.5, height: 8.5, borderRadius: 4.5 },
  beamElevBox: { width: '100%', height: 92, backgroundColor: '#E2E8F0', borderWidth: 2, borderColor: '#64748B', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 10, justifyContent: 'space-between', marginTop: 10, position: 'relative' },
  beamTopLine: { height: 3, backgroundColor: '#1E3A8A', position: 'relative' }, beamBotLine: { height: 3.5, backgroundColor: '#DC2626', position: 'relative' },
  elevLaceCol: { position: 'absolute', left: 8, right: 8, top: 18, bottom: 18, justifyContent: 'space-evenly' }, elevLaceLine: { height: 2, backgroundColor: '#D97706' },
  anchorDownLeft: { position: 'absolute', left: 0, top: 0, width: 3, height: 12, backgroundColor: '#1E3A8A' }, anchorDownRight: { position: 'absolute', right: 0, top: 0, width: 3, height: 12, backgroundColor: '#1E3A8A' }, anchorUpLeft: { position: 'absolute', left: 0, bottom: 0, width: 3, height: 12, backgroundColor: '#DC2626' }, anchorUpRight: { position: 'absolute', right: 0, bottom: 0, width: 3, height: 12, backgroundColor: '#DC2626' },
  absRibArea: { flex: 1, position: 'relative', marginHorizontal: 4 }, absStirrupRib: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: '#0F766E' },
  colElevBox: { width: 72, height: 104, backgroundColor: '#E2E8F0', borderWidth: 2, borderColor: '#64748B', borderRadius: 4, marginTop: 6, position: 'relative', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 8 },
  lapTopBarLeft: { position: 'absolute', top: -10, left: 10, width: 3, height: 22, backgroundColor: '#F59E0B' }, lapTopBarRight: { position: 'absolute', top: -10, right: 10, width: 3, height: 22, backgroundColor: '#F59E0B' },
  colMainLeft: { position: 'absolute', top: 4, bottom: 4, left: 8, width: 3.5, backgroundColor: '#DC2626' }, colMainRight: { position: 'absolute', top: 4, bottom: 4, right: 8, width: 3.5, backgroundColor: '#DC2626' },
  absRingArea: { flex: 1, position: 'relative', marginVertical: 4 }, absTieRing: { position: 'absolute', left: 0, right: 0, height: 2, marginTop: -1, backgroundColor: '#0F766E' },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' }, legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 }, legendSwatch: { width: 12, height: 3.5, borderRadius: 2 }, legendDot: { width: 8, height: 8, borderRadius: 4 }, legendText: { fontSize: 11, color: '#475569', fontWeight: '600' },
  backPill: { backgroundColor: t.tint, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 }, backPillText: { color: t.ink, fontWeight: '700', fontSize: 14 }, screenBadge: { backgroundColor: t.tint, color: t.ink, fontWeight: '700', fontSize: 13, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  emptyCard: { backgroundColor: t.surface, borderRadius: 12, padding: 20, marginTop: 8, alignItems: 'center' }, heroCard: { backgroundColor: t.primary, borderRadius: 14, padding: 16, marginBottom: 16 }, heroRow: { flexDirection: 'row', alignItems: 'center' }, heroStat: { flex: 1, alignItems: 'center' }, heroDivider: { width: 1, height: 48, backgroundColor: 'rgba(255,255,255,0.25)' }, heroLabel: { color: t.onPrimary, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }, heroValue: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 2 }, heroSub: { color: t.onPrimary, fontSize: 12, marginTop: 1 },
  heroWeightRow: { flexDirection: 'row', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)' }, weightChip: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 8, padding: 8, alignItems: 'center' }, weightChipLabel: { color: t.onPrimary, fontSize: 11 }, weightChipValue: { color: '#fff', fontWeight: '700', fontSize: 14, marginTop: 2 },
  groupHeader: { fontSize: 16, fontWeight: '700', color: t.text, marginTop: 4, marginBottom: 8 }, summaryCard: { backgroundColor: t.surface, borderRadius: 12, padding: 14, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: t.secondary },
  barBadge: { backgroundColor: t.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }, barBadgeText: { color: '#fff', fontWeight: '800', fontSize: 16 }, buyCountText: { fontSize: 20, fontWeight: '800', color: t.ink2 }, stockSubText: { fontSize: 12, color: t.muted },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: t.bg, padding: 8, borderRadius: 8, marginBottom: 10 }, metaText: { color: t.muted, fontSize: 13, fontWeight: '600' },
  priceRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-end' }, priceLabel: { fontSize: 12, color: t.muted, fontWeight: '600', marginBottom: 4 }, lineTotalBox: { minWidth: 110, alignItems: 'flex-end', paddingBottom: 8 }, lineTotalValue: { fontSize: 16, fontWeight: '800', color: t.text },
  laymanCard: { backgroundColor: t.secondary, borderRadius: 14, padding: 16, marginBottom: 14 },
  laymanTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 4 },
  laymanSub: { color: t.soft, fontSize: 13, marginBottom: 10 },
  laymanLine: { color: '#fff', fontSize: 14, marginBottom: 6 },
  shopBox: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10, padding: 10, marginTop: 8 },
  shopLabel: { color: t.soft, fontSize: 12, fontWeight: '700' },
  shopText: { color: '#fff', fontSize: 15, fontWeight: '700', marginTop: 2 },
  engineerToggle: { backgroundColor: t.tint, padding: 14, borderRadius: 10, alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: t.primary },
  engineerToggleText: { color: t.ink, fontWeight: '700', fontSize: 15 },
  warning: { backgroundColor: '#FEF3C7', color: '#92400E', padding: 10, borderRadius: 8, marginBottom: 10, fontWeight: '600' },
  cutHelp: { color: t.muted, fontSize: 13, marginBottom: 10 },
  pattern: { borderTopWidth: 1, borderTopColor: t.tintBorder, paddingTop: 8, marginTop: 8 },
  strip: { flexDirection: 'row', height: 14, backgroundColor: '#CBD5E1', borderRadius: 4, overflow: 'hidden', marginVertical: 6 },
  stripPiece: { backgroundColor: t.dark ? '#60A5FA' : '#1E3A8A', borderRightWidth: 2, borderRightColor: '#fff' },
  picOuter: { backgroundColor: '#CBD5E1', borderWidth: 2, borderColor: '#475569', borderRadius: 6, padding: 10, marginVertical: 8 },
  picOuterText: { color: '#0F172A', fontWeight: '800', fontSize: 13, textAlign: 'center', marginBottom: 8 },
  picRing: { backgroundColor: '#F8FAFC', borderWidth: 3, borderColor: '#0F766E', borderRadius: 8, padding: 8, marginHorizontal: 18 },
  picRingText: { color: '#0F766E', fontWeight: '800', fontSize: 13, textAlign: 'center', marginVertical: 16 },
  picDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#DC2626' },
  picCover: { color: '#334155', fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 8 },
  ringBox: { backgroundColor: t.soft, borderWidth: 1, borderColor: t.secondary, borderRadius: 8, padding: 10, marginTop: 2 },
  ringLine: { color: '#134E4A', fontSize: 14, fontWeight: '600', marginBottom: 2 },
  ringCut: { color: t.secondary, fontSize: 16, fontWeight: '800', marginTop: 4 },
  ringSmall: { color: '#556', fontSize: 12, marginTop: 2 },
  autoStirrupBox: { backgroundColor: t.tint, borderWidth: 1, borderColor: t.tintBorder, borderRadius: 8, padding: 10, marginBottom: 10 },
  autoStirrupTitle: { color: t.ink, fontWeight: '700', fontSize: 13, marginBottom: 6 },
  autoStirrupRow: { flexDirection: 'row', gap: 8 },
  autoDimPill: { flex: 1, backgroundColor: t.surface, borderRadius: 6, padding: 8, borderWidth: 1, borderColor: t.tint },
  autoDimLabel: { color: t.muted, fontSize: 11, fontWeight: '600' },
  autoDimVal: { color: t.text, fontSize: 14, fontWeight: '800', marginTop: 2 },
  clearTopBtn: { backgroundColor: '#c62828', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' },
  clearTopBtnText: { color: '#fff', fontWeight: '700' },
  clearButton: { backgroundColor: t.surface, padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 8, borderWidth: 1, borderColor: '#c62828' },
  clearButtonText: { color: '#c62828', fontWeight: '700', fontSize: 15 },
  banner: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 10 },
  themeOption: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginTop: 8, borderRadius: 10, borderWidth: 2, borderColor: t.tintBorder },
  themeOptionOn: { borderColor: t.ink, backgroundColor: t.tint },
  themeDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#9CA3AF' },
  themeName: { flex: 1, color: t.text, fontWeight: '700', fontSize: 16 },
  themeTick: { color: t.ink, fontWeight: '800', fontSize: 20 },
});
