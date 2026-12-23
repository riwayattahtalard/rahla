const fs = require('fs');
const path = require('path');
const https = require('https');

const AUDIO_DIR = path.join(__dirname, '..', 'static', 'audio', 'alphabet');

if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

// Mapping from lesson ID to the filename in adnan/Arabic-Alphabet repo
const mapping = {
  1: "1_alif.mp3",
  2: "2_baa.mp3",
  3: "3_taa.mp3",
  4: "4_thaa.mp3",
  5: "5_jeem.mp3",
  6: "6_haa.mp3",
  7: "7_khaa.mp3",
  8: "8_daal.mp3",
  9: "9_zaal.mp3",
  10: "10_raa.mp3",
  11: "11_zaa.mp3",
  12: "12_seen.mp3",
  13: "13_sheen.mp3",
  14: "14_saad.mp3",
  15: "15_daad.mp3",
  16: "16_taah.mp3",
  17: "17_zhaa.mp3",
  18: "18_ain.mp3",
  19: "19_ghain.mp3",
  20: "20_faa.mp3",
  21: "21_qaaf.mp3",
  22: "22_kaaf.mp3",
  23: "23_laam.mp3",
  24: "24_meem.mp3",
  25: "25_noon.mp3",
  26: "26_haah.mp3",
  27: "27_waw.mp3",
  28: "30_yaa.mp3"
};

const downloadFile = (url, dest) => {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to get '${url}' (${response.statusCode})`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close(resolve);
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => reject(err));
    });
  });
};

async function main() {
  console.log("Starting alphabet audio download...");
  for (const [id, fileName] of Object.entries(mapping)) {
    const url = `https://raw.githubusercontent.com/adnan/Arabic-Alphabet/master/sounds/${fileName}`;
    const dest = path.join(AUDIO_DIR, `${id}.mp3`);
    try {
      await downloadFile(url, dest);
      console.log(`✅ Downloaded: ${id}.mp3 (from ${fileName})`);
    } catch (err) {
      console.error(`❌ Failed ${id}.mp3:`, err.message);
    }
  }
  console.log("Done!");
}

main();
