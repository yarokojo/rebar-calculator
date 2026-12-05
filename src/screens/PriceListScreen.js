import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/themes';

export const PRICE_BOOK_KEY = 'rebar_saved_price_book';

export function PriceListScreen({ visible, onClose, onApplyToProject }) {
  const { styles } = useTheme();
  const [supplier, setSupplier] = useState('');
  const [phone, setPhone] = useState('');
  const [rates, setRates] = useState({
    Y8: '', Y10: '', Y12: '', Y16: '', Y20: '', Y25: '',
    '#3': '', '#4': '', '#5': '', '#6': '', '#8': '',
  });

  useEffect(() => {
    AsyncStorage.getItem(PRICE_BOOK_KEY).then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.supplier) setSupplier(parsed.supplier);
      if (parsed.phone) setPhone(parsed.phone);
      if (parsed.rates) setRates((r) => ({ ...r, ...parsed.rates }));
    }).catch(() => {});
  }, [visible]);

  const saveBook = () => {
    AsyncStorage.setItem(PRICE_BOOK_KEY, JSON.stringify({ supplier, phone, rates }))
      .then(() => Alert.alert('Saved', 'Default rod prices and supplier info saved.'))
      .catch(() => {});
  };

  const applyNow = () => {
    const clean = Object.fromEntries(Object.entries(rates).filter(([, v]) => String(v).trim() !== ''));
    onApplyToProject(clean);
    Alert.alert('Applied', 'Saved rod prices applied to your current project.');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Saved Price List & Supplier</Text>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Preferred Supplier</Text>
              <Text style={styles.label}>Hardware / Depot Name</Text>
              <TextInput style={styles.input} value={supplier} onChangeText={setSupplier} placeholder="e.g. Tema Steel Depot" placeholderTextColor="#9CA3AF" />
              <Text style={styles.label}>Supplier Phone</Text>
              <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="e.g. 024 000 0000" placeholderTextColor="#9CA3AF" />
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Default Rod Unit Prices (GH₵)</Text>
              {Object.keys(rates).map((bar) => (
                <View key={bar} style={styles.costLine}>
                  <Text style={[styles.label, { flex: 1 }]}>{bar} rod price</Text>
                  <TextInput
                    style={[styles.input, { width: 130, marginBottom: 4 }]}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor="#9CA3AF"
                    value={rates[bar]}
                    onChangeText={(t) => setRates((r) => ({ ...r, [bar]: t }))}
                  />
                </View>
              ))}
            </View>
            <Pressable style={styles.button} onPress={saveBook}><Text style={styles.buttonText}>Save Price Book</Text></Pressable>
            {onApplyToProject && (
              <Pressable style={styles.secondaryButton} onPress={applyNow}><Text style={styles.secondaryButtonText}>Apply Saved Prices to Current Project</Text></Pressable>
            )}
            <Pressable style={styles.secondaryButton} onPress={onClose}><Text style={styles.secondaryButtonText}>Close</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
