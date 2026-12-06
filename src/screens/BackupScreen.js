import React, { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ProGate } from '../pro/ProGate';
import { useTheme } from '../theme/themes';

export function BackupScreen({ visible, onClose, onRestored }) {
  const { styles } = useTheme();
  const [importJson, setImportJson] = useState('');

  const exportBackup = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const entries = await AsyncStorage.multiGet(keys);
      const payload = JSON.stringify(Object.fromEntries(entries));
      await Share.share({ message: payload, title: 'Rebar App Backup' });
    } catch (e) {
      Alert.alert('Backup failed', e.message);
    }
  };

  const restoreBackup = async () => {
    try {
      const parsed = JSON.parse(importJson.trim());
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup text');
      const pairs = Object.entries(parsed).map(([k, v]) => [k, String(v)]);
      await AsyncStorage.multiSet(pairs);
      Alert.alert('Restored', 'Backup restored successfully. Restart or reload your project.');
      if (onRestored) onRestored();
      onClose();
    } catch (e) {
      Alert.alert('Restore error', 'Paste valid backup JSON text first.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Backup & Restore</Text>
            <ProGate featureLabel="Project Backup & Restore">
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Export All Projects & Prices</Text>
                <Text style={styles.hint}>Save a copy of all your projects, saved rod prices, and settings to WhatsApp, Email, or Notes.</Text>
                <Pressable style={styles.button} onPress={exportBackup}><Text style={styles.buttonText}>Export Backup</Text></Pressable>
              </View>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Restore from Backup</Text>
                <Text style={styles.hint}>Paste your previously exported backup text below:</Text>
                <TextInput
                  style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
                  multiline
                  value={importJson}
                  onChangeText={setImportJson}
                  placeholder='{"rebar_estimate": "..."}'
                  placeholderTextColor="#9CA3AF"
                />
                <Pressable style={styles.secondaryButton} onPress={restoreBackup}><Text style={styles.secondaryButtonText}>Restore Data</Text></Pressable>
              </View>
            </ProGate>
            <Pressable style={[styles.secondaryButton, { marginTop: 12 }]} onPress={onClose}><Text style={styles.secondaryButtonText}>Close</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
