// The 99 Names of Allah (al-Asmā' al-Ḥusnā), in the order most often recited
// (from the narration of at-Tirmidhī, with al-Aḥad). Pure data and helpers:
// unit-tested, no React Native imports.
// Each entry: [arabic, transliteration, english, french].
const NAMES = [
  ['الرَّحْمَٰنُ', 'Ar-Raḥmān', 'The Most Gracious', 'Le Tout Miséricordieux'],
  ['الرَّحِيمُ', 'Ar-Raḥīm', 'The Most Merciful', 'Le Très Miséricordieux'],
  ['الْمَلِكُ', 'Al-Malik', 'The King', 'Le Souverain'],
  ['الْقُدُّوسُ', 'Al-Quddūs', 'The Most Holy', 'Le Saint, le Pur'],
  ['السَّلَامُ', 'As-Salām', 'The Source of Peace', 'La Paix'],
  ['الْمُؤْمِنُ', "Al-Mu'min", 'The Giver of Security', 'Celui qui accorde la sécurité'],
  ['الْمُهَيْمِنُ', 'Al-Muhaymin', 'The Guardian', 'Le Vigilant, le Préservateur'],
  ['الْعَزِيزُ', "Al-'Azīz", 'The Almighty', 'Le Tout-Puissant'],
  ['الْجَبَّارُ', 'Al-Jabbār', 'The Compeller', 'Le Contraignant'],
  ['الْمُتَكَبِّرُ', 'Al-Mutakabbir', 'The Supreme in Greatness', 'Le Suprême en grandeur'],
  ['الْخَالِقُ', 'Al-Khāliq', 'The Creator', 'Le Créateur'],
  ['الْبَارِئُ', "Al-Bāri'", 'The Maker', 'Celui qui donne l’existence'],
  ['الْمُصَوِّرُ', 'Al-Muṣawwir', 'The Fashioner', 'Celui qui donne forme'],
  ['الْغَفَّارُ', 'Al-Ghaffār', 'The Ever-Forgiving', 'Celui qui pardonne sans cesse'],
  ['الْقَهَّارُ', 'Al-Qahhār', 'The Subduer', 'Le Dominateur suprême'],
  ['الْوَهَّابُ', 'Al-Wahhāb', 'The Bestower', 'Le Donateur généreux'],
  ['الرَّزَّاقُ', 'Ar-Razzāq', 'The Provider', 'Le Pourvoyeur'],
  ['الْفَتَّاحُ', 'Al-Fattāḥ', 'The Opener', 'Celui qui ouvre et décide'],
  ['الْعَلِيمُ', "Al-'Alīm", 'The All-Knowing', 'L’Omniscient'],
  ['الْقَابِضُ', 'Al-Qābiḍ', 'The Withholder', 'Celui qui restreint'],
  ['الْبَاسِطُ', 'Al-Bāsiṭ', 'The Extender', 'Celui qui étend ses dons'],
  ['الْخَافِضُ', 'Al-Khāfiḍ', 'The Abaser', 'Celui qui abaisse'],
  ['الرَّافِعُ', "Ar-Rāfi'", 'The Exalter', 'Celui qui élève'],
  ['الْمُعِزُّ', "Al-Mu'izz", 'The Giver of Honour', 'Celui qui honore'],
  ['الْمُذِلُّ', 'Al-Mudhill', 'The Giver of Dishonour', 'Celui qui humilie'],
  ['السَّمِيعُ', "As-Samī'", 'The All-Hearing', 'Celui qui entend tout'],
  ['الْبَصِيرُ', 'Al-Baṣīr', 'The All-Seeing', 'Celui qui voit tout'],
  ['الْحَكَمُ', 'Al-Ḥakam', 'The Judge', 'L’Arbitre'],
  ['الْعَدْلُ', "Al-'Adl", 'The Just', 'Le Juste'],
  ['اللَّطِيفُ', 'Al-Laṭīf', 'The Subtle, the Kind', 'Le Subtil, le Bienveillant'],
  ['الْخَبِيرُ', 'Al-Khabīr', 'The All-Aware', 'Le Parfaitement Informé'],
  ['الْحَلِيمُ', 'Al-Ḥalīm', 'The Forbearing', 'Le Longanime'],
  ['الْعَظِيمُ', "Al-'Aẓīm", 'The Magnificent', 'L’Immense, le Magnifique'],
  ['الْغَفُورُ', 'Al-Ghafūr', 'The All-Forgiving', 'Le Pardonneur'],
  ['الشَّكُورُ', 'Ash-Shakūr', 'The Appreciative', 'Le Reconnaissant'],
  ['الْعَلِيُّ', "Al-'Aliyy", 'The Most High', 'Le Très-Haut'],
  ['الْكَبِيرُ', 'Al-Kabīr', 'The Most Great', 'Le Très-Grand'],
  ['الْحَفِيظُ', 'Al-Ḥafīẓ', 'The Preserver', 'Le Gardien'],
  ['الْمُقِيتُ', 'Al-Muqīt', 'The Nourisher', 'Le Nourricier'],
  ['الْحَسِيبُ', 'Al-Ḥasīb', 'The Reckoner', 'Celui qui suffit et qui compte'],
  ['الْجَلِيلُ', 'Al-Jalīl', 'The Majestic', 'Le Majestueux'],
  ['الْكَرِيمُ', 'Al-Karīm', 'The Generous', 'Le Généreux'],
  ['الرَّقِيبُ', 'Ar-Raqīb', 'The Watchful', 'L’Observateur'],
  ['الْمُجِيبُ', 'Al-Mujīb', 'The Responsive', 'Celui qui exauce'],
  ['الْوَاسِعُ', "Al-Wāsi'", 'The All-Encompassing', 'Le Vaste'],
  ['الْحَكِيمُ', 'Al-Ḥakīm', 'The All-Wise', 'Le Sage'],
  ['الْوَدُودُ', 'Al-Wadūd', 'The Most Loving', 'Le Bien-Aimant'],
  ['الْمَجِيدُ', 'Al-Majīd', 'The Glorious', 'Le Glorieux'],
  ['الْبَاعِثُ', "Al-Bā'ith", 'The Resurrector', 'Celui qui ressuscite'],
  ['الشَّهِيدُ', 'Ash-Shahīd', 'The Witness', 'Le Témoin'],
  ['الْحَقُّ', 'Al-Ḥaqq', 'The Truth', 'La Vérité'],
  ['الْوَكِيلُ', 'Al-Wakīl', 'The Trustee', 'Le Garant, en qui l’on se confie'],
  ['الْقَوِيُّ', 'Al-Qawiyy', 'The All-Strong', 'Le Fort'],
  ['الْمَتِينُ', 'Al-Matīn', 'The Firm', 'L’Inébranlable'],
  ['الْوَلِيُّ', 'Al-Waliyy', 'The Protecting Friend', 'Le Protecteur, l’Allié'],
  ['الْحَمِيدُ', 'Al-Ḥamīd', 'The Praiseworthy', 'Le Digne de louange'],
  ['الْمُحْصِي', 'Al-Muḥṣī', 'The Accounter', 'Celui qui dénombre tout'],
  ['الْمُبْدِئُ', "Al-Mubdi'", 'The Originator', 'Celui qui commence la création'],
  ['الْمُعِيدُ', "Al-Mu'īd", 'The Restorer', 'Celui qui la recommence'],
  ['الْمُحْيِي', 'Al-Muḥyī', 'The Giver of Life', 'Celui qui donne la vie'],
  ['الْمُمِيتُ', 'Al-Mumīt', 'The Giver of Death', 'Celui qui donne la mort'],
  ['الْحَيُّ', 'Al-Ḥayy', 'The Ever-Living', 'Le Vivant'],
  ['الْقَيُّومُ', 'Al-Qayyūm', 'The Self-Subsisting Sustainer', 'Celui qui subsiste par Lui-même'],
  ['الْوَاجِدُ', 'Al-Wājid', 'The Finder', 'Celui qui trouve tout'],
  ['الْمَاجِدُ', 'Al-Mājid', 'The Noble', 'L’Illustre'],
  ['الْوَاحِدُ', 'Al-Wāḥid', 'The One', 'L’Unique'],
  ['الْأَحَدُ', 'Al-Aḥad', 'The Only One', 'L’Un'],
  ['الصَّمَدُ', 'Aṣ-Ṣamad', 'The Eternal Refuge', 'Le Seul à être imploré'],
  ['الْقَادِرُ', 'Al-Qādir', 'The Able', 'Le Capable'],
  ['الْمُقْتَدِرُ', 'Al-Muqtadir', 'The All-Powerful', 'Le Tout-Puissant en Sa puissance'],
  ['الْمُقَدِّمُ', 'Al-Muqaddim', 'The Expediter', 'Celui qui fait avancer'],
  ['الْمُؤَخِّرُ', "Al-Mu'akhkhir", 'The Delayer', 'Celui qui fait reculer'],
  ['الْأَوَّلُ', 'Al-Awwal', 'The First', 'Le Premier'],
  ['الْآخِرُ', 'Al-Ākhir', 'The Last', 'Le Dernier'],
  ['الظَّاهِرُ', 'Aẓ-Ẓāhir', 'The Manifest', 'L’Apparent'],
  ['الْبَاطِنُ', 'Al-Bāṭin', 'The Hidden', 'Le Caché'],
  ['الْوَالِي', 'Al-Wālī', 'The Governor', 'Celui qui gouverne'],
  ['الْمُتَعَالِي', "Al-Muta'ālī", 'The Most Exalted', 'Le Sublime'],
  ['الْبَرُّ', 'Al-Barr', 'The Source of Goodness', 'Le Bienfaisant'],
  ['التَّوَّابُ', 'At-Tawwāb', 'The Ever-Accepting of Repentance', 'Celui qui accueille le repentir'],
  ['الْمُنْتَقِمُ', 'Al-Muntaqim', 'The Avenger', 'Celui qui châtie'],
  ['الْعَفُوُّ', "Al-'Afuww", 'The Pardoner', 'Celui qui efface les fautes'],
  ['الرَّءُوفُ', "Ar-Ra'ūf", 'The Most Kind', 'Le Très Doux'],
  ['مَالِكُ الْمُلْكِ', 'Mālik al-Mulk', 'Owner of All Sovereignty', 'Le Possesseur de la royauté'],
  ['ذُو الْجَلَالِ وَالْإِكْرَامِ', 'Dhū al-Jalāli wa al-Ikrām', 'Lord of Majesty and Generosity', 'Le Détenteur de la majesté et de la générosité'],
  ['الْمُقْسِطُ', 'Al-Muqsiṭ', 'The Equitable', 'L’Équitable'],
  ['الْجَامِعُ', "Al-Jāmi'", 'The Gatherer', 'Celui qui rassemble'],
  ['الْغَنِيُّ', 'Al-Ghaniyy', 'The Self-Sufficient', 'Le Riche, qui se suffit à Lui-même'],
  ['الْمُغْنِي', 'Al-Mughnī', 'The Enricher', 'Celui qui enrichit'],
  ['الْمَانِعُ', "Al-Māni'", 'The Preventer', 'Celui qui retient'],
  ['الضَّارُّ', 'Aḍ-Ḍārr', 'The Bringer of Harm', 'Celui qui permet le mal'],
  ['النَّافِعُ', "An-Nāfi'", 'The Bringer of Benefit', 'Celui qui accorde le bien'],
  ['النُّورُ', 'An-Nūr', 'The Light', 'La Lumière'],
  ['الْهَادِي', 'Al-Hādī', 'The Guide', 'Le Guide'],
  ['الْبَدِيعُ', "Al-Badī'", 'The Incomparable Originator', 'Le Créateur sans modèle'],
  ['الْبَاقِي', 'Al-Bāqī', 'The Everlasting', 'L’Éternel'],
  ['الْوَارِثُ', 'Al-Wārith', 'The Inheritor', 'L’Héritier'],
  ['الرَّشِيدُ', 'Ar-Rashīd', 'The Guide to the Right Path', 'Celui qui guide avec droiture'],
  ['الصَّبُورُ', 'Aṣ-Ṣabūr', 'The Most Patient', 'Le Patient'],
];

/** [{ n, ar, translit, en, fr }], n from 1 to 99. */
export const ASMA_UL_HUSNA = NAMES.map(([ar, translit, en, fr], i) => ({ n: i + 1, ar, translit, en, fr }));

// Letters only, without diacritics, case, spaces or hyphens: "ar-Raḥīm",
// "Rahim" and "الرحيم" all find the same name.
const ARABIC_MARKS = /[ً-ٰٟۖ-ۭـ]/g;
export function simplify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .toLowerCase()
    .replace(/[\s'’`-]/g, '');
}

/** The names matching a search, in their order. */
export function searchNames(query) {
  const q = simplify(query);
  if (!q) return ASMA_UL_HUSNA;
  return ASMA_UL_HUSNA.filter((x) =>
    [x.ar, x.translit, x.en, x.fr, String(x.n)].some((f) => simplify(f).includes(q)));
}

/** One name a day, the same for everyone on a given date. */
export function nameOfTheDay(date = new Date()) {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000);
  return ASMA_UL_HUSNA[(day - 1 + ASMA_UL_HUSNA.length) % ASMA_UL_HUSNA.length];
}
