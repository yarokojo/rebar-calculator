import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { estimateConcreteAndFormwork } from '../logic/concrete';
import { useTheme } from '../theme/themes';

export function ConcreteFormworkEstimate({ items }) {
  const { styles } = useTheme();
  const [mix, setMix] = useState('1:2:4');
  const est = estimateConcreteAndFormwork(items, mix);

  return (
    <View style={styles.summaryCard}>
      <Text style={styles.cardTitle}>Concrete & Formwork Estimate</Text>
      <View style={styles.tabs}>
        {['1:2:4', '1:1.5:3'].map((ratio) => (
          <Pressable
            key={ratio}
            style={[styles.tab, mix === ratio && styles.tabOn]}
            onPress={() => setMix(ratio)}
          >
            <Text style={[styles.tabText, mix === ratio && styles.white]}>
              Mix {ratio} ({ratio === '1:2:4' ? 'Standard' : 'High Strength'})
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Wet concrete volume</Text>
        <Text style={styles.costValue}>{est.volumeM3.toFixed(2)} m³</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Cement (50 kg bags)</Text>
        <Text style={styles.costValue}>{est.cementBags} bags</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Sharp Sand</Text>
        <Text style={styles.costValue}>{est.sandM3.toFixed(2)} m³</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Crushed Stones / Chippings</Text>
        <Text style={styles.costValue}>{est.stoneM3.toFixed(2)} m³</Text>
      </View>
      <View style={styles.costLine}>
        <Text style={styles.costLabel}>Formwork / Shuttering area</Text>
        <Text style={styles.costValue}>{est.formworkM2.toFixed(1)} m² (~{est.boards} boards)</Text>
      </View>
      <Text style={styles.hint}>Includes 54% dry bulkage factor and 15% formwork wastage.</Text>
    </View>
  );
}
