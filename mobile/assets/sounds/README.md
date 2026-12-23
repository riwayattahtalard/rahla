# Adhan sounds

- `adhan.mp3`: the full adhan (2 min 33 s, mono 64 kbps). Android notification sound
  (channel `prayer-adhan`) and the in-app player.
- `adhan_short.wav`: its first phrase (17 s). iOS plays at most 30 s of a notification sound.

Source: [Beautiful adhan.ogg](https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg)
by Adam-synagda, Wikimedia Commons, **CC0** (public domain dedication, own work).
Rebuilt with `scripts/build_adhan.py` (trim, normalise to -1 dBFS, fades).

- `adhan_fajr.mp3`: the Fajr adhan, with « الصلاة خير من النوم » (3 min 42 s, mono 64 kbps).
  Android channel `prayer-adhan-fajr`, and the in-app player for Fajr.
- `adhan_fajr_short.wav`: its first phrase (14 s), for iOS.

Source: [Eid al-Fitr Fajr azan at Malmö Mosque - 19 August 2012.webm](https://commons.wikimedia.org/wiki/File:Eid_al-Fitr_Fajr_azan_at_Malm%C3%B6_Mosque_-_19_August_2012.webm)
by Islamic Center Malmö (muezzin Besim Azemi), Wikimedia Commons, **CC BY 3.0**: the credit is
shown under the adhan buttons (Prayer screen). Rebuilt with `scripts/build_adhan_fajr.py`
(the adhan only: the noise before and the dua after are cut; normalised, faded). Recorded live
in a mosque: listen to it before a release.

The expo-notifications plugin (app.json, `sounds`) copies these files into the native app: changing
them needs a new native build. Fajr gets its own file and channel
(prayer/sound.js).
