-- Seed missing Azkar Items for wake, after, and dua
INSERT INTO azkar_items (category_id, text_ar, text_en, target_count) VALUES
-- Upon Waking
('wake', 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ', 'Praise be to Allah Who has brought us back to life after He has caused us to die, and to Him is the resurrection.', 1),

-- After Prayer
('after', 'أَسْتَغْفِرُ اللهَ (ثَلاثاً) اللَّهُمَّ أَنْتَ السَّلامُ وَمِنْكَ السَّلامُ، تَبَارَكْتَ يَا ذَا الْجَلالِ وَالإِكْرَامِ', 'I ask Allah for forgiveness (three times). O Allah, You are Peace and from You is peace. Blessed are You, O Owner of Majesty and Honor.', 1),
('after', 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', 'None has the right to be worshipped but Allah alone, Who has no partner. His is the dominion and His is the praise, and He is Able to do all things.', 1),

-- Prophets Duas
('dua', 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', 'Our Lord, give us in this world [that which is] good and in the Hereafter [that which is] good and protect us from the punishment of the Fire.', 1),
('dua', 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الْغَفُورُ', 'My Lord, forgive me and accept my repentance, for You are the Accepter of Repentance, the Forgiving.', 1)
ON CONFLICT DO NOTHING;
