// Opening content from any screen. The reader screens live in nested
// navigators (root stack → tabs → stacks), and React Navigation 7 only reaches
// a nested screen through its parents: name the whole path once, here.

/** The Quran reader. params: { n, juz?, title?, startAyah? } */
export const openReader = (navigation, params) =>
  navigation.navigate('Tabs', { screen: 'Quran', params: { screen: 'QuranReader', params } });

/** A list of adhkar. params: { id, title, items, lastIndex? } */
export const openDhikr = (navigation, params) =>
  navigation.navigate('Tabs', { screen: 'Azkar', params: { screen: 'DhikrReader', params } });
