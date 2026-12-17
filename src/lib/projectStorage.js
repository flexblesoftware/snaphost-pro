import { buildFileSystemTree } from './folderParser';

const DB_NAME = 'snaphost_pro_db';
const DB_VERSION = 1;
const STORE_NAME = 'active_project';
const ACTIVE_KEY = 'current';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

function serializeFilesMap(filesMap) {
  const files = {};
  for (const [path, entry] of Object.entries(filesMap || {})) {
    files[path] = entry.content;
  }
  return files;
}

function normalizeStoredContent(raw) {
  if (typeof raw === 'string') {
    return { content: raw, isBinary: false, size: raw.length };
  }
  if (raw instanceof Uint8Array) {
    return { content: raw, isBinary: true, size: raw.byteLength };
  }
  if (raw instanceof ArrayBuffer) {
    const bytes = new Uint8Array(raw);
    return { content: bytes, isBinary: true, size: bytes.byteLength };
  }
  if (ArrayBuffer.isView(raw)) {
    const bytes = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    return { content: bytes, isBinary: true, size: bytes.byteLength };
  }
  const str = String(raw ?? '');
  return { content: str, isBinary: false, size: str.length };
}

export async function saveActiveProject({ projectName, filesMap, activeFilePath }) {
  const db = await openDatabase();
  const record = {
    projectName: projectName || 'react-project',
    files: serializeFilesMap(filesMap),
    activeFilePath: activeFilePath || null,
    updatedAt: Date.now()
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record, ACTIVE_KEY);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error || new Error('Failed to persist project in IndexedDB.'));
  });
}

export async function loadActiveProject() {
  const db = await openDatabase();
  const record = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(ACTIVE_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Failed to read project from IndexedDB.'));
  });

  if (!record || !record.files || typeof record.files !== 'object') {
    return null;
  }

  const filesMap = {};
  for (const [path, rawContent] of Object.entries(record.files)) {
    const normalized = normalizeStoredContent(rawContent);
    filesMap[path] = {
      path,
      ...normalized
    };
  }

  const pkgEntry = filesMap['package.json'];
  if (!pkgEntry || pkgEntry.isBinary) {
    return null;
  }

  let parsedPackageJson;
  try {
    parsedPackageJson = JSON.parse(pkgEntry.content);
  } catch {
    return null;
  }

  const fileTree = buildFileSystemTree(filesMap);

  return {
    projectName: record.projectName || parsedPackageJson.name || 'react-project',
    rootFolderName: record.projectName || '',
    packageJson: parsedPackageJson,
    filesMap,
    fileTree,
    totalCount: Object.keys(filesMap).length,
    skippedCount: 0,
    activeFilePath: record.activeFilePath || null,
    updatedAt: record.updatedAt || Date.now()
  };
}

export async function updateSavedFiles(updatesMap, activeFilePath) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(ACTIVE_KEY);

    req.onsuccess = () => {
      const current = req.result;
      if (!current || !current.files) {
        resolve(false);
        return;
      }
      const nextFiles = { ...current.files };
      for (const [path, content] of Object.entries(updatesMap || {})) {
        nextFiles[path] = content;
      }
      store.put(
        {
          ...current,
          files: nextFiles,
          activeFilePath: activeFilePath !== undefined ? activeFilePath : current.activeFilePath,
          updatedAt: Date.now()
        },
        ACTIVE_KEY
      );
    };

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Failed to update files in IndexedDB.'));
  });
}

export async function updateActiveFilePath(activeFilePath) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(ACTIVE_KEY);

    req.onsuccess = () => {
      const current = req.result;
      if (!current) {
        resolve(false);
        return;
      }
      store.put(
        {
          ...current,
          activeFilePath,
          updatedAt: Date.now()
        },
        ACTIVE_KEY
      );
    };

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Failed to save active file path.'));
  });
}

export async function deleteSavedFiles(pathsToDelete, activeFilePath) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(ACTIVE_KEY);

    req.onsuccess = () => {
      const current = req.result;
      if (!current || !current.files) {
        resolve(false);
        return;
      }
      const nextFiles = { ...current.files };
      for (const path of pathsToDelete || []) {
        delete nextFiles[path];
      }
      store.put(
        {
          ...current,
          files: nextFiles,
          activeFilePath: activeFilePath !== undefined ? activeFilePath : current.activeFilePath,
          updatedAt: Date.now()
        },
        ACTIVE_KEY
      );
    };

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Failed to remove files from IndexedDB.'));
  });
}

export async function clearActiveProject() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(ACTIVE_KEY);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Failed to clear IndexedDB project.'));
  });
}
