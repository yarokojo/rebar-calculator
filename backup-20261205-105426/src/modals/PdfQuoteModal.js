import React from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, Alert } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../styles';

export default function PdfQuoteModal({
  visible,
  onClose,
  isPremium,
  onTogglePremiumDemo,
  businessName,
  setBusinessName,
  clientName,
  setClientName,
  quoteNote,
  setQuoteNote,
  onGeneratePdf,
  busy,
}) {
  const handlePressExport = () => {
    if (!isPremium) {
      Alert.alert(
        'Premium Feature: PDF Quotation',
        'Exporting branded PDF quotations with business and client details is part of Premium.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Preview Premium & Export',
            onPress: () => {
              onTogglePremiumDemo();
              onGeneratePdf();
            },
          },
        ]
      );
      return;
    }
    onGeneratePdf();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.between, { alignItems: 'center', marginBottom: 12 }]}>
              <Text style={styles.heading}>PDF Quotation</Text>
              <Pressable style={styles.backPill} onPress={onClose}>
                <Text style={styles.backPillText}>Close</Text>
              </Pressable>
            </View>

            <View style={styles.premiumBanner}>
              <View style={{ flex: 1 }}>
                <Text style={styles.premiumBannerTitle}>
                  {isPremium ? 'Premium Active: Shareable PDF Quotes' : 'Premium Feature: PDF Quotation'}
                </Text>
                <Text style={styles.hint}>
                  Create a formatted PDF schedule to send via WhatsApp or save for your records.
                </Text>
              </View>
              <Pressable style={styles.premiumToggleBtn} onPress={onTogglePremiumDemo}>
                <Text style={styles.premiumToggleBtnText}>{isPremium ? 'Set Free' : 'Unlock'}</Text>
              </Pressable>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Quotation Details</Text>
              <Text style={styles.label}>Your Business / Contractor Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Kojo Steel & Building Works"
                value={businessName}
                onChangeText={setBusinessName}
              />
              <Text style={styles.label}>Client or Site Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Accra Residence — Slab & Beams"
                value={clientName}
                onChangeText={setClientName}
              />
              <Text style={styles.label}>Notes (optional — delivery, validity, terms)</Text>
              <TextInput
                style={[styles.input, { minHeight: 72 }]}
                multiline
                placeholder="e.g. Prices valid for 7 days. Delivery to site included."
                value={quoteNote}
                onChangeText={setQuoteNote}
              />
              <Pressable style={styles.button} onPress={handlePressExport} disabled={busy}>
                <Text style={styles.buttonText}>
                  {busy ? 'Generating PDF...' : !isPremium ? 'Export PDF (Premium)' : 'Generate & Share PDF'}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.note}>
              Requires expo-print and expo-sharing in a development build for native PDF files.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
