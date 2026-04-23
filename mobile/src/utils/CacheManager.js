import * as FileSystem from 'expo-file-system/legacy';

const AUDIO_DIR = `${FileSystem.documentDirectory}audio/`;

export const CacheManager = {
  // Ensure the audio directory exists
  init: async () => {
    const dirInfo = await FileSystem.getInfoAsync(AUDIO_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(AUDIO_DIR, { recursive: true });
    }
  },

  // Get local path for a URL
  getLocalPath: (url) => {
    const filename = url.split('/').pop();
    // We prefix with a hash or folder to avoid name collisions if multiple reciters use the same 001.mp3
    // For now, let's use the last two segments of the URL
    const segments = url.split('/');
    const reciterSlug = segments[segments.length - 2];
    return `${AUDIO_DIR}${reciterSlug}_${filename}`;
  },

  // Check if file is cached
  isCached: async (url) => {
    const localUri = CacheManager.getLocalPath(url);
    const info = await FileSystem.getInfoAsync(localUri);
    return info.exists;
  },

  // Download and cache a file
  download: async (url, onProgress) => {
    await CacheManager.init();
    const localUri = CacheManager.getLocalPath(url);
    
    const downloadResumable = FileSystem.createDownloadResumable(
      url,
      localUri,
      {},
      (downloadProgress) => {
        const progress = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
        if (onProgress) onProgress(progress);
      }
    );

    try {
      const { uri } = await downloadResumable.downloadAsync();
      return uri;
    } catch (e) {
      console.error('Download Error:', e);
      return null;
    }
  },

  // Clear all cache
  clearCache: async () => {
    await FileSystem.deleteAsync(AUDIO_DIR, { idempotent: true });
    await CacheManager.init();
  }
};
