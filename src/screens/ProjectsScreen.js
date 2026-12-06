import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { RebarProModal } from '../pro/RebarProModal';
import { useRebarPro } from '../pro/RebarProContext';
import { membersText } from '../logic/format';
import { useTheme } from '../theme/themes';

export function Projects({ visible, projects, activeId, onOpen, onCreate, onRename, onDelete, onClose }) {
  const { styles } = useTheme();
  const { isPro, reloadOfflinePro } = useRebarPro();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [showProModal, setShowProModal] = useState(false);

  const reset = () => { setName(''); setEditingId(null); };
  const close = () => { reset(); onClose(); };

  const save = () => {
    const text = name.trim();
    if (!text) { Alert.alert('Name needed', 'Type a name, such as the client or site name.'); return; }
    if (projects.some((p) => p.id !== editingId && p.name.toLowerCase() === text.toLowerCase())) {
      Alert.alert('Name already used', 'Choose a different project name.'); return;
    }
    if (!editingId && !isPro && projects.length >= 1) {
      Alert.alert(
        'Pro Feature',
        'Free plan supports 1 project. Unlock Pro to create unlimited projects.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Unlock Pro', onPress: () => setShowProModal(true) },
        ]
      );
      return;
    }
    if (editingId) { onRename(editingId, text); reset(); } else { onCreate(text); close(); }
  };

  const confirmDelete = (p) => Alert.alert(`Delete "${p.name}"?`, `Its ${membersText(p.items.length)} and prices will be removed. This cannot be undone.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { reset(); onDelete(p.id); } },
  ]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaProvider><SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.heading}>Projects</Text>
          {!isPro && (
            <View style={styles.section}>
              <Text style={styles.hint}>Free plan includes 1 project. Upgrade to Pro for unlimited projects.</Text>
              <Pressable style={[styles.secondaryButton, { marginTop: 8 }]} onPress={() => setShowProModal(true)}>
                <Text style={styles.secondaryButtonText}>Unlock Unlimited Projects (Pro)</Text>
              </Pressable>
            </View>
          )}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{editingId ? 'Rename project' : 'New project'}</Text>
            <TextInput style={styles.input} placeholder="e.g. Mr. Client - House" placeholderTextColor="#9CA3AF" maxLength={40} value={name} onChangeText={setName} />
            <Pressable style={styles.button} onPress={save}><Text style={styles.buttonText}>{editingId ? 'Save name' : 'Create project'}</Text></Pressable>
            {!!editingId && <Pressable style={styles.secondaryButton} onPress={reset}><Text style={styles.secondaryButtonText}>Cancel rename</Text></Pressable>}
          </View>
          {projects.map((p) => (
            <View key={p.id} style={[styles.themeOption, styles.projectCard, p.id === activeId && styles.themeOptionOn]}>
              <Pressable onPress={() => { onOpen(p.id); close(); }}>
                <Text style={styles.themeName}>{p.id === activeId ? '✓ ' : ''}{p.name}</Text>
                <Text style={styles.hint}>{membersText(p.items.length)} · tap to open</Text>
              </Pressable>
              <View style={styles.projectActions}>
                <Pressable onPress={() => { setEditingId(p.id); setName(p.name); }} hitSlop={10}><Text style={styles.projectLink}>Rename</Text></Pressable>
                <Pressable onPress={() => confirmDelete(p)} hitSlop={10}><Text style={styles.remove}>Delete</Text></Pressable>
              </View>
            </View>
          ))}
          <Pressable style={styles.button} onPress={close}><Text style={styles.buttonText}>Back to calculator</Text></Pressable>
        </ScrollView>
        <RebarProModal
          visible={showProModal}
          onClose={() => setShowProModal(false)}
          onUnlocked={reloadOfflinePro}
        />
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}
