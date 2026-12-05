import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { estimateConcreteAndFormwork } from '../logic/concrete';
import { estimateCost } from '../logic/cost';
import { money, rodsText } from '../logic/format';
import { exportQuotationPdf } from '../logic/pdfQuote.js';
import { useTheme } from '../theme/themes';

const BIZ_KEY = 'rebar_business_profile';

export function QuoteModal({ visible, onClose, projectName, items, summary, price, costs, units }) {
  const { styles } = useTheme();
  const [bizName, setBizName] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [clientName, setClientName] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(BIZ_KEY).then((raw) => {
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.bizName) setBizName(d.bizName);
      if (d.bizPhone) setBizPhone(d.bizPhone);
    }).catch(() => {});
  }, []);

  const est = estimateCost(summary, price, costs, units);
  const conc = estimateConcreteAndFormwork(items);

  const buildQuoteText = () => {
    AsyncStorage.setItem(BIZ_KEY, JSON.stringify({ bizName, bizPhone })).catch(() => {});
    const date = new Date().toLocaleDateString();
    const lines = [
      '====================================',
      (bizName || 'STRUCTURAL STEEL & WORKS QUOTATION').toUpperCase(),
      bizPhone ? `Tel: ${bizPhone}` : '',
      `Date: ${date}`,
      clientName ? `Client: ${clientName}` : '',
      `Project: ${projectName}`,
      '====================================',
      '',
      '1. REINFORCEMENT STEEL (REBAR)',
      ...est.rods.map((r) => `• ${r.name}: ${rodsText(r.qty)} @ ${money(r.each)} = ${money(r.total)}`),
      `• Binding wire: ${est.wireQty} ${est.unit} @ ${money(est.wireEach)} = ${money(est.wireTotal)}`,
      `• Steel Bending & Tying Labour: ${money(est.labour)}`,
      `• Transport & Other: ${money(est.transport + est.other)}`,
      `SUBTOTAL REBAR: ${money(est.total)}`,
      '',
      '2. CONCRETE & FORMWORK ESTIMATE (Mix 1:2:4)',
      `• Concrete Volume: ${conc.volumeM3.toFixed(2)} m³`,
      `• Cement (50kg): ${conc.cementBags} bags`,
      `• Sand: ${conc.sandM3.toFixed(2)} m³ | Stones: ${conc.stoneM3.toFixed(2)} m³`,
      `• Formwork: ${conc.formworkM2.toFixed(1)} m² (~${conc.boards} boards)`,
      '====================================',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const shareQuote = () => {
    Share.share({ message: buildQuoteText() }).catch((e) => Alert.alert('Error', e.message));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Client Quotation</Text>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Business Header</Text>
              <Text style={styles.label}>Your Business / Contractor Name</Text>
              <TextInput style={styles.input} value={bizName} onChangeText={setBizName} placeholder="e.g. Kojo Steel & Construction" placeholderTextColor="#9CA3AF" />
              <Text style={styles.label}>Your Phone Number</Text>
              <TextInput style={styles.input} value={bizPhone} onChangeText={setBizPhone} keyboardType="phone-pad" placeholder="e.g. 024 123 4567" placeholderTextColor="#9CA3AF" />
              <Text style={styles.label}>Client Name</Text>
              <TextInput style={styles.input} value={clientName} onChangeText={setClientName} placeholder="e.g. Mr. Mensah" placeholderTextColor="#9CA3AF" />
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.cardTitle}>Quotation Preview</Text>
              <Text style={styles.line}>{buildQuoteText()}</Text>
            </View>
            <Pressable style={styles.button} onPress={shareQuote}><Text style={styles.buttonText}>Share Text Quotation</Text></Pressable>
            <Pressable style={[styles.button, { backgroundColor: "#0F766E" }]} onPress={() => exportQuotationPdf({ bizName, bizPhone, clientName, projectName, items, summary, price, costs, units }).catch((e) => Alert.alert("PDF Error", e.message))}><Text style={styles.buttonText}>Export & Share PDF Quotation</Text></Pressable>
            <Pressable style={styles.secondaryButton} onPress={onClose}><Text style={styles.secondaryButtonText}>Close</Text></Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
