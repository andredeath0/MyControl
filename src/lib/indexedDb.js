const DB_NAME = "mycontrol_db";
const DB_VERSION = 1;
const STORE_NAME = "app_state";
const ROOT_KEY = "root";

export function isIndexedDBSupported() {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    window.indexedDB !== null
  );
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBSupported()) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
        };
        resolve(db);
      };

      request.onerror = () => {
        reject(request.error || new Error("IndexedDB open failed"));
      };

      request.onblocked = () => {
        reject(new Error("IndexedDB open blocked"));
      };
    } catch (err) {
      reject(err);
    }
  });
}

export async function idbReadState() {
  if (!isIndexedDBSupported()) return null;

  let db = null;
  try {
    db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(ROOT_KEY);

      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error || new Error("IndexedDB read failed"));
    });
  } catch {
    return null;
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close failure
      }
    }
  }
}

export async function idbWriteState(state) {
  if (!isIndexedDBSupported()) return false;

  let db = null;
  try {
    db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(state, ROOT_KEY);

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close failure
      }
    }
  }
}

export async function idbDeleteState() {
  if (!isIndexedDBSupported()) return false;

  let db = null;
  try {
    db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(ROOT_KEY);

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close failure
      }
    }
  }
}

export async function estimateStorageUsage() {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.storage?.estimate !== "function"
  ) {
    return null;
  }

  try {
    const est = await navigator.storage.estimate();
    return {
      usageBytes: Number(est.usage) || 0,
      quotaBytes: Number(est.quota) || 0,
    };
  } catch {
    return null;
  }
}
