import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRebarPro } from './RebarProContext';
import { RebarProModal } from './RebarProModal';

export function ProGate({ featureLabel = 'Pro Cutting List & Export', children }) {
  const { isPro, loading, reloadOfflinePro } = useRebarPro();
  const [modalVisible, setModalVisible] = useState(false);

  if (loading) return null;
  if (isPro) return children;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>{featureLabel}</Text>
      <Text style={styles.desc}>
        Unlock stock-rod cutting breakdowns, scrap buffers, and exports with Pro.
      </Text>
      <TouchableOpacity style={styles.btn} onPress={() => setModalVisible(true)}>
        <Text style={styles.btnText}>Unlock Pro</Text>
      </TouchableOpacity>
      <RebarProModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onUnlocked={reloadOfflinePro}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    gap: 8,
  },
  title: { color: '#fff', fontWeight: '700', fontSize: 15 },
  desc: { color: '#a1a1aa', fontSize: 13 },
  btn: {
    backgroundColor: '#16a34a',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
