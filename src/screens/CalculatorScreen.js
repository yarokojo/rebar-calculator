import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { MemberForm } from '../components/MemberForm';
import { StockSettings } from '../components/StockSettings';
import { usePro } from '../hooks/usePro';
import { RebarProModal } from '../pro/RebarProModal';
import { useProjects } from '../hooks/useProjects';
import { applyLaps, calculate, readStockAndLap, summarise } from '../logic/calculate';
import { convertForm, convertSetting } from '../logic/convert';
import { FIELDS, PRO_MEMBERS, defaults, readValues } from '../logic/fields';
import { membersText, showLength, showWeight } from '../logic/format';
import { SYSTEMS } from '../logic/systems';
import { useTheme } from '../theme/themes';
import { Projects } from './ProjectsScreen';
import { Settings } from './SettingsScreen';
import { TotalSummaryScreen } from './TotalSummaryScreen';
import { AppLogo } from '../components/AppLogo';

export const SAVE_KEY = 'rebar_estimate';

export function Calculator() {
  const { styles, theme } = useTheme();
  const { isPro, setProStatus, reloadOfflinePro } = usePro();
  const [showProModal, setShowProModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [units, setUnits] = useState('imperial');
  const [type, setType] = useState('Slab');
  const [form, setForm] = useState(defaults('Slab', 'imperial'));
  const [stockInput, setStockInput] = useState({ metric: '', imperial: '' });
  const [lapInput, setLapInput] = useState({ metric: '', imperial: '' });
  const [showProjects, setShowProjects] = useState(false);
  const {
    projects, project, items, price, setItems, setPrice, setCosts,
    openProject, createProject, renameProject, deleteProject, restoreProjects,
  } = useProjects();
  const [loaded, setLoaded] = useState(false);
  const [activeScreen, setActiveScreen] = useState('calculator');

  useEffect(() => {
    AsyncStorage.getItem(SAVE_KEY).then((json) => {
      const saved = JSON.parse(json || '{}');
      restoreProjects(saved);
      if (saved.stockInput) setStockInput((prev) => ({ ...prev, ...saved.stockInput }));
      if (saved.lapInput) setLapInput((prev) => ({ ...prev, ...saved.lapInput }));
      const u = SYSTEMS[saved.units] ? saved.units : 'imperial';
      const t = FIELDS[saved.type] ? saved.type : 'Slab';
      setUnits(u); setType(t);
      setForm({ ...defaults(t, u), ...(saved.form || {}) });
    }).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ projects, activeId: project.id, units, stockInput, lapInput, type, form })).catch(() => {});
    }
  }, [projects, project.id, units, stockInput, lapInput, type, form, loaded]);

  const add = () => {
    try {
      readStockAndLap(units, stockInput[units], lapInput[units]);
      const values = readValues(type, form, units);
      const groups = calculate(type, values);
      setItems((list) => [...list, { id: String(Date.now()), type, count: values.count, units, raw: { ...form }, groups }]);
      setActiveScreen('summary');
    } catch (error) { Alert.alert('Check your input', error.message); }
  };

  const handleCreateProject = (name) => {
    if (!isPro && projects.length >= 1) {
      Alert.alert('Pro Feature', 'Free plan supports 1 project. Unlock Pro in Settings for unlimited projects.');
      return;
    }
    createProject(name);
  };

  const selectMember = (name) => {
    if (name === type) return;
    if (!isPro && PRO_MEMBERS.includes(name)) {
      setShowProModal(true);
      return;
    }
    setType(name);
    setForm(defaults(name, units));
  };

  const emptyBoxes = () => {
    setForm(defaults(type, units));
    setStockInput((prev) => ({ ...prev, [units]: '' }));
    setLapInput((prev) => ({ ...prev, [units]: '' }));
  };

  const clearFieldsOnly = () => {
    emptyBoxes();
  };

  const clearProject = () =>
    Alert.alert('Clear project?', `Remove all members, prices, and costs in "${project.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear project', style: 'destructive', onPress: () => { setItems([]); setPrice({}); setCosts({}); setActiveScreen('calculator'); } },
    ]);
  const removeItem = (id) => setItems((l) => l.filter((i) => i.id !== id));
  const clearAll = () => Alert.alert('Clear all items?', 'Remove every calculated member?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear all', style: 'destructive', onPress: () => { setItems([]); setActiveScreen('calculator'); } }]);

  let warning = '';
  const safeStockAndLap = (u) => {
    try {
      return readStockAndLap(u, stockInput[u], lapInput[u]);
    } catch (error) {
      const sys = SYSTEMS[u];
      if (u === units || items.some((i) => i.units === u)) warning = error.message;
      return readStockAndLap(u, sys.defaultStock, sys.defaultLap);
    }
  };
  const metricSettings = safeStockAndLap('metric');
  const imperialSettings = safeStockAndLap('imperial');
  const laps = { metric: metricSettings.lapSI, imperial: imperialSettings.lapSI };
  const lappedItems = applyLaps(items, laps);
  const summary = summarise(lappedItems, { metric: metricSettings.stockSI, imperial: imperialSettings.stockSI }, laps);

  useEffect(() => {
    if (activeScreen !== 'summary') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setActiveScreen('calculator'); return true; });
    return () => sub.remove();
  }, [activeScreen]);

  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const changeUnits = (next) => {
    if (next === units) return;
    setStockInput((prev) => ({ ...prev, [next]: convertSetting(stockInput[units], units, next, 12) }));
    setLapInput((prev) => ({ ...prev, [next]: convertSetting(lapInput[units], units, next, 1) }));
    setForm((prev) => convertForm(prev, type, units, next));
    setUnits(next);
  };

  if (activeScreen === 'summary') {
    return (
      <TotalSummaryScreen
        costs={project.costs || {}} setCosts={setCosts} units={units} projectName={project.name}
        warning={warning} items={lappedItems} summary={summary} price={price} setPrice={setPrice}
        onRemoveItem={removeItem} onClearAll={clearAll} onClearProject={clearProject} onBackToCalculator={() => setActiveScreen('calculator')}
        showLength={showLength} showWeight={(kg, u = units) => showWeight(kg, u)}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ marginBottom: 12 }}>
        <View style={styles.titleRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}><AppLogo /><Text style={[styles.heading, { color: theme.ink, flexShrink: 1 }]}>Rebar Estimator</Text></View>
          <Pressable style={styles.settingsButton} hitSlop={8} onPress={() => setShowSettings(true)}>
            <Text style={styles.white}>⚙ Settings</Text>
          </Pressable>
        </View>
        <View style={styles.banner}>{theme.accents.map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {items.length > 0 && (
            <Pressable style={styles.summaryTopBtn} onPress={() => setActiveScreen('summary')}>
              <Text style={styles.summaryTopBtnText}>Total ({totalBars})</Text>
            </Pressable>
          )}
          <Pressable style={styles.clearTopBtn} onPress={clearFieldsOnly}>
            <Text style={styles.clearTopBtnText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      <Settings
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        isPro={isPro}
        setProStatus={setProStatus}
        onApplySavedPrices={(rates) => setPrice((p) => ({ ...p, ...rates }))}
      />

      <Pressable style={styles.projectBar} onPress={() => setShowProjects(true)}>
        <Text style={styles.projectName} numberOfLines={1}>📁 {project.name}</Text>
        <Text style={styles.projectLink}>Change ▾</Text>
      </Pressable>

      <Projects
        visible={showProjects} projects={projects} activeId={project.id}
        onOpen={openProject} onCreate={handleCreateProject} onRename={renameProject}
        onDelete={deleteProject} onClose={() => setShowProjects(false)}
      />

      <View style={styles.tabs}>
        {Object.keys(SYSTEMS).map((key) => (
          <Pressable key={key} style={[styles.tab, units === key && styles.tabOn]} onPress={() => changeUnits(key)}>
            <Text style={[styles.tabText, units === key && styles.white]}>{SYSTEMS[key].title} ({SYSTEMS[key].length.unit}, {SYSTEMS[key].small.unit})</Text>
          </Pressable>
        ))}
      </View>
      <StockSettings units={units} stockInput={stockInput} lapInput={lapInput} setStockInput={setStockInput} setLapInput={setLapInput} />
      {warning ? <Text style={styles.warning}>{warning}</Text> : null}

      <View style={[styles.tabs, { flexWrap: 'wrap' }]}>
        {Object.keys(FIELDS).map((name) => {
          const locked = !isPro && PRO_MEMBERS.includes(name);
          const active = type === name;
          return (
            <Pressable
              key={name}
              style={[
                styles.tab, 
                { flexBasis: '30%', flexGrow: 1 }, 
                active && styles.tabOn,
                locked && styles.tabLocked
              ]}
              onPress={() => selectMember(name)}
            >
              <Text style={[styles.tabText, active && styles.white, locked && styles.lockedText]}>
                {name}{locked ? ' 🔒' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <MemberForm type={type} units={units} form={form} setForm={setForm} />
      <Pressable style={styles.clearButton} onPress={clearFieldsOnly}><Text style={styles.clearButtonText}>Clear All Fields</Text></Pressable>
      <Pressable style={styles.button} onPress={add}><Text style={styles.buttonText}>Calculate & View Total</Text></Pressable>
      {items.length > 0 ? (
        <Pressable style={styles.secondaryButton} onPress={() => setActiveScreen('summary')}>
          <Text style={styles.secondaryButtonText}>View Total Order ({items.length} {items.length === 1 ? 'element' : 'elements'} · {totalBars} rods)</Text>
        </Pressable>
      ) : null}
      <RebarProModal
        visible={showProModal}
        onClose={() => setShowProModal(false)}
        onUnlocked={reloadOfflinePro}
      />
    </ScrollView>
  );
}
