import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, FlatList, Image, ActivityIndicator } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { Touchable } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAudio } from '../context/AudioContext';
import { useLanguage } from '../context/LanguageContext';
import { devLog } from '../utils/devLog';

export default function ReciterSelectionModal({ visible, onClose, T }) {
  const { t } = useLanguage();
  const [reciters, setReciters] = useState([]);
  const [loading, setLoading] = useState(true);
  const { selectedReciter, changeReciter } = useAudio();

  useEffect(() => {
    if (visible) {
      fetchReciters();
    }
  }, [visible]);

  const fetchReciters = async () => {
    setLoading(true);
    try {
      const data = await api.getReciters();
      setReciters(data);
    } catch (e) {
      devLog(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = async (reciter) => {
    await changeReciter(reciter);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View entering={SlideInDown.springify().damping(20).mass(0.9)} style={[styles.container, { backgroundColor: T.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: T.ink }]}>{t('choose_reciter')}</Text>
            <Touchable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={t('close')}>
              <Ionicons name="close" size={24} color={T.muted} />
            </Touchable>
          </View>

          {loading ? (
            <ActivityIndicator color={T.accent} style={styles.loader} />
          ) : (
            <FlatList
              data={reciters}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => {
                const isSelected = selectedReciter?.id === item.id;
                return (
                  <Touchable
                    style={[
                      styles.reciterItem,
                      isSelected && { backgroundColor: T.accent + '12', borderColor: T.accent }
                    ]}
                    onPress={() => handleSelect(item)}
                  >
                    <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
                    <View style={styles.info}>
                      <Text style={[styles.name, { color: T.ink }, isSelected && { fontWeight: '700' }]}>
                        {item.name}
                      </Text>
                      <Text style={[styles.style, { color: T.muted }]}>{item.style}</Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={24} color={T.accent} />
                    )}
                  </Touchable>
                );
              }}
            />
          )}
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
  container: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    height: '60%',
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  list: {
    padding: 16,
  },
  reciterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 10,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#eee',
  },
  info: {
    flex: 1,
    marginLeft: 16,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
  },
  style: {
    fontSize: 13,
    marginTop: 2,
  },
  loader: {
    marginTop: 40,
  }
});
