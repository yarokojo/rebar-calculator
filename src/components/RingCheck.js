import React from 'react';
import { Text, View } from 'react-native';
import { ringInfo } from '../logic/fields';
import { useTheme } from '../theme/themes';

export function RingCheck({ type, form, units }) {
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
// END OF FILE
