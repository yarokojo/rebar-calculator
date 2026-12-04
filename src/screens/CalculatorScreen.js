import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SYSTEMS, FIELDS, GUIDE, barKey, defaults, infoFor, ringInfo, sectionOf } from '../rebarEngine';
import { styles } from '../styles';

function GuideModal({ visible, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.heading}>How to use</Text>
            {GUIDE.map(([title, body]) => (
              <View key={title} style={styles.section}>
                <Text style={styles.sectionTitle}>{title}</Text>
                <Text style={styles.line}>{body}</Text>
              </View>
            ))}
            <Pressable style={styles.button} onPress={onClose}>
              <Text style={styles.buttonText}>Back to calculator</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function BeamStirrupDimensionsBox({ form, units }) {
  const info = ringInfo(form, units);
  const unit = SYSTEMS[units].small.unit;
  return (
    <View style={styles.autoStirrupBox}>
      <Text style={styles.autoStirrupTitle}>Auto Stirrup Dimensions (w × h)</Text>
      {!info ? (
        <Text style={styles.hint}>Set beam width, depth, and cover to auto-calculate stirrup w and h ({unit}).</Text>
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
  const coverText = String(form?.cover ?? '').replace(',', '.').trim();
  const coverNum = coverText === '' ? NaN : Number(coverText);
  if (!(coverNum > 0)) return null;
  const info = ringInfo(form, units);
  const loop = type === 'Beam' ? 'stirrup' : 'tie';
  if (!info) return null;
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

export default function CalculatorScreen({
  projectName,
  projectsCount,
  units,
  type,
  form,
  setForm,
  setType,
  stockInput,
  setStockInput,
  lapInput,
  setLapInput,
  warning,
  itemsCount,
  totalBars,
  onChangeUnits,
  onClearAllFields,
  onAddMember,
  onOpenSummary,
  onOpenProjects,
}) {
  const [showGuide, setShowGuide] = useState(false);
  const system = SYSTEMS[units];

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ marginBottom: 12 }}>
        <Text style={styles.heading}>Rebar Estimator</Text>
        <Text style={styles.projectSub}>Project: {projectName}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pressable style={styles.projTopBtn} onPress={onOpenProjects}>
            <Text style={styles.projTopBtnText}>Projects ({projectsCount})</Text>
          </Pressable>
          {itemsCount > 0 && (
            <Pressable style={styles.summaryTopBtn} onPress={onOpenSummary}>
              <Text style={styles.summaryTopBtnText}>Total ({totalBars})</Text>
            </Pressable>
          )}
          <Pressable style={styles.helpButton} onPress={() => setShowGuide(true)}>
            <Text style={styles.white}>How to use</Text>
          </Pressable>
          <Pressable style={styles.clearTopBtn} onPress={onClearAllFields}>
            <Text style={styles.clearTopBtnText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      <GuideModal visible={showGuide} onClose={() => setShowGuide(false)} />

      <View style={styles.tabs}>
        {Object.keys(SYSTEMS).map((key) => (
          <Pressable key={key} style={[styles.tab, units === key && styles.tabOn]} onPress={() => onChangeUnits(key)}>
            <Text style={[styles.tabText, units === key && styles.white]}>
              {SYSTEMS[key].title} ({SYSTEMS[key].length.unit}, {SYSTEMS[key].small.unit})
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Stock bar & lap settings</Text>
        <Text style={styles.hint}>Same iron in both units: 12m = 39.37 ft</Text>
        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>Stock bar length ({system.length.unit})</Text>
            <Text style={styles.hint}>{units === 'imperial' ? 'e.g. 39.37 ft (12 m)' : 'e.g. 12 m'}</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={stockInput[units]}
              onChangeText={(text) => setStockInput((prev) => ({ ...prev, [units]: text }))}
            />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Lap length ({system.length.unit})</Text>
            <Text style={styles.hint}>{units === 'imperial' ? 'e.g. 3.28 ft (1 m)' : 'e.g. 1 m'}</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={lapInput[units]}
              onChangeText={(text) => setLapInput((prev) => ({ ...prev, [units]: text }))}
            />
          </View>
        </View>
      </View>

      {!!warning && <Text style={styles.warning}>{warning}</Text>}

      <View style={styles.tabs}>
        {Object.keys(FIELDS).map((name) => (
          <Pressable
            key={name}
            style={[styles.tab, type === name && styles.tabOn]}
            onPress={() => {
              if (name === type) return;
              setType(name);
              setForm(defaults(name, units));
            }}
          >
            <Text style={[styles.tabText, type === name && styles.white]}>{name}</Text>
          </Pressable>
        ))}
      </View>

      {[...new Set(FIELDS[type].map(([key]) => sectionOf(type, key)))].map((section) => (
        <View key={section} style={styles.section}>
          <Text style={styles.sectionTitle}>{section}</Text>
          {section.startsWith('1.') && (type === 'Beam' || type === 'Column') && (
            <View>
              <Text style={styles.label}>For width and depth, what are you typing?</Text>
              <View style={styles.chipRow}>
                {[
                  ['member', `I know the ${type.toUpperCase()} size (outside)`],
                  ['ring', `I know the ${type === 'Beam' ? 'STIRRUP' : 'TIE'} size (iron)`],
                ].map(([mode, text]) => {
                  const selected = (form.sizeIs || 'member') === mode;
                  return (
                    <Pressable key={mode} style={[styles.chip, selected && styles.chipOn]} onPress={() => setForm((f) => ({ ...f, sizeIs: mode }))}>
                      <Text style={[styles.chipText, selected && styles.white]}>{text}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
          {type === 'Beam' && section.startsWith('4.') && <BeamStirrupDimensionsBox form={form} units={units} />}
          {FIELDS[type]
            .filter(([key]) => sectionOf(type, key) === section)
            .map(([key, , kind]) => {
              let [name, meaning, example] = infoFor(type, key, units);
              if (form.sizeIs === 'ring' && (type === 'Beam' || type === 'Column') && (key === 'width' || key === 'depth')) {
                const loop = type === 'Beam' ? 'stirrup' : 'tie';
                const m = units === 'metric';
                name = `${key === 'width' ? 'Width' : type === 'Beam' ? 'Depth' : 'Other side'} of the ${loop}`;
                meaning = 'Measure the iron ring itself, not the concrete.';
                example = key === 'width' || type === 'Column' ? `Example: ${m ? 100 : 4}` : `Example: ${m ? 250 : 10}`;
              }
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
              return (
                <View key={key}>
                  <Text style={styles.label}>{name}{system[kind]?.unit ? ` (${system[kind].unit})` : ''}</Text>
                  <Text style={styles.hint}>{meaning}</Text>
                  <Text style={styles.example}>{example}</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={form[key]}
                    onChangeText={(text) => setForm((f) => ({ ...f, [key]: text }))}
                  />
                </View>
              );
            })}
        </View>
      ))}

      {(type === 'Beam' || type === 'Column') && <RingCheck type={type} form={form} units={units} />}

      <Pressable style={styles.clearButton} onPress={onClearAllFields}>
        <Text style={styles.clearButtonText}>Clear All Fields</Text>
      </Pressable>
      <Pressable style={styles.button} onPress={onAddMember}>
        <Text style={styles.buttonText}>Calculate & View Total</Text>
      </Pressable>
      {itemsCount > 0 && (
        <Pressable style={styles.secondaryButton} onPress={onOpenSummary}>
          <Text style={styles.secondaryButtonText}>
            View Total Order ({itemsCount} {itemsCount === 1 ? 'member' : 'members'} · {totalBars} rods)
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
