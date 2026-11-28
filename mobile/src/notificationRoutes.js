// Where a tapped notification leads (pure: unit-tested). Routes are names of
// the main stack (App.js): a root screen, or 'Tabs' with the tab to open.
export function routeForNotification(data) {
  switch (data?.type) {
    case 'prayer':
      // The prayer has begun: the screen can offer the whole adhan.
      return data.prayer
        ? ['Tabs', { screen: 'Prayer', params: { adhan: data.prayer, at: data.at } }]
        : ['Tabs', { screen: 'Prayer' }];
    case 'before':
    case 'jumuah':
      return ['Tabs', { screen: 'Prayer' }];
    case 'kahf':
      return ['Tabs', { screen: 'Quran', params: { screen: 'QuranReader', initial: false, params: { n: 18 } } }];
    case 'azkar':
      return data.id ? ['DhikrReader', { id: data.id, title: data.title }] : ['Azkar'];
    case 'review':
    case 'streak':
      return ['Tabs', { screen: 'Path' }];
    case 'khatm':
      return ['Khatm'];
    case 'suhoor':
    case 'iftar':
      return ['Ramadan'];
    case 'announcement':
      return ['Tabs', { screen: 'Home' }];
    case 'circle':
      return ['Circles'];
    case 'kids':
      return ['KidsProfiles'];
    case 'badge':
      return ['Journey'];
    default:
      return null;
  }
}
