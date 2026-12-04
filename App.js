import React, { useEffect, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Share } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SYSTEMS,
  FIELDS,
  defaults,
  readValues,
  calculate,
  readStockAndLap,
  applyLaps,
  summarise,
  buildCutRows,
  buildQuotationHtml,
  parseMoney,
} from './src/rebarEngine';
import CalculatorScreen from './src/screens/CalculatorScreen';
import TotalSummaryScreen from './src/screens/TotalSummaryScreen';
import ProjectsModal from './src/modals/ProjectsModal';
import PdfQuoteModal from './src/modals/PdfQuoteModal';
import { styles } from './src/styles';

let PrintModule = null;
let SharingModule = null;
try {
  // eslint-disable-next-line global-require
  PrintModule = require('expo-print');
} catch (_) {
  PrintModule = null;
}
try {
  // eslint-disable-next-line global-require
  SharingModule = require('expo-sharing');
} catch (_) {
  SharingModule = null;
}

const SAVE_KEY = 'rebar_estimate';
const PROJECTS_KEY = 'rebar_projects_v1';
const SAVED_PRICES_KEY = 'rebar_saved_prices_v1';

function makeProject(name, client = '', seed = {}, defaultPrices = {}) {
  const u = SYSTEMS[seed.units] ? seed.units : 'imperial';
  const t = FIELDS[seed.type] ? seed.type : 'Slab';
  return {
    id: seed.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    client,
    units: u,
    type: t,
    form: { ...defaults(t, u), ...(seed.form || {}) },
    stockInput: { metric: SYSTEMS.metric.defaultStock, imperial: SYSTEMS.imperial.defaultStock, ...(seed.stockInput || {}) },
    lapInput: { metric: SYSTEMS.metric.defaultLap, imperial: SYSTEMS.imperial.defaultLap, ...(seed.lapInput || {}) },
    items: seed.items || [],
    price: { ...defaultPrices, ...(seed.price || {}) },
    extras: { wire: '', labour: '', transport: '', ...(seed.extras || {}) },
    scrapPercent: seed.scrapPercent ?? '0',
  };
}

function RebarApp() {
  const [units, setUnits] = useState('imperial');
  const [type, setType] = useState('Slab');
  const [form, setForm] = useState(defaults('Slab', 'imperial'));
  const [stockInput, setStockInput] = useState({ metric: SYSTEMS.metric.defaultStock, imperial: SYSTEMS.imperial.defaultStock });
  const [lapInput, setLapInput] = useState({ metric: SYSTEMS.metric.defaultLap, imperial: SYSTEMS.imperial.defaultLap });
  const [items, setItems] = useState([]);
  const [price, setPrice] = useState({});
  const [savedPrices, setSavedPrices] = useState({});
  const [extras, setExtras] = useState({ wire: '', labour: '', transport: '' });
  const [scrapPercent, setScrapPercent] = useState('0');
  useEffect(() => {
    AsyncStorage.getItem('rebar_scrap_percent')
      .then((v) => { if (v !== null) setScrapPercent(v); })
      .catch(() => {});
  }, []);
  useEffect(() => {
    AsyncStorage.setItem('rebar_scrap_percent', String(scrapPercent ?? '0')).catch(() => {});
  }, [scrapPercent]);
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [isPremium, setIsPremium] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [clientName, setClientName] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [activeScreen, setActiveScreen] = useState('calculator');

  const applyProjectToState = (p, fallbackPrices = {}) => {
    const u = SYSTEMS[p.units] ? p.units : 'imperial';
    const t = FIELDS[p.type] ? p.type : 'Slab';
    setActiveProjectId(p.id);
    setUnits(u);
    setType(t);
    setForm({ ...defaults(t, u), ...(p.form || {}) });
    setStockInput({ metric: SYSTEMS.metric.defaultStock, imperial: SYSTEMS.imperial.defaultStock, ...(p.stockInput || {}) });
    setLapInput({ metric: SYSTEMS.metric.defaultLap, imperial: SYSTEMS.imperial.defaultLap, ...(p.lapInput || {}) });
    setItems(p.items || []);
    setPrice({ ...fallbackPrices, ...(p.price || {}) });
    setExtras({ wire: '', labour: '', transport: '', ...(p.extras || {}) });
    setScrapPercent(String(p.scrapPercent ?? '0'));
    setClientName(p.client || '');
  };

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(SAVE_KEY),
      AsyncStorage.getItem(PROJECTS_KEY),
      AsyncStorage.getItem(SAVED_PRICES_KEY),
    ])
      .then(([legacyJson, projJson, pricesJson]) => {
        const saved = JSON.parse(legacyJson || '{}');
        const projStore = JSON.parse(projJson || '{}');
        const parsedSavedPrices = JSON.parse(pricesJson || '{}');
        setSavedPrices(parsedSavedPrices);

        const prem = Boolean(projStore.isPremium);
        setIsPremium(prem);
        setBusinessName(projStore.businessName || '');
        setQuoteNote(projStore.quoteNote || '');

        let list = Array.isArray(projStore.projects) ? projStore.projects : [];
        if (list.length === 0) {
          list = [
            makeProject(
              'Main Site Project',
              '',
              {
                id: 'default_project',
                units: saved.units,
                type: saved.type,
                form: saved.form,
                stockInput: saved.stockInput,
                lapInput: saved.lapInput,
                items: saved.items,
                price: saved.price,
              },
              prem ? parsedSavedPrices : {}
            ),
          ];
        }
        const currentId = list.some((p) => p.id === projStore.activeProjectId) ? projStore.activeProjectId : list[0].id;
        const active = list.find((p) => p.id === currentId) || list[0];
        setProjects(list);
        applyProjectToState(active, prem ? parsedSavedPrices : {});
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded || !activeProjectId) return;
    const updatedSnapshot = {
      id: activeProjectId,
      client: clientName,
      units,
      type,
      form,
      stockInput,
      lapInput,
      items,
      price,
      extras,
      scrapPercent,
    };
    setProjects((prev) => {
      const nextList = prev.map((p) => (p.id === activeProjectId ? { ...p, ...updatedSnapshot } : p));
      AsyncStorage.setItem(
        PROJECTS_KEY,
        JSON.stringify({
          projects: nextList,
          activeProjectId,
          isPremium,
          businessName,
          quoteNote,
        })
      ).catch(() => {});
      return nextList;
    });
    AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ items, price, units, stockInput, lapInput, type, form })).catch(() => {});
    AsyncStorage.setItem(SAVED_PRICES_KEY, JSON.stringify(savedPrices)).catch(() => {});
  }, [items, price, savedPrices, extras, units, stockInput, lapInput, type, form, clientName, activeProjectId, isPremium, businessName, quoteNote, loaded]);

  const handleCreateProject = (name, client) => {
    const fresh = makeProject(name, client, { units, scrapPercent }, isPremium ? savedPrices : {});
    const nextList = [fresh, ...projects];
    setProjects(nextList);
    applyProjectToState(fresh, isPremium ? savedPrices : {});
  };

  const handleSelectProject = (id) => {
    const found = projects.find((p) => p.id === id);
    if (found) applyProjectToState(found, isPremium ? savedPrices : {});
  };

  const handleRenameProject = (id, name) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
  };

  const handleDeleteProject = (id) => {
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProjectId === id) {
      applyProjectToState(remaining[0], isPremium ? savedPrices : {});
    }
  };

  const activeProject = projects.find((p) => p.id === activeProjectId);
  const projectName = activeProject?.name || 'Main Site Project';

  const addMember = () => {
    try {
      readStockAndLap(units, stockInput[units], lapInput[units]);
      const values = readValues(type, form, units);
      const groups = calculate(type, values);
      setItems((list) => [...list, { id: String(Date.now()), type, count: values.count, units, raw: { ...form }, groups }]);
      setActiveScreen('summary');
    } catch (error) {
      Alert.alert('Check your input', error.message);
    }
  };

  const clearAllFields = () => {
    setForm(defaults(type, units));
    setStockInput((prev) => ({ ...prev, [units]: SYSTEMS[units].defaultStock }));
    setLapInput((prev) => ({ ...prev, [units]: SYSTEMS[units].defaultLap }));
  };

  const removeItem = (id) => setItems((l) => l.filter((i) => i.id !== id));
  const clearAll = () =>
    Alert.alert('Clear all items?', 'This will remove every calculated member.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: () => { setItems([]); setActiveScreen('calculator'); } },
    ]);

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
  const stockBySystem = { metric: metricSettings.stockSI, imperial: imperialSettings.stockSI };
  const lappedItems = applyLaps(items, laps);
  const summary = summarise(lappedItems, stockBySystem, laps, scrapPercent);
  const cutRows = buildCutRows(lappedItems, stockBySystem, laps);
  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);

  useEffect(() => {
    if (activeScreen !== 'summary') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setActiveScreen('calculator');
      return true;
    });
    return () => sub.remove();
  }, [activeScreen]);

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
    }
    const map = { '2': '6', '3': '10', '4': '12', '5': '16', '6': '20', '7': '20', '8': '25', '9': '25', '10': '32', '11': '32' };
    return map[String(n)] ?? val;
  };

  const convertForm = (curForm, fromUnits, toUnits) => {
    const fromSys = SYSTEMS[fromUnits];
    const toSys = SYSTEMS[toUnits];
    const out = curForm.sizeIs ? { sizeIs: curForm.sizeIs } : {};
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
    setStockInput((prev) => ({ ...prev, [next]: (stockSI / nextSys.length.toSI).toFixed(2) }));
    setLapInput((prev) => ({ ...prev, [next]: (lapSI / nextSys.length.toSI).toFixed(2) }));
    setForm((prev) => convertForm(prev, units, next));
    setUnits(next);
  };

  const showLength = (metres, itemUnits) => `${(metres / SYSTEMS[itemUnits].length.toSI).toFixed(2)} ${SYSTEMS[itemUnits].length.unit}`;
  const showWeight = (kg, u = units) => `${(kg * SYSTEMS[u].weight.perKg).toFixed(1)} ${SYSTEMS[u].weight.unit}`;
  const priceOf = (s) => price[s.bar.name] ?? (s.system === 'metric' ? price[s.bar.d] : undefined) ?? savedPrices[s.bar.name] ?? '';

  const handleGeneratePdf = async () => {
    if (summary.length === 0) {
      Alert.alert('Nothing to export', 'Add at least one structural member first.');
      return;
    }
    setPdfBusy(true);
    try {
      const html = buildQuotationHtml({
        businessName,
        clientName,
        quoteNote,
        projectName,
        items: lappedItems,
        summary,
        extras,
        priceOf,
        showLength,
        showWeight,
      });
      if (PrintModule && typeof PrintModule.printToFileAsync === 'function') {
        const { uri } = await PrintModule.printToFileAsync({ html });
        if (SharingModule && typeof SharingModule.isAvailableAsync === 'function' && (await SharingModule.isAvailableAsync())) {
          const fileUri = uri && !uri.startsWith('file://') && !uri.startsWith('content://') ? `file://${uri}` : uri;
          await SharingModule.shareAsync(fileUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share Rebar Quotation PDF' });
        } else {
          await Share.share({ url: uri, message: `Rebar Quotation — ${projectName}` });
        }
      } else {
        const steelTotal = summary.reduce((sum, s) => sum + s.bars * parseMoney(priceOf(s)), 0);
        const extraTotal = parseMoney(extras?.wire) + parseMoney(extras?.labour) + parseMoney(extras?.transport);
        const plain = [
          `${businessName || 'Rebar Quotation'} — ${projectName}`,
          clientName ? `Client: ${clientName}` : '',
          ...summary.map((s) => `- ${s.bar.name}: ${s.bars} rods (${showLength(s.stock, s.system)})`),
          `Estimated Total: GH₵${(steelTotal + extraTotal).toFixed(2)}`,
          quoteNote ? `Notes: ${quoteNote}` : '',
          '(Install expo-print & expo-sharing in a dev build for PDF file export.)',
        ]
          .filter(Boolean)
          .join('\n');
        await Share.share({ message: plain });
      }
    } catch (err) {
      Alert.alert('Could not create PDF', err.message);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <>
      {activeScreen === 'summary' ? (
        <TotalSummaryScreen
          projectName={projectName}
          warning={warning}
          items={lappedItems}
          summary={summary}
          cutRows={cutRows}
          price={price}
          setPrice={setPrice}
          savedPrices={savedPrices}
          onSavePriceList={setSavedPrices}
          scrapPercent={scrapPercent}
          setScrapPercent={setScrapPercent}
          extras={extras}
          setExtras={setExtras}
          isPremium={isPremium}
          onTogglePremiumDemo={() => setIsPremium((v) => !v)}
          onRemoveItem={removeItem}
          onClearAll={clearAll}
          onBackToCalculator={() => setActiveScreen('calculator')}
          onOpenProjects={() => setShowProjects(true)}
          onOpenPdfModal={() => setShowPdfModal(true)}
          showLength={showLength}
          showWeight={showWeight}
        />
      ) : (
        <CalculatorScreen
          projectName={projectName}
          projectsCount={projects.length}
          units={units}
          type={type}
          form={form}
          setForm={setForm}
          setType={setType}
          stockInput={stockInput}
          setStockInput={setStockInput}
          lapInput={lapInput}
          setLapInput={setLapInput}
          warning={warning}
          itemsCount={items.length}
          totalBars={totalBars}
          onChangeUnits={changeUnits}
          onClearAllFields={clearAllFields}
          onAddMember={addMember}
          onOpenSummary={() => setActiveScreen('summary')}
          onOpenProjects={() => setShowProjects(true)}
        />
      )}

      <ProjectsModal
        visible={showProjects}
        onClose={() => setShowProjects(false)}
        projects={projects}
        activeProjectId={activeProjectId}
        isPremium={isPremium}
        onTogglePremiumDemo={() => setIsPremium((v) => !v)}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
      />

      <PdfQuoteModal
        visible={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        isPremium={isPremium}
        onTogglePremiumDemo={() => setIsPremium((v) => !v)}
        businessName={businessName}
        setBusinessName={setBusinessName}
        clientName={clientName}
        setClientName={setClientName}
        quoteNote={quoteNote}
        setQuoteNote={setQuoteNote}
        onGeneratePdf={handleGeneratePdf}
        busy={pdfBusy}
      />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <RebarApp />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
