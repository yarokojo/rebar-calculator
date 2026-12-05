import React, { useState } from 'react';
import { Linking, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { THEMES, useTheme } from '../theme/themes';
import { BackupScreen } from './BackupScreen';
import { Guide } from './GuideScreen';
import { PriceListScreen } from './PriceListScreen';

export function Settings({ visible, onClose, isPro, setProStatus, onApplySavedPrices }) {
  const { styles, themeKey, setThemeKey } = useTheme();
  const [showGuide, setShowGuide] = useState(false);
  const [showPrices, setShowPrices] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Settings</Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pro Features ({isPro ? 'Unlocked' : 'Free Plan'})</Text>
            <Text style={styles.hint}>
              Pro unlocks Unlimited Projects, Staircase, Lintel, Ring Beam, Water Tank, Concrete & Formwork, Saved Price Book, Quotations, and Backup.
            </Text>
            <Pressable
              style={styles.button}
              onPress={() => {
                setProStatus(!isPro);
                Alert.alert(!isPro ? 'Pro Unlocked' : 'Switched to Free Plan', !isPro ? 'All Pro tools are now active.' : 'Free limits active.');
              }}
            >
              <Text style={styles.buttonText}>{isPro ? 'Pro Active (Tap to test Free mode)' : 'Unlock Pro Features'}</Text>
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Tools & Data</Text>
            <Pressable style={styles.secondaryButton} onPress={() => setShowPrices(true)}><Text style={styles.secondaryButtonText}>Saved Price List & Supplier</Text></Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setShowBackup(true)}><Text style={styles.secondaryButtonText}>Backup & Restore</Text></Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setShowGuide(true)}><Text style={styles.secondaryButtonText}>How to use (Guide)</Text></Pressable>
          </View>

          <Guide visible={showGuide} onClose={() => setShowGuide(false)} />
          <PriceListScreen visible={showPrices} onClose={() => setShowPrices(false)} onApplyToProject={onApplySavedPrices} />
          <BackupScreen visible={showBackup} onClose={() => setShowBackup(false)} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Theme</Text>
            {Object.entries(THEMES).map(([key, t]) => (
              <Pressable key={key} style={[styles.themeOption, themeKey === key && styles.themeOptionOn]} onPress={() => setThemeKey(key)}>
                <View style={[styles.themeDot, { backgroundColor: t.swatch }]} />
                <Text style={styles.themeName}>{t.name}</Text>
                <Text style={styles.themeTick}>{themeKey === key ? '✓' : ''}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={styles.button} onPress={onClose}><Text style={styles.buttonText}>Back to calculator</Text></Pressable>
        
      <Pressable style={styles.row} onPress={() => Linking.openURL("https://yarokojo.github.io/rebar-calculator/privacy.html")}>
        <Text style={styles.label}>Privacy Policy</Text>
        <Text style={styles.hint}>View online</Text>
      </Pressable>
</ScrollView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}
