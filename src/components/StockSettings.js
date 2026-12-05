import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { SYSTEMS } from '../logic/systems';
import { useTheme } from '../theme/themes';

export function StockSettings({ units, stockInput, lapInput, setStockInput, setLapInput }) {
  const { styles } = useTheme();
  const system = SYSTEMS[units];
  return (
      <View style={styles.section}><Text style={styles.sectionTitle}>Stock bar & lap settings</Text><Text style={styles.hint}>Same iron in both units: 12m = 39.37 ft</Text><View style={styles.row}><View style={styles.half}><Text style={styles.label}>Stock bar length ({system.length.unit})</Text><Text style={styles.hint}>{units === 'imperial' ? 'e.g. 39.37 ft (12 m)' : 'e.g. 12 m'}</Text><TextInput style={styles.input} keyboardType="decimal-pad" placeholder={`Empty = ${system.defaultStock}`} placeholderTextColor="#9CA3AF" value={stockInput[units]} onChangeText={(text) => setStockInput((prev) => ({ ...prev, [units]: text }))} /></View><View style={styles.half}><Text style={styles.label}>Lap length ({system.length.unit})</Text><Text style={styles.hint}>{units === 'imperial' ? 'e.g. 3.28 ft (1 m)' : 'e.g. 1 m'}</Text><TextInput style={styles.input} keyboardType="decimal-pad" placeholder={`Empty = ${system.defaultLap}`} placeholderTextColor="#9CA3AF" value={lapInput[units]} onChangeText={(text) => setLapInput((prev) => ({ ...prev, [units]: text }))} /></View></View></View>
  );
}
// END OF FILE
