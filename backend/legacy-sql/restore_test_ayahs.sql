-- Restore test ayahs for Fatiha and Ikhlas
-- Delete the duplicate Bismillah added by previous script for these surahs
DELETE FROM ayahs WHERE surah_number IN (1, 112);

-- Fatiha
INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en, juz_number) VALUES
(1, 1, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'In the name of Allah, the Most Gracious, the Most Merciful.', 1),
(1, 2, 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', 'All praise is due to Allah, Lord of all worlds.', 1),
(1, 3, 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'The Most Gracious, the Most Merciful.', 1),
(1, 4, 'مَٰلِكِ يَوْمِ ٱلدِّينِ', 'Master of the Day of Judgment.', 1),
(1, 5, 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'It is You we worship and You we ask for help.', 1),
(1, 6, 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', 'Guide us to the straight path -', 1),
(1, 7, 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.', 1);

-- Ikhlas
INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en, juz_number) VALUES
(112, 1, 'قُلْ هُوَ اللَّهُ أَحَدٌ', 'Say, "He is Allah, [who is] One,', 30),
(112, 2, 'اللَّهُ الصَّمَدُ', 'Allah, the Eternal Refuge.', 30),
(112, 3, 'لَمْ يَلِدْ وَلَمْ يُولَدْ', 'He neither begets nor is born,', 30),
(112, 4, 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', 'Nor is there to Him any equivalent."', 30);
