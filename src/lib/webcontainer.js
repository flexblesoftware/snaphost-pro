import { WebContainer } from '@webcontainer/api';

let bootPromise = null;
let instance = null;

const TREE_EXCLUDED_DIRS = new Set(['node_modules', '.git']);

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
 * Safely kills an active WebContainer child process.
 */
export async function killChildProcess(proc) {
  if (!proc) return;
  try {
    await proc.kill();
  } catch {
    // Process may already have exited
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
 * Inspects package.json scripts in priority order: dev -> start -> preview.
 * For Vite projects, spawns npx vite with --host 0.0.0.0 --port 3000 --base=/
 * so relative/GitHub-Pages base paths never cause a blank screen at /.
 */
export function detectStartScript(packageJson) {
  const scripts = packageJson?.scripts;
  if (!scripts || typeof scripts !== 'object') {
    return null;
  }

  const deps = {
    ...(packageJson.dependencies || {}),
    ...(packageJson.devDependencies || {})
  };

  const priority = ['dev', 'start', 'preview'];
  for (const name of priority) {
    if (typeof scripts[name] === 'string' && scripts[name].trim().length > 0) {
      const scriptCommand = scripts[name].trim();
      const isVite = /\bvite\b/i.test(scriptCommand) || Boolean(deps.vite);

      if (isVite) {
        const args = ['vite', '--host', '0.0.0.0', '--port', '3000', '--base=/'];
        return {
          scriptName: name,
          scriptCommand,
          isVite: true,
          spawnCommand: 'npx',
          spawnArgs: args,
          displayCommand: `npx ${args.join(' ')}`
        };
      }

      const args = ['run', name];
      return {
        scriptName: name,
        scriptCommand,
        isVite: false,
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
  await wc.fs.writeFile(normalized, content);
}

export async function readContainerFile(wc, filePath) {
  const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
  return wc.fs.readFile(normalized, 'utf-8');
}
