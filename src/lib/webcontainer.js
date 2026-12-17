import { WebContainer } from '@webcontainer/api';

let bootPromise = null;
let instance = null;

const TREE_EXCLUDED_DIRS = new Set(['node_modules', '.git']);
const PROCESS_EXIT_WAIT_MS = 2500;

/**
 * Boots and caches a single WebContainer instance so React StrictMode
 * double-invocations never trigger multiple WebContainer boots.
 */
export async function getWebContainer() {
  if (instance) {
    return instance;
  }
  if (!bootPromise) {
    bootPromise = WebContainer.boot()
      .then((wc) => {
        instance = wc;
        return wc;
      })
      .catch((error) => {
        bootPromise = null;
        throw error;
      });
  }
  return bootPromise;
}

export function getExistingWebContainer() {
  return instance;
}

/**
 * Safely kills an active WebContainer child process and waits briefly for it
 * to exit so bound ports (e.g. 3000) are released before respawning.
 */
export async function killChildProcess(proc) {
  if (!proc) return;
  try {
    await proc.kill();
    await Promise.race([
      proc.exit.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, PROCESS_EXIT_WAIT_MS))
    ]);
  } catch {
    // Process may already have exited
  }
}

/**
 * Removes Vite's dependency pre-bundle cache so rebuilds never serve stale modules.
 */
export async function clearViteCache(wc) {
  if (!wc) return;
  try {
    await wc.fs.rm('/node_modules/.vite', { recursive: true, force: true });
  } catch {
    // Ignore if cache directory does not exist
  }
}

/**
 * Removes all entries from the WebContainer root filesystem so a new
 * project can be mounted cleanly without reloading the page.
 */
export async function clearWorkspaceFiles(wc) {
  if (!wc) return;
  const entries = await wc.fs.readdir('/');
  for (const entry of entries) {
    await wc.fs.rm(`/${entry}`, { recursive: true, force: true });
  }
}

/**
 * Checks whether a file exists inside the WebContainer filesystem.
 */
async function containerFileExists(wc, filePath) {
  if (!wc) return false;
  try {
    await wc.fs.readFile(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Inspects package.json scripts in priority order: dev -> start -> preview.
 * Only overrides direct Vite dev CLI invocations (and uses node directly on
 * vite.js when present so killing the process frees port 3000 immediately).
 */
export async function detectStartScript(packageJson, wc = null, options = {}) {
  const { forceRebuild = false } = options;
  const scripts = packageJson?.scripts;
  if (!scripts || typeof scripts !== 'object') {
    return null;
  }

  const hasBuildScript =
    typeof scripts.build === 'string' && scripts.build.trim().length > 0;

  const priority = ['dev', 'start', 'preview'];
  for (const name of priority) {
    if (typeof scripts[name] === 'string' && scripts[name].trim().length > 0) {
      const scriptCommand = scripts[name].trim();
      const isDirectViteDev =
        /^(?:npx\s+)?vite(?:\s+(?!build\b|preview\b).*)?$/i.test(scriptCommand);

      if (isDirectViteDev) {
        const viteArgs = ['--host', '0.0.0.0', '--port', '3000', '--base=/'];
        if (forceRebuild) {
          viteArgs.push('--force');
        }
        const hasLocalViteBin = await containerFileExists(
          wc,
          '/node_modules/vite/bin/vite.js'
        );
        if (hasLocalViteBin) {
          const args = ['./node_modules/vite/bin/vite.js', ...viteArgs];
          return {
            scriptName: name,
            scriptCommand,
            isVite: true,
            needsBuildFirst: false,
            spawnCommand: 'node',
            spawnArgs: args,
            displayCommand: `vite ${viteArgs.join(' ')}`
          };
        }
        const args = ['vite', ...viteArgs];
        return {
          scriptName: name,
          scriptCommand,
          isVite: true,
          needsBuildFirst: false,
          spawnCommand: 'npx',
          spawnArgs: args,
          displayCommand: `npx ${args.join(' ')}`
        };
      }

      const isPreviewCommand =
        name === 'preview' || /\bvite\s+preview\b|\bserve\b/i.test(scriptCommand);
      const args = ['run', name];
      return {
        scriptName: name,
        scriptCommand,
        isVite: /\bvite\b/i.test(scriptCommand),
        needsBuildFirst: Boolean(hasBuildScript && isPreviewCommand),
        spawnCommand: 'npm',
        spawnArgs: args,
        displayCommand: `npm ${args.join(' ')}`
      };
    }
  }

  return null;
}

/**
 * Recursively builds a sorted directory/file node list from the live
 * WebContainer virtual filesystem for the File Explorer.
 */
export async function readDirectoryTree(wc, dirPath = '') {
  const target = dirPath ? `/${dirPath}` : '/';
  const entries = await wc.fs.readdir(target, { withFileTypes: true });
  const nodes = [];

  for (const entry of entries) {
    const name = entry.name;
    const relativePath = dirPath ? `${dirPath}/${name}` : name;

    if (entry.isDirectory()) {
      if (TREE_EXCLUDED_DIRS.has(name)) {
        continue;
      }
      const children = await readDirectoryTree(wc, relativePath);
      nodes.push({
        name,
        path: relativePath,
        type: 'directory',
        children
      });
    } else if (entry.isFile()) {
      nodes.push({
        name,
        path: relativePath,
        type: 'file'
      });
    }
  }

  nodes.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'directory' ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

  return nodes;
}

export async function writeContainerFile(wc, filePath, content) {
  const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
  const lastSlash = normalized.lastIndexOf('/');
  if (lastSlash > 0) {
    const parentDir = normalized.slice(0, lastSlash);
    await wc.fs.mkdir(parentDir, { recursive: true });
  }
  await wc.fs.writeFile(normalized, content);
}

export async function deleteContainerFile(wc, filePath) {
  const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
  await wc.fs.rm(normalized, { recursive: true, force: true });
}

export async function readContainerFile(wc, filePath) {
  const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
  return wc.fs.readFile(normalized, 'utf-8');
}

/**
 * Appends a cache-busting query parameter to the preview URL so iframe reloads
 * and server rebuilds always fetch fresh assets instead of cached responses.
 */
export function buildPreviewUrl(serverUrl, buildNonce = 0, iframeKey = 0) {
  if (!serverUrl) return '';
  try {
    const parsed = new URL(serverUrl);
    parsed.searchParams.set('_sh', `${buildNonce}-${iframeKey}`);
    return parsed.toString();
  } catch {
    return serverUrl;
  }
}
