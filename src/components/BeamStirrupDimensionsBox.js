import React from 'react';
import { Text, View } from 'react-native';
import { ringInfo } from '../logic/fields';
import { SYSTEMS } from '../logic/systems';
import { useTheme } from '../theme/themes';

export function BeamStirrupDimensionsBox({ form, units }) {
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
// END OF FILE
