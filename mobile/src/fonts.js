// App typefaces, bundled with the app (all SIL Open Font License):
//   Amiri Quran — the Quranic text; Amiri — other Arabic; Cormorant Garamond — Latin titles.
// Custom fonts can't be synthesised bold/italic reliably on Android, so each
// face gets its own family name and styles pick the face instead of fontStyle.
import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran';
import { Amiri_400Regular, Amiri_700Bold } from '@expo-google-fonts/amiri';
import {
  CormorantGaramond_500Medium,
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold,
} from '@expo-google-fonts/cormorant-garamond';

export const FONT_FILES = {
  AmiriQuran: AmiriQuran_400Regular,
  Amiri: Amiri_400Regular,
  'Amiri-Bold': Amiri_700Bold,
  Cormorant: CormorantGaramond_500Medium,
  'Cormorant-Italic': CormorantGaramond_500Medium_Italic,
  'Cormorant-SemiBold': CormorantGaramond_600SemiBold,
};

/**
 * The files to load for the app language. Cormorant has no Arabic: Android
 * then draws Arabic titles in a fallback face but measures them with the
 * italic Latin one, and their first letters are cut off (الفجر read as
 * لفجر). In Arabic, the italic title face is Amiri. Read at start-up: a
 * change of language takes effect when the app is opened again.
 */
export const fontFilesFor = (lang) => (lang === 'ar' ? { ...FONT_FILES, 'Cormorant-Italic': Amiri_400Regular } : FONT_FILES);

export const FONTS = {
  quran: 'AmiriQuran',
  arabic: 'Amiri',
  arabicBold: 'Amiri-Bold',
  serif: 'Cormorant',
  serifItalic: 'Cormorant-Italic',
  serifSemiBold: 'Cormorant-SemiBold',
};
