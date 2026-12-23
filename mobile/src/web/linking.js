// Web build: one URL per screen, so the browser's back/forward buttons work and
// a page can be reloaded or bookmarked. The phone uses the same paths for its
// links (src/navigation/deepLinks.js).
import { getStateFromPath as defaultGetStateFromPath } from '@react-navigation/native';

// Params that arrive as text in a URL but are numbers in the app.
const num = (v) => (v === undefined || v === '' ? undefined : Number(v));
const NUMERIC = { n: num, juz: num, startAyah: num, page: num, index: num, lastIndex: num };

// Screens opened with an object (an ayah, a lesson…) that a URL can't carry.
// Their params are left out of the URL; after a reload they open their parent.
const omit = () => undefined;
const TRANSIENT = {
  'share-verse': '/',
  'alphabet/exercise': '/alphabet',
  recite: '/path',
};

const root = (path, extra = {}) => ({ path, parse: NUMERIC, ...extra });

export const webLinking = {
  prefixes: [],
  config: {
    screens: {
      Login: 'login',
      Register: 'register',
      ForgotPassword: 'forgot-password',
      MainApp: {
        path: '',
        screens: {
          Tabs: {
            path: '',
            screens: {
              Home: '',
              Quran: {
                path: 'quran',
                screens: {
                  QuranList: '',
                  QuranReader: { path: 'surah/:n', parse: NUMERIC, stringify: { title: omit } },
                },
              },
              Path: 'path',
              Prayer: 'prayer',
              More: {
                path: 'more',
                screens: {
                  SettingsMain: '',
                  Privacy: 'privacy',
                  BlockedUsers: 'blocked',
                  Devices: 'devices',
                },
              },
            },
          },
          Search: root('search'),
          Azkar: root('azkar'),
          DhikrReader: root('azkar/read', { stringify: { items: omit, title: omit } }),
          Tasbih: root('tasbih'),
          Names: root('names'),
          Stories: root('stories'),
          Hadiths: root('hadiths'),
          Offline: root('offline'),
          HadithCollection: root('hadiths/:slug', { stringify: { title: omit } }),
          Story: root('stories/:slug', { stringify: { name: omit } }),
          StoryChapter: root('stories/:slug/:index'),
          Zakat: root('zakat'),
          Qibla: root('qibla'),
          ARQibla: root('qibla/ar'),
          Mushaf: root('mushaf', { stringify: { khatm: omit } }),
          ShareVerse: root('share-verse', { stringify: { ayah: omit } }),
          Calendar: root('calendar'),
          Ramadan: root('ramadan'),
          Saved: root('saved'),
          Garden: root('garden'),
          Compass: root('compass'),
          Profile: root('profile'),
          Journey: root('journey'),
          Circles: root('circles'),
          CircleDetail: root('circles/:id'),
          PublicJourney: root('u/:userID'),
          MonthlyRecap: root('recap/:month?'),
          AudioStats: root('audio-stats'),
          Planner: root('planner'),
          Alphabet: root('alphabet'),
          AlphabetExercise: root('alphabet/exercise', { stringify: { lesson: omit } }),
          AssignmentReport: root('circles/:circleId/assignments/:assignmentId'),
          Khatm: root('khatm'),
          KidsProfiles: root('kids'),
          Leagues: root('leagues'),
          Recitation: root('recite', { stringify: { lesson: omit, steps: omit, reviewItems: omit, practice: omit, challenge: omit } }),
        },
      },
      Privacy: 'privacy',
    },
  },
  getStateFromPath(path, options) {
    const bare = path.replace(/^\/+/, '').split('?')[0].replace(/\/+$/, '');
    const fallback = TRANSIENT[bare];
    return defaultGetStateFromPath(fallback ?? path, options);
  },
};
