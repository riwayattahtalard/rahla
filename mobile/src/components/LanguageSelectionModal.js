import React from 'react';
import { Modal, View, Text, StyleSheet, FlatList, Dimensions } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const LANGUAGES = [
  { id: 'en', name: 'English', native: 'English', icon: '🇺🇸' },
  { id: 'fr', name: 'French', native: 'Français', icon: '🇫🇷' },
  { id: 'ur', name: 'Urdu', native: 'اردو', icon: '🇵🇰' },
  { id: 'id', name: 'Indonesian', native: 'Bahasa Indonesia', icon: '🇮🇩' },
];

export default function LanguageSelectionModal({ visible, onClose, selectedId, onSelect, T }) {
  const { t } = useLanguage();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.content, { backgroundColor: T.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: T.ink }]}>{t('select_translation')}</Text>
            <Touchable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
              <Ionicons name="close" size={24} color={T.muted} />
            </Touchable>
          </View>

          <FlatList
            data={LANGUAGES}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Touchable
                style={[
                  styles.item,
                  { borderColor: T.border },
                  selectedId === item.id && { backgroundColor: T.accent + '10', borderColor: T.accent }
                ]}
                onPress={() => {
                  onSelect(item.id);
                  onClose();
                }}
              >
                <View style={styles.itemLeft}>
                  <Text style={styles.flag}>{item.icon}</Text>
                  <View>
                    <Text style={[styles.langName, { color: T.ink }]}>{item.name}</Text>
                    <Text style={[styles.langNative, { color: T.muted }]}>{item.native}</Text>
                  </View>
                </View>
                {selectedId === item.id && (
                  <Ionicons name="checkmark-circle" size={24} color={T.accent} />
                )}
              </Touchable>
            )}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    maxHeight: SCREEN_HEIGHT * 0.7,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  list: {
    padding: 24,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  flag: {
    fontSize: 32,
  },
  langName: {
    fontSize: 16,
    fontWeight: '700',
  },
  langNative: {
    fontSize: 12,
    marginTop: 2,
  },
});
