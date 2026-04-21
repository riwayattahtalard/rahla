-- Seed Bismillah for all surahs (except Surah 9 - At-Tawbah)
DELETE FROM ayahs WHERE number_in_surah = 1 AND text_ar = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

DO $$
DECLARE
    i int;
BEGIN
    FOR i IN 1..114 LOOP
        IF i != 9 THEN
            INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en, juz_number)
            VALUES (i, 1, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'In the name of Allah, the Most Gracious, the Most Merciful.', 1);
        END IF;
    END LOOP;
END $$;
