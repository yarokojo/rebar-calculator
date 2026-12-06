import React, { useState } from 'react';
import { Linking, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RebarProModal } from '../pro/RebarProModal';
import { useRebarPro } from '../pro/RebarProContext';
import { THEMES, useTheme } from '../theme/themes';
import { BackupScreen } from './BackupScreen';
import { Guide } from './GuideScreen';
import { PriceListScreen } from './PriceListScreen';

const PRIVACY_URL = 'https://yarokojo.github.io/rebar-calculator/privacy.html';

export function Settings({ visible, onClose, isPro: propIsPro, setProStatus, onApplySavedPrices }) {
  const { styles, themeKey, setThemeKey } = useTheme();
  const { isPro: ctxIsPro, proEmail, reloadOfflinePro } = useRebarPro();
  const effectiveIsPro = typeof ctxIsPro === 'boolean' ? ctxIsPro : propIsPro;
  const [showProModal, setShowProModal] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showPrices, setShowPrices] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  const openPrivacy = () =>
    Linking.openURL(PRIVACY_URL).catch(() =>
      Alert.alert('Could not open the page', `Check your internet, or open this address in a browser:\n${PRIVACY_URL}`)
    );

  const openProGated = (openFeature) => {
    if (effectiveIsPro) {
      openFeature(true);
    } else {
      setShowProModal(true);
    }
  };

  const handleProUnlocked = async () => {
    await reloadOfflinePro?.();
    await setProStatus?.(true);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.heading}>Settings</Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pro Features ({effectiveIsPro ? 'Unlocked' : 'Free Plan'})</Text>
            <Text style={styles.hint}>
              Pro unlocks Unlimited Projects, Staircase, Lintel, Ring Beam, Water Tank, Concrete & Formwork, Saved Price Book, Quotations, and Backup.
            </Text>
            {effectiveIsPro && proEmail ? (
              <Text style={styles.hint}>Licensed to {proEmail} • Active offline</Text>
            ) : null}
            <Pressable
              style={[styles.button, { marginTop: 8 }]}
              onPress={() => setShowProModal(true)}
            >
              <Text style={styles.buttonText}>{effectiveIsPro ? 'Manage / Restore Pro' : 'Unlock Pro Features'}</Text>
            </Pressable>
          </View>

          <RebarProModal
            visible={showProModal}
            onClose={() => setShowProModal(false)}
            onUnlocked={handleProUnlocked}
          />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Tools & Data</Text>
            <Pressable style={styles.secondaryButton} onPress={() => openProGated(setShowPrices)}>
              <Text style={styles.secondaryButtonText}>Saved Price List & Supplier</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => openProGated(setShowBackup)}>
              <Text style={styles.secondaryButtonText}>Backup & Restore</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setShowGuide(true)}>
              <Text style={styles.secondaryButtonText}>How to use (Guide)</Text>
            </Pressable>
            <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={openPrivacy}>
              <Text style={styles.secondaryButtonText}>Privacy Policy</Text>
              <Text style={styles.hint}>View online</Text>
            </Pressable>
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
          <Pressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Back to calculator</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
