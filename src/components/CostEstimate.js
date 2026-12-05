import React from 'react';
import { Alert, Pressable, Share, Text, TextInput, View } from 'react-native';
import { costText, estimateCost, rodPriceOf } from '../logic/cost';
import { money } from '../logic/format';
import { useTheme } from '../theme/themes';

export function CostEstimate({ summary, price, setPrice, costs, setCosts, units, projectName }) {
  const { styles } = useTheme();
  const e = estimateCost(summary, price, costs, units);
  const set = (key) => (text) => setCosts((c) => ({ ...(c || {}), [key]: text }));
  const field = (label, value, onChangeText, placeholder) => (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} keyboardType="decimal-pad" placeholder={placeholder} placeholderTextColor="#9CA3AF" value={value ?? ''} onChangeText={onChangeText} />
    </View>
  );
  const line = (label, value) => (
    <View style={styles.costLine}><Text style={styles.costLabel}>{label}</Text><Text style={styles.costValue}>{value}</Text></View>
  );
  const share = () => {
    if (e.bad.length) { Alert.alert('Check these amounts', e.bad.join(', ')); return; }
    Share.share({ message: costText(e, projectName) }).catch((error) => Alert.alert('Could not share', error.message));
  };
  return (
    <View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Rod prices</Text>
        {summary.map((s) => (
          <View key={s.bar.name}>
            {field(`Price of ONE ${s.bar.name} rod (GH₵) · you need ${s.bars}`, rodPriceOf(price, s), (text) => setPrice((p) => ({ ...p, [s.bar.name]: text })), '0.00')}
          </View>
        ))}
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. Binding wire</Text>
        {field(`Amount needed (${e.unit})`, costs[`wireQty_${e.unit}`], set(`wireQty_${e.unit}`), `Empty = ${e.suggestedWire} (suggested)`)}
        {field(`Price per ${e.unit} (GH₵)`, costs[`wirePrice_${e.unit}`], set(`wirePrice_${e.unit}`), '0.00')}
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. Other charges</Text>
        {field('Labour - total for cutting, bending and tying (GH₵)', costs.labour, set('labour'), '0.00')}
        {field('Transport (GH₵)', costs.transport, set('transport'), '0.00')}
        {field('Other costs (GH₵)', costs.other, set('other'), '0.00')}
      </View>
      {e.bad.length > 0 && <Text style={styles.warning}>Not a valid number: {e.bad.join(', ')}</Text>}
      <View style={styles.summaryCard}>
        <Text style={styles.cardTitle}>Cost breakdown</Text>
        {line('Rods', money(e.rodTotal))}
        {line(`Binding wire (${e.wireQty} ${e.unit})`, money(e.wireTotal))}
        {line('Labour', money(e.labour))}
        {line('Transport', money(e.transport))}
        {line('Other', money(e.other))}
        <View style={styles.costLine}><Text style={styles.costTotal}>TOTAL</Text><Text style={styles.costTotal}>{money(e.total)}</Text></View>
        {e.missing.length > 0 && <Text style={styles.hint}>Not yet priced: {e.missing.join(', ')}</Text>}
      </View>
      <Pressable style={styles.button} onPress={share}><Text style={styles.buttonText}>Share cost estimate</Text></Pressable>
    </View>
  );
}
// END OF FILE
