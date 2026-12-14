/**
 * Media Cache - Downloads and caches exercise videos and thumbnails locally
 * Uses IndexedDB for persistent storage across sessions
 */

const DB_NAME = 'replap-media-cache';
const DB_VERSION = 1;
const VIDEOS_STORE = 'videos';
const THUMBNAILS_STORE = 'thumbnails';

interface CacheEntry {
  url: string;
  blob: Blob;
  cachedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

// Initialize IndexedDB
function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(VIDEOS_STORE)) {
        db.createObjectStore(VIDEOS_STORE, { keyPath: 'url' });
      }
      if (!db.objectStoreNames.contains(THUMBNAILS_STORE)) {
        db.createObjectStore(THUMBNAILS_STORE, { keyPath: 'url' });
      }
    };
  });

  return dbPromise;
}

// Get cached media from IndexedDB
async function getCachedMedia(storeName: string, url: string): Promise<Blob | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(url);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const entry = request.result as CacheEntry | undefined;
        resolve(entry?.blob || null);
      };
    });
  } catch (error) {
    console.error('Error getting cached media:', error);
    return null;
  }
}

// Store media in IndexedDB
async function setCachedMedia(storeName: string, url: string, blob: Blob): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const entry: CacheEntry = { url, blob, cachedAt: Date.now() };
      const request = store.put(entry);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.error('Error caching media:', error);
  }
}

// Check if we're in a context where CORS might be an issue (localhost development)
const isLocalhost = typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Download and cache a single file
async function downloadAndCache(
  url: string,
  storeName: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<string> {
  // Skip caching on localhost to avoid CORS errors during development
  // The video/img tags can load the URLs directly without CORS issues
  if (isLocalhost) {
    return url;
  }

  // Check if already cached
  const cached = await getCachedMedia(storeName, url);
  if (cached) {
    return URL.createObjectURL(cached);
  }

  // Download the file
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      // Silently fall back to original URL
      return url;
    }

    const contentLength = response.headers.get('content-length');
    const total = contentLength ? parseInt(contentLength, 10) : 0;

    if (onProgress && response.body) {
      const reader = response.body.getReader();
      const chunks: ArrayBuffer[] = [];
      let loaded = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
        loaded += value.length;
        onProgress(loaded, total);
      }

      const blob = new Blob(chunks);
      await setCachedMedia(storeName, url, blob);
      return URL.createObjectURL(blob);
    } else {
      const blob = await response.blob();
      await setCachedMedia(storeName, url, blob);
      return URL.createObjectURL(blob);
    }
  } catch {
    // Silently return original URL as fallback (CORS or network error)
    return url;
  }
}

// Get a cached video URL or download it
export async function getCachedVideoUrl(url: string): Promise<string> {
  if (!url) return '';

  const cached = await getCachedMedia(VIDEOS_STORE, url);
  if (cached) {
    return URL.createObjectURL(cached);
  }
  return url;
}

// Get a cached thumbnail URL or download it
export async function getCachedThumbnailUrl(url: string): Promise<string> {
  if (!url) return '';

  const cached = await getCachedMedia(THUMBNAILS_STORE, url);
  if (cached) {
    return URL.createObjectURL(cached);
  }
  return url;
}

// Download and cache a single exercise's video and thumbnail
export async function cacheExercise(
  videoUrl?: string,
  thumbnailUrl?: string
): Promise<{ videoUrl: string; thumbnailUrl: string }> {
  const results = { videoUrl: videoUrl || '', thumbnailUrl: thumbnailUrl || '' };

  // Download both in parallel
  const promises: Promise<void>[] = [];

  if (videoUrl) {
    promises.push(
      downloadAndCache(videoUrl, VIDEOS_STORE).then((url) => {
        results.videoUrl = url;
      })
    );
  }

  if (thumbnailUrl) {
    promises.push(
      downloadAndCache(thumbnailUrl, THUMBNAILS_STORE).then((url) => {
        results.thumbnailUrl = url;
      })
    );
  }

  await Promise.all(promises);
  return results;
}

// Check if a video is cached
export async function isVideoCached(url: string): Promise<boolean> {
  const cached = await getCachedMedia(VIDEOS_STORE, url);
  return cached !== null;
}

// Check if a thumbnail is cached
export async function isThumbnailCached(url: string): Promise<boolean> {
  const cached = await getCachedMedia(THUMBNAILS_STORE, url);
  return cached !== null;
}

// Cache progress callback
export interface CacheProgress {
  totalItems: number;
  cachedItems: number;
  currentItem: string;
  bytesLoaded: number;
  bytesTotal: number;
}

// Download and cache multiple videos and thumbnails
export async function cacheExerciseMedia(
  exercises: Array<{ videoUrl?: string; thumbnailUrl?: string; name: string }>,
  onProgress?: (progress: CacheProgress) => void
): Promise<void> {
  const totalItems = exercises.length * 2; // videos + thumbnails
  let cachedItems = 0;

  for (const exercise of exercises) {
    // Cache thumbnail first (smaller, faster)
    if (exercise.thumbnailUrl) {
      onProgress?.({
        totalItems,
        cachedItems,
        currentItem: `${exercise.name} (thumbnail)`,
        bytesLoaded: 0,
        bytesTotal: 0,
      });

      await downloadAndCache(
        exercise.thumbnailUrl,
        THUMBNAILS_STORE,
        (loaded, total) => {
          onProgress?.({
            totalItems,
            cachedItems,
            currentItem: `${exercise.name} (thumbnail)`,
            bytesLoaded: loaded,
            bytesTotal: total,
          });
        }
      );
      cachedItems++;
    } else {
      cachedItems++;
    }

    // Cache video
    if (exercise.videoUrl) {
      onProgress?.({
        totalItems,
        cachedItems,
        currentItem: `${exercise.name} (video)`,
        bytesLoaded: 0,
        bytesTotal: 0,
      });

      await downloadAndCache(
        exercise.videoUrl,
        VIDEOS_STORE,
        (loaded, total) => {
          onProgress?.({
            totalItems,
            cachedItems,
            currentItem: `${exercise.name} (video)`,
            bytesLoaded: loaded,
            bytesTotal: total,
          });
        }
      );
      cachedItems++;
    } else {
      cachedItems++;
    }
  }

  onProgress?.({
    totalItems,
    cachedItems: totalItems,
    currentItem: 'Complete',
    bytesLoaded: 0,
    bytesTotal: 0,
  });
}

// Get cache stats
export async function getCacheStats(): Promise<{
  videoCount: number;
  thumbnailCount: number;
  totalSize: number;
}> {
  try {
    const db = await openDB();

    const getStoreStats = (storeName: string): Promise<{ count: number; size: number }> => {
      return new Promise((resolve) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.openCursor();

        let count = 0;
        let size = 0;

        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
          if (cursor) {
            count++;
            const entry = cursor.value as CacheEntry;
            size += entry.blob.size;
            cursor.continue();
          } else {
            resolve({ count, size });
          }
        };

        request.onerror = () => resolve({ count: 0, size: 0 });
      });
    };

    const [videoStats, thumbnailStats] = await Promise.all([
      getStoreStats(VIDEOS_STORE),
      getStoreStats(THUMBNAILS_STORE),
    ]);

    return {
      videoCount: videoStats.count,
      thumbnailCount: thumbnailStats.count,
      totalSize: videoStats.size + thumbnailStats.size,
    };
  } catch (error) {
    console.error('Error getting cache stats:', error);
    return { videoCount: 0, thumbnailCount: 0, totalSize: 0 };
  }
}

// Clear all cached media
export async function clearMediaCache(): Promise<void> {
  try {
    const db = await openDB();

    const clearStore = (storeName: string): Promise<void> => {
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.clear();

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve();
      });
    };

    await Promise.all([
      clearStore(VIDEOS_STORE),
      clearStore(THUMBNAILS_STORE),
    ]);
  } catch (error) {
    console.error('Error clearing cache:', error);
  }
}
