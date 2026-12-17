import JSZip from 'jszip';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.cache',
  '__MACOSX'
]);

// Strip OS-specific lockfiles so WebContainer resolves clean WASM/JS packages
const IGNORED_FILES = new Set([
  '.DS_Store',
  'Thumbs.db',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb'
]);

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'bmp', 'tiff',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'mp3', 'wav', 'ogg', 'mp4', 'webm', 'mov',
  'pdf', 'zip', 'tar', 'gz', 'wasm', 'bin', 'exe', 'dll'
]);

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const READ_BATCH_SIZE = 20;
const PROGRESS_THROTTLE_MS = 120;

function normalizePath(rawPath) {
  return rawPath
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '');
}

function getExtension(path) {
  const name = path.split('/').pop() || '';
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function isLikelyBinary(path, bytes) {
  const ext = getExtension(path);
  if (BINARY_EXTENSIONS.has(ext)) {
    return true;
  }
  const checkLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < checkLen; i += 1) {
    if (bytes[i] === 0) {
      return true;
    }
  }
  return false;
}

function hasIgnoredSegment(pathParts) {
  for (let i = 0; i < pathParts.length - 1; i += 1) {
    if (IGNORED_DIRS.has(pathParts[i])) {
      return true;
    }
  }
  const fileName = pathParts[pathParts.length - 1];
  if (IGNORED_DIRS.has(fileName) || IGNORED_FILES.has(fileName)) {
    return true;
  }
  return false;
}

function readEntryAsFile(fileEntry) {
  return new Promise((resolve, reject) => {
    fileEntry.file(resolve, reject);
  });
}

function readAllDirectoryEntries(dirReader) {
  return new Promise((resolve, reject) => {
    const entries = [];
    const readBatch = () => {
      dirReader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            resolve(entries);
          } else {
            entries.push(...batch);
            readBatch();
          }
        },
        (err) => reject(err)
      );
    };
    readBatch();
  });
}

async function traverseEntry(entry, prefixPath, collected, counters, onDiscovery) {
  if (entry.isDirectory) {
    if (IGNORED_DIRS.has(entry.name)) {
      counters.skipped += 1;
      return;
    }
    const dirReader = entry.createReader();
    const children = await readAllDirectoryEntries(dirReader);
    const nextPrefix = prefixPath ? `${prefixPath}/${entry.name}` : entry.name;
    for (const child of children) {
      await traverseEntry(child, nextPrefix, collected, counters, onDiscovery);
    }
  } else if (entry.isFile) {
    if (IGNORED_FILES.has(entry.name)) {
      counters.skipped += 1;
      return;
    }
    const fullPath = normalizePath(prefixPath ? `${prefixPath}/${entry.name}` : entry.name);
    const file = await readEntryAsFile(entry);
    if (file.size > MAX_FILE_BYTES) {
      counters.skipped += 1;
      return;
    }
    collected.push({
      rawPath: fullPath,
      readBytes: async () => new Uint8Array(await file.arrayBuffer())
    });
    if (onDiscovery) {
      onDiscovery(collected.length, counters.skipped, fullPath);
    }
  }
}

/**
 * Finds the shortest path ending in package.json (outside ignored directories),
 * uses its parent directory as rootPrefix, and strips rootPrefix so
 * package.json always mounts at /package.json.
 */
function resolveProjectRootPaths(items) {
  if (items.length === 0) {
    return { rootFolderName: '', normalized: [] };
  }

  const cleanedItems = items
    .map((item) => ({
      cleanPath: normalizePath(item.rawPath),
      readBytes: item.readBytes
    }))
    .filter((item) => item.cleanPath.length > 0);

  const pkgCandidates = cleanedItems
    .filter(
      (item) =>
        item.cleanPath === 'package.json' || item.cleanPath.endsWith('/package.json')
    )
    .sort((a, b) => {
      const depthDiff =
        a.cleanPath.split('/').length - b.cleanPath.split('/').length;
      return depthDiff !== 0 ? depthDiff : a.cleanPath.length - b.cleanPath.length;
    });

  if (pkgCandidates.length === 0) {
    throw new Error(
      'Missing package.json in the uploaded project. Please upload a valid React or Node.js project folder or .zip archive containing package.json.'
    );
  }

  const rootPkgPath = pkgCandidates[0].cleanPath;
  const slashIndex = rootPkgPath.lastIndexOf('/');
  const rootPrefix = slashIndex >= 0 ? rootPkgPath.slice(0, slashIndex + 1) : '';
  const rootFolderName =
    slashIndex > 0 ? rootPkgPath.slice(0, slashIndex).split('/').pop() || '' : '';

  const normalized = cleanedItems
    .filter((item) => (rootPrefix ? item.cleanPath.startsWith(rootPrefix) : true))
    .map((item) => ({
      path: rootPrefix ? item.cleanPath.slice(rootPrefix.length) : item.cleanPath,
      readBytes: item.readBytes
    }))
    .filter((item) => item.path.length > 0);

  return { rootFolderName, normalized };
}

function yieldToMainThread() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export async function parseDataTransferItems(dataTransferItemList, dataTransferFiles, onProgress) {
  const droppedFiles = Array.from(dataTransferFiles || []);
  if (
    droppedFiles.length === 1 &&
    droppedFiles[0].name.toLowerCase().endsWith('.zip')
  ) {
    return parseZipFile(droppedFiles[0], onProgress);
  }

  const items = Array.from(dataTransferItemList || []);
  const entries = items
    .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (entries.length === 0) {
    throw new Error('No folder, ZIP archive, or files were detected in the drop payload.');
  }

  const collected = [];
  const counters = { skipped: 0 };
  let lastScanEmit = 0;

  onProgress?.({
    phase: 'scanning',
    percent: 0,
    currentFile: 'Scanning directory structure...',
    processedCount: 0,
    totalCount: 0,
    skippedCount: 0
  });

  for (const entry of entries) {
    await traverseEntry(entry, '', collected, counters, (foundCount, skippedCount, currentPath) => {
      const now = performance.now();
      if (now - lastScanEmit >= PROGRESS_THROTTLE_MS) {
        lastScanEmit = now;
        onProgress?.({
          phase: 'scanning',
          percent: 0,
          currentFile: currentPath,
          processedCount: 0,
          totalCount: foundCount,
          skippedCount
        });
      }
    });
  }

  return buildProjectPayload(collected, counters.skipped, '', onProgress);
}

export async function parseFileList(fileList, onProgress) {
  const rawFiles = Array.from(fileList || []);
  if (rawFiles.length === 0) {
    throw new Error(
      "Browser returned 0 files. On Android Chrome, please compress your project folder into a .zip file and use the 'Upload Project (.zip)' button."
    );
  }

  const collected = [];
  let skipped = 0;

  onProgress?.({
    phase: 'scanning',
    percent: 0,
    currentFile: 'Filtering project files...',
    processedCount: 0,
    totalCount: 0,
    skippedCount: 0
  });

  for (const file of rawFiles) {
    const relPath = normalizePath(file.webkitRelativePath || file.name);
    const parts = relPath.split('/').filter(Boolean);
    if (parts.length === 0 || hasIgnoredSegment(parts) || file.size > MAX_FILE_BYTES) {
      skipped += 1;
      continue;
    }
    collected.push({
      rawPath: relPath,
      readBytes: async () => new Uint8Array(await file.arrayBuffer())
    });
  }

  return buildProjectPayload(collected, skipped, '', onProgress);
}

export async function parseZipFile(zipFile, onProgress) {
  if (!zipFile) {
    throw new Error('No ZIP archive was selected.');
  }

  onProgress?.({
    phase: 'scanning',
    percent: 0,
    currentFile: `Reading archive ${zipFile.name}...`,
    processedCount: 0,
    totalCount: 0,
    skippedCount: 0
  });

  let zip;
  try {
    const buffer = await zipFile.arrayBuffer();
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Unable to read the selected ZIP file. Ensure it is a valid .zip archive.');
  }

  const collected = [];
  let skipped = 0;

  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const cleaned = normalizePath(relativePath);
    const parts = cleaned.split('/').filter(Boolean);
    const uncompressedSize = entry._data?.uncompressedSize ?? 0;
    if (parts.length === 0 || hasIgnoredSegment(parts) || uncompressedSize > MAX_FILE_BYTES) {
      skipped += 1;
      return;
    }
    collected.push({
      rawPath: cleaned,
      readBytes: () => entry.async('uint8array')
    });
  });

  const fallbackName = zipFile.name.replace(/\.zip$/i, '');
  return buildProjectPayload(collected, skipped, fallbackName, onProgress);
}

async function buildProjectPayload(collected, initialSkippedCount, fallbackName, onProgress) {
  if (collected.length === 0) {
    throw new Error(
      'No valid source files remained after filtering dependencies and build artifacts.'
    );
  }

  const { rootFolderName, normalized } = resolveProjectRootPaths(collected);

  if (normalized.length === 0) {
    throw new Error('No valid project files were found alongside package.json.');
  }

  const filesMap = {};
  const totalCount = normalized.length;
  let skippedCount = initialSkippedCount;
  let processedCount = 0;
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let lastProgressEmit = 0;

  for (let start = 0; start < totalCount; start += READ_BATCH_SIZE) {
    const batch = normalized.slice(start, start + READ_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async ({ path, readBytes }) => {
        const bytes = await readBytes();
        if (bytes.byteLength > MAX_FILE_BYTES) {
          return { path, skipped: true };
        }
        const binary = isLikelyBinary(path, bytes);
        return {
          path,
          skipped: false,
          entry: {
            path,
            content: binary ? bytes : decoder.decode(bytes),
            isBinary: binary,
            size: bytes.byteLength
          }
        };
      })
    );

    let lastPathInBatch = '';
    for (const item of results) {
      processedCount += 1;
      if (item.skipped) {
        skippedCount += 1;
      } else {
        filesMap[item.path] = item.entry;
        lastPathInBatch = item.path;
      }
    }

    const now = performance.now();
    const isFinal = processedCount === totalCount;
    if (isFinal || now - lastProgressEmit >= PROGRESS_THROTTLE_MS) {
      lastProgressEmit = now;
      onProgress?.({
        phase: 'reading',
        percent: Math.round((processedCount / totalCount) * 100),
        currentFile: lastPathInBatch || 'Finalizing mount tree...',
        processedCount,
        totalCount,
        skippedCount
      });
    }

    if (!isFinal) {
      await yieldToMainThread();
    }
  }

  const pkgEntry = filesMap['package.json'];
  if (!pkgEntry || pkgEntry.isBinary) {
    throw new Error('Missing or unreadable package.json in the project root.');
  }

  let parsedPackageJson;
  try {
    parsedPackageJson = JSON.parse(pkgEntry.content);
  } catch {
    throw new Error('Found package.json in the project root, but it contains invalid JSON.');
  }

  if (!parsedPackageJson || typeof parsedPackageJson !== 'object') {
    throw new Error('package.json must contain a valid JSON object.');
  }

  const fileTree = buildFileSystemTree(filesMap);

  return {
    projectName: parsedPackageJson.name || rootFolderName || fallbackName || 'react-project',
    rootFolderName: rootFolderName || fallbackName,
    packageJson: parsedPackageJson,
    filesMap,
    fileTree,
    totalCount: Object.keys(filesMap).length,
    skippedCount
  };
}

export function buildFileSystemTree(filesMap) {
  const tree = {};

  for (const [filePath, entry] of Object.entries(filesMap)) {
    const parts = filePath.split('/').filter(Boolean);
    if (parts.length === 0) continue;

    let current = tree;
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      const isLast = i === parts.length - 1;

      if (isLast) {
        current[part] = {
          file: {
            contents: entry.content
          }
        };
      } else {
        if (!current[part]) {
          current[part] = {
            directory: {}
          };
        }
        current = current[part].directory;
      }
    }
  }

  return tree;
}
