-- Full Synchronized Seed Data
-- Wiping current data to ensure exact order and IDs match frontend logic
TRUNCATE azkar_items CASCADE;
TRUNCATE azkar_categories CASCADE;

-- Categories (Order and Icons matching AzkarScreen.js + azkar.jsx)
INSERT INTO azkar_categories (id, name_en, name_ar, icon, section_name) VALUES
-- Daily
('morning', 'Morning Remembrance', 'أذكار الصباح', 'sunny', 'Daily'),
('evening', 'Evening Remembrance', 'أذكار المساء', 'moon', 'Daily'),

-- Rest & Rise
('sleep', 'Before Sleep', 'أذكار النوم', 'bed', 'Rest & Rise'),
('wake', 'Upon Waking', 'أذكار الاستيقاظ', 'alarm', 'Rest & Rise'),

-- Salah & Supplication
('after', 'After Prayer', 'أدبار الصلوات', 'calendar', 'Salah & Supplication'),
('dua', 'Prophets Duas', 'أدعية نبوية', 'heart', 'Salah & Supplication');

-- Morning Items (from DhikrReaderScreen.js)
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count, reference) VALUES
('morning', 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ ۞ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ', 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of existence.', 1, 'Ayat al-Kursi · 2:255'),
('morning', 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', 'In the name of Allah with whose name nothing in the earth or the heavens can cause harm.', 3, 'Abu Dawud · Tirmidhi');

-- Evening Items (from init.sql / standard)
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count) VALUES
('evening', 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ', 'We have reached the evening and at this very time unto Allah belongs all sovereignty.', 1),
('evening', 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا', 'O Allah, by your leave we have reached the evening and by Your leave we have reached the morning.', 1);

-- Sleep & Wake (from prototype)
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count) VALUES
('sleep', 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي وبِكَ أَرْفَعُهُ', 'In Your name my Lord I lie down and in Your name I rise.', 1),
('wake', 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', 'Praise be to Allah Who has brought us back to life after He has caused us to die, and to Him is the resurrection.', 1);

-- After Prayer (from design)
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count) VALUES
('after', 'أَسْتَغْفِرُ اللهَ (ثَلاثاً) اللَّهُمَّ أَنْتَ السَّلامُ وَمِنْكَ السَّلامُ، تَبَارَكْتَ يَا ذَا الْجَلالِ وَالإِكْرَامِ', 'I ask Allah for forgiveness (three times). O Allah, You are Peace and from You is peace. Blessed are You, O Owner of Majesty and Honor.', 1);

-- Prophets Duas
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count) VALUES
('dua', 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', 'Our Lord, give us in this world [that which is] good and in the Hereafter [that which is] good and protect us from the punishment of the Fire.', 1);
