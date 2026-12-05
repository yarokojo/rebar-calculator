import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GUIDE } from '../data/guide';
import { useTheme } from '../theme/themes';

export function Guide({ visible, onClose }) {
  const { styles, theme } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>How to use</Text>
          {GUIDE.map(([title, body], index) => (<View key={title} style={[styles.section, { borderLeftColor: theme.accents[index % 4] }]}><Text style={[styles.sectionTitle, { color: theme.accents[index % 4] }]}>{title}</Text><Text style={styles.line}>{body}</Text></View>))}
          <Pressable style={styles.button} onPress={onClose}><Text style={styles.buttonText}>Back to Settings</Text></Pressable>
        </ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}
// END OF FILE
