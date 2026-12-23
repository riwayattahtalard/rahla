import React, { useState, useEffect } from 'react';
import { AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

// Theme & Screens
import { THEMES } from './src/theme';
import * as Font from 'expo-font';
import { fontFilesFor } from './src/fonts';
import ErrorBoundary from './src/components/ErrorBoundary';
import { useNotificationRouting } from './src/useNotificationRouting';
import { noteAppOpened } from './src/review';
import { logAppOpenOnce } from './src/appOpen';
import { initCrashReporting } from './src/crash';
import './src/rtl';
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import HomeScreen from './src/screens/HomeScreen';
import QuranScreen from './src/screens/QuranScreen';
import QuranReaderScreen from './src/screens/QuranReaderScreen';
import AzkarScreen from './src/screens/AzkarScreen';
import DhikrReaderScreen from './src/screens/DhikrReaderScreen';
import TasbihScreen from './src/screens/TasbihScreen';
import NamesScreen from './src/screens/NamesScreen';
import StoriesScreen from './src/screens/stories/StoriesScreen';
import HadithsScreen from './src/screens/hadith/HadithsScreen';
import HadithCollectionScreen from './src/screens/hadith/HadithCollectionScreen';
import StoryScreen from './src/screens/stories/StoryScreen';
import StoryChapterScreen from './src/screens/stories/StoryChapterScreen';
import ZakatScreen from './src/screens/ZakatScreen';
import QiblaScreen from './src/screens/QiblaScreen';
import PrayerTimesScreen from './src/screens/PrayerTimesScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SearchScreen from './src/screens/SearchScreen';
import JourneyScreen from './src/screens/JourneyScreen';
import CirclesScreen from './src/screens/CirclesScreen';
import CircleDetailScreen from './src/screens/CircleDetailScreen';
import PublicJourneyScreen from './src/screens/PublicJourneyScreen';
import MonthlyRecapScreen from './src/screens/MonthlyRecapScreen';
import AudioStatsScreen from './src/screens/AudioStatsScreen';
import { GardenScreen, CompassScreen } from './src/screens/InnovationScreens';
import ARQiblaScreen from './src/screens/ARQiblaScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import PlannerScreen from './src/screens/PlannerScreen';
import AlphabetScreen from './src/screens/AlphabetScreen';
import AlphabetExerciseScreen from './src/screens/AlphabetExerciseScreen';
import PathScreen from './src/screens/path/PathScreen';
import LeaguesScreen from './src/screens/path/LeaguesScreen';
import RecitationScreen from './src/screens/learn/RecitationScreen';
import PrivacyScreen from './src/screens/PrivacyScreen';
import BlockedUsersScreen from './src/screens/BlockedUsersScreen';
import DevicesScreen from './src/screens/DevicesScreen';
import OfflineScreen from './src/screens/OfflineScreen';
import OfflineBanner from './src/components/OfflineBanner';
import MushafScreen from './src/screens/MushafScreen';
import KhatmScreen from './src/screens/KhatmScreen';
import ShareVerseScreen from './src/screens/ShareVerseScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import RamadanScreen from './src/screens/RamadanScreen';
import AssignmentReportScreen from './src/screens/AssignmentReportScreen';
import KidsProfilesScreen from './src/screens/kids/KidsProfilesScreen';
import KidsHomeScreen from './src/screens/kids/KidsHomeScreen';
import KidsLessonScreen from './src/screens/kids/KidsLessonScreen';
import { KidsModeProvider, useKidsMode } from './src/kids/KidsModeContext';
import { useWidgetSync } from './src/widgets';
import { syncSeason } from './src/season/sync';
import { registerSeasonTask } from './src/backgroundTask';
import { api } from './src/api';

import { AudioProvider } from './src/context/AudioContext';
import { LanguageProvider, useLanguage } from './src/context/LanguageContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import AudioPlayerBar from './src/components/AudioPlayerBar'; // sets RTL behaviour before the first render
import AccountGate from './src/components/AccountGate';
import { linking } from './src/navigation/deepLinks';
import { RAIL, WEB_COLUMN, isWeb, useWideWeb } from './src/web/layout';
import { CacheManager } from './src/utils/CacheManager';
import { startSync } from './src/offline/sync';

// What is downloaded for offline use, known before the first sound plays.
CacheManager.init();
startSync();

// Installed at module load so even startup errors are reported.
initCrashReporting();

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Shared native-stack options: themed background (no white flash between screens)
// and a consistent slide + swipe-back on both platforms.
const stackOptions = (T, extra = {}) => ({
  headerShown: false,
  animation: 'slide_from_right',
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
  contentStyle: { backgroundColor: T.page, ...WEB_COLUMN },
  ...extra,
});

// The browser tab shows the app's name; screens have no titles of their own.
const DOCUMENT_TITLE = { formatter: () => 'Rahla — رحلة' };
// Around the centred column the window shows the page colour, not React
// Navigation's default light grey.
const navTheme = (T) => (isWeb ? { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: T.page } } : undefined);

// Tab icon that springs up when its tab becomes active.
function TabIcon({ name, focused, color, size }) {
  const scale = useSharedValue(focused ? 1.12 : 1);
  useEffect(() => {
    scale.value = withSpring(focused ? 1.12 : 1, { damping: 12, stiffness: 220 });
  }, [focused, scale]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: (scale.value - 1) * -12 }],
  }));
  return (
    <Animated.View style={style}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  );
}

// A screen that keeps personal data: guests see an invitation to sign up.
// Cached per screen and theme so each keeps one identity (a new component
// type on every render would remount the screen and lose its state).
const gatedCache = new Map();
const gated = (Screen, T) => {
  if (!gatedCache.has(Screen)) gatedCache.set(Screen, new Map());
  const byTheme = gatedCache.get(Screen);
  if (!byTheme.has(T)) {
    byTheme.set(T, function GatedScreen(props) {
      return (
        <AccountGate T={T} navigation={props.navigation}>
          <Screen {...props} T={T} />
        </AccountGate>
      );
    });
  }
  return byTheme.get(T);
};

function QuranStack({ T }) {
  return (
    <Stack.Navigator screenOptions={stackOptions(T)}>
      <Stack.Screen name="QuranList">
        {(props) => <QuranScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="QuranReader">
        {(props) => <QuranReaderScreen {...props} T={T} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

function MoreStack({ T, themeKey, setThemeKey, setIsAuthed }) {
  return (
    <Stack.Navigator screenOptions={stackOptions(T)}>
      <Stack.Screen name="SettingsMain">
        {(props) => <SettingsScreen {...props} T={T} themeKey={themeKey} setThemeKey={setThemeKey} setIsAuthed={setIsAuthed} />}
      </Stack.Screen>
      <Stack.Screen name="Privacy">
        {(props) => <PrivacyScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="BlockedUsers" component={gated(BlockedUsersScreen, T)} />
      <Stack.Screen name="Devices" component={gated(DevicesScreen, T)} />
    </Stack.Navigator>
  );
}

// Five tabs, the daily essentials: the Quran, the learning Path (the heart of
// Rahla), prayer times. Azkar, tasbih and Qibla open from Home and More.
const TAB_ICONS = {
  Home: ['home', 'home-outline'],
  Quran: ['book', 'book-outline'],
  Path: ['map', 'map-outline'],
  Prayer: ['time', 'time-outline'],
  More: ['grid', 'grid-outline'],
};

function MainTabs({ T, themeKey, setThemeKey }) {
  const { t } = useLanguage();
  const { logout } = useAuth();
  // Room for the system navigation bar (gesture bar or 3 buttons), which
  // Android draws over the app since edge-to-edge.
  const insets = useSafeAreaInsets();
  const wide = useWideWeb();

  return (
    <Tab.Navigator
      screenListeners={{ tabPress: () => { Haptics.selectionAsync().catch(() => {}); } }}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => (
          <TabIcon name={TAB_ICONS[route.name][focused ? 0 : 1]} focused={focused} color={color} size={size} />
        ),
        animation: 'fade',
        sceneStyle: { backgroundColor: T.page, ...WEB_COLUMN },
        tabBarActiveTintColor: T.accent,
        tabBarInactiveTintColor: T.muted,
        ...(wide ? {
          tabBarPosition: 'left',
          tabBarVariant: 'material',
          tabBarLabelPosition: 'below-icon',
          tabBarStyle: { backgroundColor: T.page, borderRightColor: T.hairline, width: RAIL, paddingTop: 24 },
        } : {
          tabBarStyle: {
            backgroundColor: T.page,
            borderTopColor: T.hairline,
            height: (isWeb ? 70 : 62) + insets.bottom, // web text sits lower: room for the labels
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 8,
          },
        }),
        headerShown: false,
      })}
    >
      <Tab.Screen name="Home" options={{ tabBarLabel: t('home') }}>
        {(props) => <HomeScreen {...props} T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Quran" options={{ tabBarLabel: t('quran') }}>
        {() => <QuranStack T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Path" options={{ tabBarLabel: t('tab_path') }} component={gated(PathScreen, T)} />
      <Tab.Screen name="Prayer" options={{ tabBarLabel: t('tab_prayer') }}>
        {(props) => <PrayerTimesScreen {...props} T={T} />}
      </Tab.Screen>
      <Tab.Screen name="More" options={{ tabBarLabel: t('tab_more') }}>
        {() => <MoreStack T={T} themeKey={themeKey} setThemeKey={setThemeKey} setIsAuthed={(val) => !val && logout()} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// Screens above the tabs, reachable from anywhere. Those that keep personal
// data are gated for guests.
const ROOT_SCREENS = [
  ['Search', SearchScreen, { animation: 'fade_from_bottom' }],
  ['Azkar', AzkarScreen],
  ['DhikrReader', DhikrReaderScreen],
  ['Tasbih', TasbihScreen],
  ['Names', NamesScreen],
  ['Stories', StoriesScreen],
  ['Hadiths', HadithsScreen],
  ['Offline', OfflineScreen],
  ['HadithCollection', HadithCollectionScreen],
  ['Story', StoryScreen],
  ['StoryChapter', StoryChapterScreen],
  ['Zakat', ZakatScreen],
  ['Qibla', QiblaScreen],
  ['ARQibla', ARQiblaScreen],
  ['Mushaf', MushafScreen],
  ['ShareVerse', ShareVerseScreen, { animation: 'slide_from_bottom', gestureDirection: 'vertical' }],
  ['Calendar', CalendarScreen],
  ['Ramadan', RamadanScreen],
  ['Saved', FavoritesScreen, null, true],
  ['Garden', GardenScreen, null, true],
  ['Compass', CompassScreen, null, true],
  ['Profile', ProfileScreen, null, true],
  ['Journey', JourneyScreen, null, true],
  ['Circles', CirclesScreen, null, true],
  ['CircleDetail', CircleDetailScreen, null, true],
  ['PublicJourney', PublicJourneyScreen, null, true],
  ['MonthlyRecap', MonthlyRecapScreen, { animation: 'fade_from_bottom' }, true],
  ['AudioStats', AudioStatsScreen, null, true],
  ['Planner', PlannerScreen, null, true],
  ['Alphabet', AlphabetScreen, null, true],
  ['AlphabetExercise', AlphabetExerciseScreen, { animation: 'slide_from_bottom', gestureDirection: 'vertical' }, true],
  ['AssignmentReport', AssignmentReportScreen, null, true],
  ['Khatm', KhatmScreen, null, true],
  ['KidsProfiles', KidsProfilesScreen, null, true],
  ['Leagues', LeaguesScreen, { animation: 'slide_from_bottom', gestureDirection: 'vertical' }, true],
  ['Recitation', RecitationScreen, { animation: 'slide_from_bottom', gestureDirection: 'vertical', gestureEnabled: false }, true],
];

function NavigationRoot() {
  // The theme is a preference of the phone: kept across launches.
  const [themeKey, setThemeKeyState] = useState('emerald');
  useEffect(() => {
    SecureStore.getItemAsync('themeKey').then((k) => { if (k && THEMES[k]) setThemeKeyState(k); }).catch(() => {});
  }, []);
  const setThemeKey = (k) => {
    setThemeKeyState(k);
    SecureStore.setItemAsync('themeKey', k).catch(() => {});
  };

  // Days the app is used: one of the conditions to ask for a store review.
  useEffect(() => { noteAppOpened(); }, []);

  // The welcome screen (with its "Begin" button) only on the very first
  // launch; afterwards the app opens straight away.
  const [introSeen, setIntroSeen] = useState(null);
  useEffect(() => {
    SecureStore.getItemAsync('introSeen').then((v) => setIntroSeen(v === '1')).catch(() => setIntroSeen(false));
  }, []);
  const finishIntro = () => {
    setIntroSeen(true);
    SecureStore.setItemAsync('introSeen', '1').catch(() => {});
  };

  const { isAuthed, isGuest, authStart, loading, login, continueAsGuest } = useAuth();
  const { activeKid, ready: kidsReady } = useKidsMode();
  const { lang } = useLanguage();
  useWidgetSync(api, lang, isAuthed);
  // The country's calendar and the announcements: now, on every return to the
  // foreground, and in the background (registered once).
  useEffect(() => {
    registerSeasonTask();
    syncSeason(api, lang);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') syncSeason(api, lang); });
    return () => sub.remove();
  }, [lang]);
  // Signed in: "the app was opened today", once a day (retention stats).
  useEffect(() => {
    if (!isAuthed) return undefined;
    logAppOpenOnce();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') logAppOpenOnce(); });
    return () => sub.remove();
  }, [isAuthed]);
  const T = THEMES[themeKey];
  // Tapped notifications open their screen (prayer times, Al-Kahf, azkar…).
  const navigationRef = useNavigationContainerRef();
  useNotificationRouting(navigationRef, !!introSeen && !loading && kidsReady && !activeKid && (isAuthed || isGuest));

  if (introSeen === null || loading || !kidsReady) {
    return <View style={{ flex: 1, backgroundColor: T.page }} />;
  }
  if (!introSeen) {
    return <SplashScreen T={T} onDone={finishIntro} />;
  }

  // Kids mode: only the kids screens exist, so a child can't reach the rest of
  // the app. Leaving goes through the parent gate on the kids home screen.
  if (isAuthed && activeKid) {
    return (
      <NavigationContainer key="kids" documentTitle={DOCUMENT_TITLE} theme={navTheme(T)}>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }}>
          <Stack.Screen name="KidsHome" component={KidsHomeScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="KidsLesson" component={KidsLessonScreen} options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} key={isAuthed || isGuest ? 'main' : `auth-${authStart}`}
      linking={linking} documentTitle={DOCUMENT_TITLE} theme={navTheme(T)}>
      <Stack.Navigator screenOptions={stackOptions(T, { animation: 'fade' })} initialRouteName={isAuthed || isGuest ? 'MainApp' : authStart}>
        {!isAuthed && !isGuest ? (
          <>
            <Stack.Screen name="Login">
              {(props) => <LoginScreen {...props} T={T} onAuthed={login} onGuest={continueAsGuest} />}
            </Stack.Screen>
            <Stack.Screen name="Register">
              {(props) => <RegisterScreen {...props} T={T} onAuthed={login} />}
            </Stack.Screen>
            <Stack.Screen name="ForgotPassword">
              {(props) => <ForgotPasswordScreen {...props} T={T} />}
            </Stack.Screen>
            <Stack.Screen name="Privacy">
              {(props) => <PrivacyScreen {...props} T={T} />}
            </Stack.Screen>
          </>
        ) : (
          <Stack.Screen name="MainApp" options={{ contentStyle: { backgroundColor: T.page } }}>
            {() => (
              <View style={{ flex: 1 }}>
                <Stack.Navigator screenOptions={stackOptions(T)}>
                  <Stack.Screen name="Tabs" options={{ contentStyle: { backgroundColor: T.page } }}>
                    {(props) => <MainTabs {...props} T={T} themeKey={themeKey} setThemeKey={setThemeKey} />}
                  </Stack.Screen>
                  {ROOT_SCREENS.map(([name, Screen, options, needsAccount]) => (
                    <Stack.Screen key={name} name={name} options={options || undefined}
                      component={needsAccount ? gated(Screen, T) : undefined}>
                      {needsAccount ? undefined : (props) => <Screen {...props} T={T} />}
                    </Stack.Screen>
                  ))}
                </Stack.Navigator>
                <AudioPlayerBar T={T} />
                <OfflineBanner T={T} />
              </View>
            )}
          </Stack.Screen>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  // Bundled typefaces (Amiri Quran, Amiri, Cormorant). Render nothing but the
  // theme background for the split second they take to load.
  // The files depend on the saved language (fonts.js fontFilesFor).
  const [fontsLoaded, setFontsLoaded] = useState(false);
  useEffect(() => {
    SecureStore.getItemAsync('userLang').catch(() => null)
      .then((lang) => Font.loadAsync(fontFilesFor(lang)))
      .catch(() => {})
      .finally(() => setFontsLoaded(true));
  }, []);
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: THEMES.emerald.page }} />;

  return (
    <LanguageProvider>
      <AuthProvider>
        <KidsModeProvider>
          <AudioProvider>
            <ErrorBoundary>
              <NavigationRoot />
            </ErrorBoundary>
          </AudioProvider>
        </KidsModeProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
