# Adhan sounds

- `adhan.mp3`: the full adhan (2 min 33 s, mono 64 kbps). Android notification sound
  (channel `prayer-adhan`) and the in-app player.
- `adhan_short.wav`: its first phrase (17 s). iOS plays at most 30 s of a notification sound.

Source: [Beautiful adhan.ogg](https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg)
by Adam-synagda, Wikimedia Commons, **CC0** (public domain dedication, own work).
Rebuilt with `scripts/build_adhan.py` (trim, normalise to -1 dBFS, fades).

The expo-notifications plugin (app.json, `sounds`) copies both into the native app: changing
them needs a new native build. It is not a Fajr adhan (no « الصلاة خير من النوم »): a Fajr
recording would need a second file, channel and choice in prayer/sound.js.
