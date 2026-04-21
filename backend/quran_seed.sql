-- Quran Seeding Script
-- Ensuring we have the core surahs and ayahs from the original design

-- Clear existing sample data to prevent duplicates
TRUNCATE ayahs RESTART IDENTITY CASCADE;
TRUNCATE surahs CASCADE;

-- Surahs (matching design list)
INSERT INTO surahs (number, name_en, name_ar, revelation_type, ayahs_count) VALUES
(1, 'Al-Fatiha', 'الفاتحة', 'meccan', 7),
(2, 'Al-Baqarah', 'البقرة', 'medinan', 286),
(3, 'Aal-''Imran', 'آل عمران', 'medinan', 200),
(18, 'Al-Kahf', 'الكهف', 'meccan', 110),
(36, 'Ya-Sin', 'يس', 'meccan', 83),
(67, 'Al-Mulk', 'الملك', 'meccan', 30),
(112, 'Al-Ikhlas', 'الإخلاص', 'meccan', 4),
(113, 'Al-Falaq', 'الفلق', 'meccan', 5),
(114, 'An-Nas', 'الناس', 'meccan', 6);

-- Ayahs for Al-Fatiha (The Opening)
INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en) VALUES
(1, 1, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'In the name of Allah, the Most Gracious, the Most Merciful.'),
(1, 2, 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', 'All praise is due to Allah, Lord of all worlds.'),
(1, 3, 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'The Most Gracious, the Most Merciful.'),
(1, 4, 'مَٰلِكِ يَوْمِ ٱلدِّينِ', 'Master of the Day of Judgment.'),
(1, 5, 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'It is You we worship and You we ask for help.'),
(1, 6, 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', 'Guide us to the straight path -'),
(1, 7, 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.');

-- Ayahs for Al-Ikhlas
INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en) VALUES
(112, 1, 'قُلْ هُوَ اللَّهُ أَحَدٌ', 'Say, "He is Allah, [who is] One,'),
(112, 2, 'اللَّهُ الصَّمَدُ', 'Allah, the Eternal Refuge.'),
(112, 3, 'لَمْ يَلِدْ وَلَمْ يُولَدْ', 'He neither begets nor is born,'),
(112, 4, 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', 'Nor is there to Him any equivalent."');
