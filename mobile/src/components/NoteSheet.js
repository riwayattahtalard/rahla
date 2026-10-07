// Personal note on a verse (memorisation, reflection). Sits at the top of
// the screen so the keyboard never covers it.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, ActivityIndicator } from 'react-native';
import { Touchable } from './motion';
import { FONTS } from '../fonts';

export const MAX_NOTE_LENGTH = 2000; // same limit as the server

/** target: { title, textAr, note } or null. onSave(text) resolves when saved ("" deletes). */
export default function NoteSheet({ target, T, t, onClose, onSave }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target) setText(target.note || '');
  }, [target]);

  const save = async (value) => {
    setSaving(true);
    try {
      await onSave(value.trim());
      onClose();
    } catch (_e) {
      // the screen tells the user; the text stays for another try
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={!!target} transparent animationType="fade" onRequestClose={onClose}>
      <Touchable activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <Touchable activeOpacity={1} onPress={() => {}} style={[styles.card, { backgroundColor: T.page, borderColor: T.hairline }]}>
          <Text style={[styles.title, { color: T.ink }]}>{target?.title}</Text>
          {!!target?.textAr && (
            <Text numberOfLines={2} style={[styles.arabic, { color: T.muted }]}>{target.textAr}</Text>
          )}
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('note_placeholder')}
            placeholderTextColor={T.muted}
            multiline
            autoFocus
            maxLength={MAX_NOTE_LENGTH}
            style={[styles.input, { color: T.ink, borderColor: T.hairlineStrong, backgroundColor: T.surface }]}
            textAlignVertical="top"
          />
          <View style={styles.row}>
            {!!target?.note && (
              <Touchable disabled={saving} onPress={() => save('')} style={styles.textBtn} accessibilityRole="button">
                <Text style={[styles.textBtnLabel, { color: '#C0392B' }]}>{t('delete')}</Text>
              </Touchable>
            )}
            <View style={{ flex: 1 }} />
            <Touchable disabled={saving} onPress={onClose} style={styles.textBtn} accessibilityRole="button">
              <Text style={[styles.textBtnLabel, { color: T.muted }]}>{t('cancel')}</Text>
            </Touchable>
            <Touchable
              haptic
              disabled={saving || (!text.trim() && !target?.note)}
              onPress={() => save(text)}
              style={[styles.saveBtn, { backgroundColor: T.accent, opacity: !text.trim() && !target?.note ? 0.5 : 1 }]}
              accessibilityRole="button"
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveLabel}>{t('save')}</Text>}
            </Touchable>
          </View>
        </Touchable>
      </Touchable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', paddingTop: 90, paddingHorizontal: 16 },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 12 },
  title: { fontSize: 17, fontWeight: '700' },
  arabic: { fontSize: 18, fontFamily: FONTS.quran, textAlign: 'right', lineHeight: 34 },
  input: { minHeight: 120, maxHeight: 220, borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textBtn: { paddingHorizontal: 12, paddingVertical: 10 },
  textBtnLabel: { fontSize: 14, fontWeight: '600' },
  saveBtn: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10, minWidth: 90, alignItems: 'center' },
  saveLabel: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
