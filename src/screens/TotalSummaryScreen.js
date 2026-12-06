import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ConcreteFormworkEstimate } from '../components/ConcreteFormworkEstimate';
import { CostEstimate } from '../components/CostEstimate';
import { CuttingList } from '../components/CuttingList';
import { QuoteModal } from '../components/QuoteModal';
import { RebarVisualPreview } from '../components/RebarVisualPreview';
import { RebarProModal } from '../pro/RebarProModal';
import { useRebarPro } from '../pro/RebarProContext';
import { upgrade } from '../logic/calculate';
import { estimateCost } from '../logic/cost';
import { money, readAmount, rodsText } from '../logic/format';
import { useTheme } from '../theme/themes';

export function TotalSummaryScreen({ costs, setCosts, units, projectName, warning, items, summary, price, setPrice, onRemoveItem, onClearAll, onClearProject, onBackToCalculator, showLength, showWeight }) {
  const { styles } = useTheme();
  const { isPro, reloadOfflinePro } = useRebarPro();
  const [showProModal, setShowProModal] = useState(false);
  const [showEngineer, setShowEngineer] = useState(false);
  const [showCuts, setShowCuts] = useState(false);
  const [showCost, setShowCost] = useState(false);
  const [showConcrete, setShowConcrete] = useState(false);
  const [showQuote, setShowQuote] = useState(false);

  const priceOf = (s) => price[s.bar.name] ?? (s.system === 'metric' ? price[s.bar.d] : undefined) ?? '';
  const totalBars = summary.reduce((sum, s) => sum + s.bars, 0);
  const netKg = summary.reduce((sum, s) => sum + s.netKg, 0);
  const buyKg = summary.reduce((sum, s) => sum + s.buyKg, 0);
  const estimate = estimateCost(summary, price, costs, units);
  const shopText = summary.map((s) => `${s.bars} ${s.bar.name}`).join(' and ');

  const openProOr = (action) => {
    if (!isPro) {
      setShowProModal(true);
      return;
    }
    action();
  };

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
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No members added yet</Text>
          <Pressable style={[styles.button, { marginTop: 14 }]} onPress={onBackToCalculator}><Text style={styles.buttonText}>Add a member</Text></Pressable>
        </View>
      ) : (<>
        <View style={styles.laymanCard}>
          <Text style={styles.laymanTitle}>Buy {totalBars} Long Irons in total</Text>
          {summary.map((s) => (
            <Text key={s.bar.name} style={styles.laymanLine}>• Buy {s.bars} Long Irons ({s.bar.name})</Text>
          ))}
          <View style={styles.shopBox}>
            <Text style={styles.shopLabel}>What to tell the shop man:</Text>
            <Text style={styles.shopText}>“Give me {shopText}.”</Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroStat}><Text style={styles.heroLabel}>TOTAL STOCK RODS</Text><Text style={styles.heroValue}>{totalBars}</Text><Text style={styles.heroSub}>bars to buy</Text></View>
            <View style={styles.heroDivider} />
            <Pressable style={styles.heroStat} onPress={() => openProOr(() => setShowCost(true))}>
              <Text style={styles.heroLabel}>QUOTATION TOTAL</Text>
              <Text style={styles.heroValue}>{isPro ? money(estimate.total) : 'Pro 🔒'}</Text>
              <Text style={styles.heroSub}>{!isPro ? 'Tap to unlock' : estimate.missing.length ? 'some prices missing' : 'full estimate'}</Text>
            </Pressable>
          </View>
          <View style={styles.heroWeightRow}>
            <View style={styles.weightChip}><Text style={styles.weightChipLabel}>Weight to buy</Text><Text style={styles.weightChipValue}>{showWeight(buyKg)}</Text></View>
            <View style={styles.weightChip}><Text style={styles.weightChipLabel}>Net steel used</Text><Text style={styles.weightChipValue}>{showWeight(netKg)}</Text></View>
          </View>
        </View>

        <Pressable style={styles.button} onPress={() => openProOr(() => setShowQuote(true))}>
          <Text style={styles.buttonText}>{isPro ? 'Create Client Quotation & PDF' : 'Create Client Quotation & PDF 🔒'}</Text>
        </Pressable>

        <Pressable style={styles.engineerToggle} onPress={() => openProOr(() => setShowCost(!showCost))}>
          <Text style={styles.engineerToggleText}>
            {!isPro
              ? 'Enter Prices & Full Cost 🔒'
              : showCost
              ? 'Hide Full Cost Estimate ▲'
              : 'Enter Prices & Full Cost ▼'}
          </Text>
        </Pressable>
        {isPro && showCost && <CostEstimate summary={summary} price={price} setPrice={setPrice} costs={costs} setCosts={setCosts} units={units} projectName={projectName} />}

        <Pressable style={styles.engineerToggle} onPress={() => openProOr(() => setShowConcrete(!showConcrete))}>
          <Text style={styles.engineerToggleText}>
            {!isPro
              ? 'Concrete & Formwork Estimate 🔒'
              : showConcrete
              ? 'Hide Concrete & Formwork ▲'
              : 'Concrete & Formwork Estimate ▼'}
          </Text>
        </Pressable>
        {isPro && showConcrete && <ConcreteFormworkEstimate items={items} />}

        <Pressable style={styles.engineerToggle} onPress={() => setShowEngineer(!showEngineer)}>
          <Text style={styles.engineerToggleText}>{showEngineer ? 'Hide Engineer Details ▲' : 'Show Engineer Details ▼'}</Text>
        </Pressable>
        {showEngineer && summary.map((s) => {
          const unitPrice = readAmount(priceOf(s)) || 0;
          return (
            <View key={s.bar.name} style={styles.summaryCard}>
              <View style={[styles.between, { alignItems: 'center', marginBottom: 8 }]}>
                <View style={styles.barBadge}><Text style={styles.barBadgeText}>{s.bar.name}</Text></View>
                <Text style={styles.buyCountText}>{rodsText(s.bars)} ({showLength(s.stock, s.system)})</Text>
              </View>
              <View style={styles.priceRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.priceLabel}>Price per {s.bar.name} rod (GH₵)</Text>
                  <TextInput style={[styles.input, { marginBottom: 0 }]} keyboardType="decimal-pad" placeholder="0.00" value={priceOf(s)} onChangeText={(text) => setPrice((p) => ({ ...p, [s.bar.name]: text }))} />
                </View>
                <View style={styles.lineTotalBox}><Text style={styles.priceLabel}>Subtotal</Text><Text style={styles.lineTotalValue}>{isPro ? `GH₵${(s.bars * unitPrice).toFixed(2)}` : 'Pro 🔒'}</Text></View>
              </View>
            </View>
          );
        })}

        <Pressable style={styles.engineerToggle} onPress={() => setShowCuts(!showCuts)}>
          <Text style={styles.engineerToggleText}>{showCuts ? 'Hide Cutting List ▲' : 'Show Cutting List ▼'}</Text>
        </Pressable>
        {showCuts && <CuttingList summary={summary} projectName={projectName} />}

        <View style={[styles.between, { alignItems: 'center', marginTop: 18, marginBottom: 8 }]}>
          <Text style={[styles.groupHeader, { marginTop: 0, marginBottom: 0 }]}>Included Members ({items.length})</Text>
          <View style={{ flexDirection: "row", gap: 14 }}>
            <Pressable onPress={onClearAll} hitSlop={10}><Text style={styles.remove}>Clear members</Text></Pressable>
            {onClearProject && <Pressable onPress={onClearProject} hitSlop={10}><Text style={styles.remove}>Clear project</Text></Pressable>}
          </View>
        </View>
        {items.map((item, index) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.between}>
              <Text style={styles.cardTitle}>{index + 1}. {item.type} × {item.count}</Text>
              <Pressable onPress={() => onRemoveItem(item.id)} hitSlop={10}><Text style={styles.remove}>Remove</Text></Pressable>
            </View>
            {['Slab', 'Footing', 'Beam', 'Column'].includes(item.type) && item.raw && (
              <RebarVisualPreview type={item.type} form={item.raw} units={item.units || 'imperial'} />
            )}
            {item.groups.map(upgrade).map((g) => (
              <Text key={g.label} style={styles.line}>{g.label}: {g.qty} no. {g.bar.name} × {showLength(g.length, g.bar.size ? 'imperial' : 'metric')}</Text>
            ))}
          </View>
        ))}
        <Pressable style={[styles.button, { marginTop: 18 }]} onPress={onBackToCalculator}><Text style={styles.buttonText}>+ Add Another Member</Text></Pressable>
      </>)}

      {isPro && (
        <QuoteModal
          visible={showQuote}
          onClose={() => setShowQuote(false)}
          projectName={projectName}
          items={items}
          summary={summary}
          price={price}
          costs={costs}
          units={units}
        />
      )}

      <RebarProModal
        visible={showProModal}
        onClose={() => setShowProModal(false)}
        onUnlocked={reloadOfflinePro}
      />
    </ScrollView>
  );
}
