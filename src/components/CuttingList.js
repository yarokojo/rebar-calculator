import React from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';
import { cuttingListText } from '../logic/cuttingText';
import { cutText, rodsText } from '../logic/format';
import { useTheme } from '../theme/themes';

export function CuttingList({ summary, projectName }) {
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
// END OF FILE
