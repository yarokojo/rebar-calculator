import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, Alert } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../styles';

export default function ProjectsModal({
  visible,
  onClose,
  projects,
  activeProjectId,
  isPremium,
  onTogglePremiumDemo,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
}) {
  const [newName, setNewName] = useState('');
  const [newClient, setNewClient] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  const handleCreate = () => {
    const trimmed = newName.trim() || `Site Project ${projects.length + 1}`;
    if (!isPremium && projects.length >= 1) {
      Alert.alert(
        'Free limit: 1 project',
        'The free plan includes 1 saved project. Unlock Premium to save and switch between multiple jobs or sites.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Preview Premium Unlock',
            onPress: () => {
              onTogglePremiumDemo();
              onCreateProject(trimmed, newClient.trim());
              setNewName('');
              setNewClient('');
            },
          },
        ]
      );
      return;
    }
    onCreateProject(trimmed, newClient.trim());
    setNewName('');
    setNewClient('');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.between, { alignItems: 'center', marginBottom: 12 }]}>
              <Text style={styles.heading}>Saved Projects</Text>
              <Pressable style={styles.backPill} onPress={onClose}>
                <Text style={styles.backPillText}>Done</Text>
              </Pressable>
            </View>

            <View style={styles.premiumBanner}>
              <View style={{ flex: 1 }}>
                <Text style={styles.premiumBannerTitle}>
                  {isPremium ? 'Premium Active (Unlimited Projects)' : 'Free Plan (1 Saved Project)'}
                </Text>
                <Text style={styles.hint}>
                  {isPremium
                    ? 'Switch freely between client jobs, buildings, or phases.'
                    : 'Create extra projects or test the premium unlock state below.'}
                </Text>
              </View>
              <Pressable style={styles.premiumToggleBtn} onPress={onTogglePremiumDemo}>
                <Text style={styles.premiumToggleBtnText}>{isPremium ? 'Set Free' : 'Unlock'}</Text>
              </Pressable>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>New Project</Text>
              <Text style={styles.label}>Project / Site Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. East Legon Ground Slab"
                value={newName}
                onChangeText={setNewName}
              />
              <Text style={styles.label}>Client or Note (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Mr. Mensah — Phase 1"
                value={newClient}
                onChangeText={setNewClient}
              />
              <Pressable style={styles.button} onPress={handleCreate}>
                <Text style={styles.buttonText}>
                  {!isPremium && projects.length >= 1 ? '+ Create Project (Premium)' : '+ Create & Open Project'}
                </Text>
              </Pressable>
            </View>

            {projects.map((p) => {
              const isCurrent = p.id === activeProjectId;
              const memberTotal = (p.items || []).reduce((sum, it) => sum + (it.count || 1), 0);
              return (
                <View key={p.id} style={[styles.projectCard, isCurrent && styles.projectCardActive]}>
                  <View style={[styles.between, { alignItems: 'center' }]}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      {editingId === p.id ? (
                        <TextInput
                          style={[styles.input, { marginBottom: 6 }]}
                          value={editingName}
                          onChangeText={setEditingName}
                          autoFocus
                        />
                      ) : (
                        <Text style={styles.cardTitle}>
                          {p.name} {isCurrent ? '• Active' : ''}
                        </Text>
                      )}
                      {!!p.client && <Text style={styles.hint}>Client / Note: {p.client}</Text>}
                      <Text style={styles.metaText}>
                        {(p.items || []).length} {(p.items || []).length === 1 ? 'group' : 'groups'} ({memberTotal} members) · {(p.units || 'imperial').toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.projectActions}>
                    {editingId === p.id ? (
                      <Pressable
                        style={styles.smallBtnPrimary}
                        onPress={() => {
                          if (editingName.trim()) onRenameProject(p.id, editingName.trim());
                          setEditingId(null);
                        }}
                      >
                        <Text style={styles.white}>Save Name</Text>
                      </Pressable>
                    ) : (
                      <>
                        {!isCurrent && (
                          <Pressable
                            style={styles.smallBtnPrimary}
                            onPress={() => {
                              if (!isPremium) {
                                Alert.alert('Free limit: 1 project', 'Unlock Premium to switch between multiple saved projects.');
                                return;
                              }
                              onSelectProject(p.id);
                              onClose();
                            }}
                          >
                            <Text style={styles.white}>Open</Text>
                          </Pressable>
                        )}
                        <Pressable
                          style={styles.smallBtnSecondary}
                          onPress={() => {
                            setEditingId(p.id);
                            setEditingName(p.name);
                          }}
                        >
                          <Text style={styles.smallBtnSecondaryText}>Rename</Text>
                        </Pressable>
                        {projects.length > 1 && (
                          <Pressable style={styles.smallBtnDanger} onPress={() => onDeleteProject(p.id)}>
                            <Text style={styles.smallBtnDangerText}>Delete</Text>
                          </Pressable>
                        )}
                      </>
                    )}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
