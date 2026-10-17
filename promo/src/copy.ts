// Every on-screen string, per language. Headlines match the store screenshots
// (store/android/screenshots) and listing (store/android/listing.md).
// Quran text and translations come verbatim from the app's database.

export type Lang = "fr";

export const VERSES = {
  nas1: {
    words: ["قُلۡ", "أَعُوذُ", "بِرَبِّ", "ٱلنَّاسِ"],
    fr: "Dis : « Je cherche refuge auprès du Seigneur des hommes,",
  },
  ikhlas1: {
    text: "قُلۡ هُوَ ٱللَّهُ أَحَدٌ",
    fr: "Dis : « Il est Allah, l’Un.",
  },
  fatiha: [
    "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ",
    "ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ",
    "ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ",
    "مَٰلِكِ يَوۡمِ ٱلدِّينِ",
  ],
};

export const COPY = {
  fr: {
    hook: { a: "Récite.", b: "Rahla écoute.", reciter: "Récitation : Mishary Rashid Alafasy" },
    logo: { slogan: "Ton voyage dans le Coran", verbs: "Lire · Écouter · Réciter · Mémoriser" },
    path: {
      kicker: "Le chemin",
      title: "Un pas après",
      em: "l’autre",
      sub: "159 leçons, d’Al-Fatiha à Juz’ ’Amma",
      league: "Palmier",
      units: [
        { ar: "الفاتحة", tr: "Al-Fatiha (1–4)" },
        { ar: "الفاتحة", tr: "Al-Fatiha (5–7)" },
        { ar: "الإخلاص", tr: "Al-Ikhlas" },
        { ar: "الفلق", tr: "Al-Falaq" },
        { ar: "الناس", tr: "An-Nas" },
      ],
      gate: "Défi",
      xp: "+15 XP",
    },
    memorise: {
      kicker: "Mémorisation",
      title: "Retenu",
      em: "pour de bon",
      sub: "Chaque verset revient juste avant l’oubli.",
      memory: "Mémoire",
      forget: "Oubli",
      today: "Appris",
      reviews: ["J+1", "J+3", "J+7", "J+21"],
      mastery: "Maîtrise",
    },
    consistency: {
      kicker: "Ligues",
      title: "La constance,",
      em: "pas la compétition",
      yourLeague: "Ta ligue",
      leagues: ["Graine", "Pousse", "Palmier"],
      week: ["L", "M", "M", "J", "V", "S", "D"],
      goal: "Objectif atteint cette semaine",
      streak: "jours d’affilée",
    },
    everyday: {
      kicker: "Chaque jour",
      title: "Ta pratique,",
      em: "au quotidien",
      prayer: "Prochaine prière",
      prayerIn: "dans 8 h 35",
      qibla: "Qibla",
      azkar: "Azkar du matin",
      mushaf: "Mushaf",
      mushafSub: "114 sourates",
      khatm: "Plan de khatm",
      khatmDay: "Jour",
      kids: "Rahla Kids",
    },
    promise: {
      lines: ["Gratuit.", "Sans publicité.", "Sans pistage."],
      sub: "Tes données restent sur ton téléphone.",
    },
    cta: { store: "Bientôt sur Google Play" },
  },
} as const;
