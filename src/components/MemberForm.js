import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { FIELDS, infoFor, placeholderFor, sectionOf } from '../logic/fields';
import { SYSTEMS, barKey } from '../logic/systems';
import { useTheme } from '../theme/themes';
import { BeamStirrupDimensionsBox } from './BeamStirrupDimensionsBox';
import { RingCheck } from './RingCheck';

export function MemberForm({ type, units, form, setForm }) {
  const { styles, theme } = useTheme();
  const system = SYSTEMS[units];
  return (
    <View>
      {[...new Set(FIELDS[type].map(([key]) => sectionOf(type, key)))].map((section, index) => (
        <View key={section} style={[styles.section, { borderLeftColor: theme.accents[index % 4] }]}><Text style={[styles.sectionTitle, { color: theme.accents[index % 4] }]}>{section}</Text>
          {type === 'Beam' && section.startsWith('4.') && <BeamStirrupDimensionsBox form={form} units={units} />}
          {FIELDS[type].filter(([key]) => sectionOf(type, key) === section).map(([key, , kind]) => {
            const [name, meaning, example] = infoFor(type, key, units);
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
            return (<View key={key}><Text style={styles.label}>{name}{system[kind]?.unit ? ` (${system[kind].unit})` : ''}</Text><Text style={styles.hint}>{meaning}</Text><Text style={styles.example}>{example}</Text><TextInput style={styles.input} keyboardType="decimal-pad" placeholder={placeholderFor(type, key, units)} placeholderTextColor="#9CA3AF" value={form[key]} onChangeText={(text) => setForm((f) => ({ ...f, [key]: text }))} /></View>);
          })}
          {section.startsWith('1.') && (type === 'Beam' || type === 'Column') && <RingCheck type={type} form={form} units={units} />}
        </View>
      ))}
    </View>
  );
}
// END OF FILE
