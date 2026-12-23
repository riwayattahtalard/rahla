import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { reportError } from '../crash';
import { LanguageContext } from '../context/LanguageContext';
import { translations } from '../locales';

// Catches rendering errors: reports them and shows a calm fallback with a
// retry instead of a blank screen.
export default class ErrorBoundary extends React.Component {
  static contextType = LanguageContext;
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    reportError(error, { context: { kind: 'render', component_stack: (info?.componentStack || '').slice(0, 1500) } });
  }

  render() {
    if (!this.state.error) return this.props.children;
    // The context's t() may be what broke: read the strings directly.
    const strings = translations[this.context?.lang] || translations.en;
    const t = (key) => strings[key] || translations.en[key];
    return (
      <View style={styles.wrap}>
        <Text style={styles.ar}>سُبْحَانَ اللَّهِ</Text>
        <Text style={styles.title}>{t('crash_title')}</Text>
        <Text style={styles.body}>{t('crash_body')}</Text>
        <Pressable onPress={() => this.setState({ error: null })} style={styles.btn} accessibilityRole="button">
          <Text style={styles.btnText}>{t('crash_retry')}</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#0A120F', alignItems: 'center', justifyContent: 'center', padding: 30 },
  ar: { color: '#E6C17A', fontSize: 26, marginBottom: 16 },
  title: { color: '#F1F1F1', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  body: { color: '#8A9A93', fontSize: 14, textAlign: 'center', marginTop: 10, lineHeight: 20 },
  btn: { marginTop: 24, backgroundColor: '#E6C17A', borderRadius: 14, paddingHorizontal: 24, paddingVertical: 12 },
  btnText: { color: '#0A120F', fontWeight: '800' },
});
