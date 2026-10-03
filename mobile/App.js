import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

// Theme & Screens
import { THEMES } from './src/theme';
import { useFonts } from 'expo-font';
import { FONT_FILES } from './src/fonts';
import ErrorBoundary from './src/components/ErrorBoundary';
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
import MushafScreen from './src/screens/MushafScreen';
import KhatmScreen from './src/screens/KhatmScreen';
import ShareVerseScreen from './src/screens/ShareVerseScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import AssignmentReportScreen from './src/screens/AssignmentReportScreen';
import KidsProfilesScreen from './src/screens/kids/KidsProfilesScreen';
import KidsHomeScreen from './src/screens/kids/KidsHomeScreen';
import KidsLessonScreen from './src/screens/kids/KidsLessonScreen';
import { KidsModeProvider, useKidsMode } from './src/kids/KidsModeContext';
import { useWidgetSync } from './src/widgets';
import { api } from './src/api';





import { AudioProvider } from './src/context/AudioContext';
import { LanguageProvider, useLanguage } from './src/context/LanguageContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import AudioPlayerBar from './src/components/AudioPlayerBar'; // sets RTL behaviour before the first render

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
  contentStyle: { backgroundColor: T.page },
  ...extra,
});

// Tab icon that springs up when its tab becomes active.
function TabIcon({ name, focused, color, size }) {
  const scale = useSharedValue(focused ? 1.12 : 1);
  useEffect(() => {
    scale.value = withSpring(focused ? 1.12 : 1, { damping: 12, stiffness: 220 });
  }, [focused]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: (scale.value - 1) * -12 }],
  }));
  return (
    <Animated.View style={style}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  );
}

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

function AzkarStack({ T }) {
  return (
    <Stack.Navigator screenOptions={stackOptions(T)}>
      <Stack.Screen name="AzkarList">
        {(props) => <AzkarScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="DhikrReader">
        {(props) => <DhikrReaderScreen {...props} T={T} />}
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
      <Stack.Screen name="Qibla">
        {(props) => <QiblaScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="Prayers">
        {(props) => <PrayerTimesScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="Saved">
        {(props) => <FavoritesScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="Privacy">
        {(props) => <PrivacyScreen {...props} T={T} />}
      </Stack.Screen>
      <Stack.Screen name="BlockedUsers">
        {(props) => <BlockedUsersScreen {...props} T={T} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

function MainTabs({ T, themeKey, setThemeKey }) {
  const { t } = useLanguage();
  const { logout } = useAuth();

  return (
    <Tab.Navigator
      screenListeners={{ tabPress: () => { Haptics.selectionAsync().catch(() => {}); } }}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;
          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'Quran') iconName = focused ? 'book' : 'book-outline';
          else if (route.name === 'Azkar') iconName = focused ? 'heart' : 'heart-outline';
          else if (route.name === 'Tasbih') iconName = focused ? 'disc' : 'disc-outline';
          else if (route.name === 'Qibla') iconName = focused ? 'compass' : 'compass-outline';
          else if (route.name === 'Planner') iconName = focused ? 'calendar' : 'calendar-outline';
          else if (route.name === 'Settings') iconName = focused ? 'settings' : 'settings-outline';
          return <TabIcon name={iconName} focused={focused} color={color} size={size} />;
        },
        animation: 'fade',
        sceneStyle: { backgroundColor: T.page },
        tabBarActiveTintColor: T.accent,
        tabBarInactiveTintColor: T.muted,
        tabBarStyle: {
          backgroundColor: T.page,
          borderTopColor: T.hairline,
          height: 85,
          paddingBottom: 25,
          paddingTop: 10,
        },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Home" options={{ tabBarLabel: t('home') }}>
        {(props) => <HomeScreen {...props} T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Quran" options={{ tabBarLabel: t('quran') }}>
        {() => <QuranStack T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Azkar" options={{ tabBarLabel: t('azkar') }}>
        {() => <AzkarStack T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Tasbih" options={{ tabBarLabel: t('tasbih') }}>
        {(props) => <TasbihScreen {...props} T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Planner" options={{ tabBarLabel: t('planner') }}>
        {(props) => <PlannerScreen {...props} T={T} />}
      </Tab.Screen>
      <Tab.Screen name="Settings" options={{ tabBarLabel: t('settings') }}>
        {() => <MoreStack T={T} themeKey={themeKey} setThemeKey={setThemeKey} setIsAuthed={(val) => !val && logout()} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function NavigationRoot() {
  const [themeKey, setThemeKey] = useState('emerald');
  const [showSplash, setShowSplash] = useState(true);
  const { isAuthed, loading, login } = useAuth();
  const { activeKid, ready: kidsReady } = useKidsMode();
  const { lang } = useLanguage();
  useWidgetSync(api, lang, isAuthed);
  const T = THEMES[themeKey];

  if (showSplash || loading || !kidsReady) {
    return <SplashScreen T={T} onDone={() => setShowSplash(false)} />;
  }

  // Kids mode: only the kids screens exist, so a child can't reach the rest of
  // the app. Leaving goes through the parent gate on the kids home screen.
  if (isAuthed && activeKid) {
    return (
      <NavigationContainer key="kids">
        <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade_from_bottom' }}>
          <Stack.Screen name="KidsHome" component={KidsHomeScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="KidsLesson" component={KidsLessonScreen} options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer key="main">
      <Stack.Navigator screenOptions={stackOptions(T, { animation: 'fade' })}>
        {!isAuthed ? (
          <>
            <Stack.Screen name="Login">
              {(props) => <LoginScreen {...props} T={T} onAuthed={login} />}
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
          <Stack.Screen name="MainApp">
            {() => (
              <View style={{ flex: 1 }}>
                <Stack.Navigator screenOptions={stackOptions(T)}>
                  <Stack.Screen name="Tabs">
                    {(props) => <MainTabs {...props} T={T} themeKey={themeKey} setThemeKey={setThemeKey} />}
                  </Stack.Screen>
                  <Stack.Screen name="Search" options={{ animation: 'fade_from_bottom' }}>
                    {(props) => <SearchScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Garden">
                    {(props) => <GardenScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Compass">
                    {(props) => <CompassScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="ARQibla">
                    {(props) => <ARQiblaScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Profile">
                    {(props) => <ProfileScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Journey">
                    {(props) => <JourneyScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Circles">
                    {(props) => <CirclesScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="CircleDetail">
                    {(props) => <CircleDetailScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="PublicJourney">
                    {(props) => <PublicJourneyScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="MonthlyRecap" options={{ animation: 'fade_from_bottom' }}>
                    {(props) => <MonthlyRecapScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="AudioStats">
                    {(props) => <AudioStatsScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Planner">
                    {(props) => <PlannerScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Alphabet">
                    {(props) => <AlphabetScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="AlphabetExercise" options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical' }}>
                    {(props) => <AlphabetExerciseScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Mushaf">
                    {(props) => <MushafScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="ShareVerse" options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical' }}>
                    {(props) => <ShareVerseScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="AssignmentReport">
                    {(props) => <AssignmentReportScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Calendar">
                    {(props) => <CalendarScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Khatm">
                    {(props) => <KhatmScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="KidsProfiles">
                    {(props) => <KidsProfilesScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Path">
                    {(props) => <PathScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Leagues" options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical' }}>
                    {(props) => <LeaguesScreen {...props} T={T} />}
                  </Stack.Screen>
                  <Stack.Screen name="Recitation" options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical', gestureEnabled: false }}>
                    {(props) => <RecitationScreen {...props} T={T} />}
                  </Stack.Screen>
                </Stack.Navigator>
                <AudioPlayerBar T={T} />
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
  const [fontsLoaded] = useFonts(FONT_FILES);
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
