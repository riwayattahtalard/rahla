// Parent gate: a small addition a young child can't read or solve. Standard
// for kids apps before leaving the kids area or changing settings.
import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Touchable, Feedback } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { parentQuestion } from './activities';
import { KID } from './theme';

export default function ParentGate({ visible, onPass, onCancel }) {
  const { t } = useLanguage();
  const [q, setQ] = useState(parentQuestion);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (visible) { setQ(parentQuestion()); setFeedback(null); }
  }, [visible]);

  const answer = (choice) => {
    if (choice === q.answer) {
      onPass();
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    setFeedback('wrong');
    setTimeout(() => { setQ(parentQuestion()); setFeedback(null); }, 400);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Feedback state={feedback} style={styles.sheet}>
          <Text style={styles.title}>{t('kids_parents_only')}</Text>
          <Text style={styles.question}>{q.a} + {q.b} = ?</Text>
          <View style={styles.grid}>
            {q.choices.map((c) => (
              <Touchable key={c} onPress={() => answer(c)} style={styles.choice}>
                <Text style={styles.choiceText}>{c}</Text>
              </Touchable>
            ))}
          </View>
          <Touchable onPress={onCancel} style={styles.cancel}>
            <Text style={styles.cancelText}>{t('cancel')}</Text>
          </Touchable>
        </Feedback>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,16,30,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 360, backgroundColor: KID.card, borderRadius: 28, padding: 24, alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: KID.muted, textAlign: 'center' },
  question: { fontSize: 38, fontWeight: '800', color: KID.ink, marginVertical: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  choice: { width: 110, height: 64, borderRadius: 18, backgroundColor: KID.bg, borderWidth: 2, borderColor: KID.line, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontSize: 26, fontWeight: '800', color: KID.ink },
  cancel: { marginTop: 18, padding: 10 },
  cancelText: { color: KID.muted, fontWeight: '700' },
});
