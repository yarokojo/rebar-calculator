import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { useRebarPro } from './RebarProContext';

export function RebarProModal({ visible = true, onClose, onUnlocked }) {
  const [email, setEmail] = useState('');
  const { isPro, proEmail, busy, unlockWithPaystack, restorePro } = useRebarPro();

  const handleUnlock = async () => {
    if (!email.trim() || !email.includes('@')) {
      Alert.alert('Email Required', 'Enter your email so you can restore Pro later.');
      return;
    }
    try {
      const result = await unlockWithPaystack(email.trim(), 5000);
      if (result.unlocked) {
        Alert.alert('Pro Unlocked', 'Offline Pro cutting lists and exports are now active.');
        onUnlocked?.();
        onClose?.();
      } else {
        Alert.alert('Pending Verification', result.message);
      }
    } catch (err) {
      Alert.alert('Payment Error', err.message || 'Check your connection and try again.');
    }
  };

  const handleRestore = async () => {
    const targetEmail = (email.trim() || proEmail).trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      Alert.alert('Email Required', 'Enter the email used during Pro checkout.');
      return;
    }
    try {
      const result = await restorePro(targetEmail);
      if (result.restored) {
        Alert.alert('Pro Restored', 'Your Pro status is active and saved offline.');
        onUnlocked?.();
        onClose?.();
      } else {
        Alert.alert('Not Found', result.message);
      }
    } catch (err) {
      Alert.alert('Restore Failed', 'Could not reach server. Try again when online.');
    }
  };

  const content = isPro ? (
    <View style={styles.card}>
      <Text style={styles.title}>Rebar Calculator Pro Active</Text>
      <Text style={styles.subtitle}>
        Licensed for {proEmail || 'this device'} • Works offline
      </Text>
      {onClose && (
        <TouchableOpacity style={styles.secondaryBtn} onPress={onClose}>
          <Text style={styles.secondaryBtnText}>Close</Text>
        </TouchableOpacity>
      )}
    </View>
  ) : (
    <View style={styles.card}>
      <Text style={styles.title}>Unlock Rebar Calculator Pro</Text>
      <Text style={styles.subtitle}>
        Pay via Mobile Money or card (GHS 50). Works offline after activation.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="you@example.com"
        placeholderTextColor="#71717a"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
        editable={!busy}
      />

      <TouchableOpacity style={styles.primaryBtn} onPress={handleUnlock} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryBtnText}>Unlock Pro (GHS 50)</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryBtn} onPress={handleRestore} disabled={busy}>
        <Text style={styles.secondaryBtnText}>Restore Pro</Text>
      </TouchableOpacity>

      {onClose && (
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={busy}>
          <Text style={styles.cancelBtnText}>Not Now</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (!onClose) return content;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>{content}</View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 16,
  },
  card: { padding: 16, borderRadius: 12, backgroundColor: '#18181b', gap: 12 },
  title: { color: '#fff', fontSize: 18, fontWeight: '700' },
  subtitle: { color: '#a1a1aa', fontSize: 14 },
  input: {
    backgroundColor: '#27272a',
    color: '#fff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  primaryBtn: {
    backgroundColor: '#16a34a',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  secondaryBtnText: { color: '#e4e4e7', fontWeight: '600' },
  cancelBtn: { padding: 8, alignItems: 'center' },
  cancelBtnText: { color: '#a1a1aa', fontSize: 13 },
});
