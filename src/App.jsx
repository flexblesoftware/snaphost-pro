import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { Header } from './components/Header';
import { CrossOriginBanner } from './components/CrossOriginBanner';
import { UploadDropzone } from './components/UploadDropzone';
import { FileExplorer } from './components/FileExplorer';
import { CodeEditor } from './components/CodeEditor';
import { LivePreview } from './components/LivePreview';
import { MobileServerLaunchpad } from './components/MobileServerLaunchpad';
import { FullScreenBrowser } from './components/FullScreenBrowser';
import { TerminalPanel } from './components/TerminalPanel';
import { MobileNav } from './components/MobileNav';
import { ToastContainer } from './components/ToastContainer';
import {
  getWebContainer,
  getExistingWebContainer,
  killChildProcess,
  clearViteCache,
  clearWorkspaceFiles,
  detectStartScript,
  readDirectoryTree,
  writeContainerFile,
  deleteContainerFile,
  readContainerFile
} from './lib/webcontainer';
import {
  saveActiveProject,
  loadActiveProject,
  updateSavedFiles,
  deleteSavedFiles,
  updateActiveFilePath,
  clearActiveProject
} from './lib/projectStorage';
import { buildFileSystemTree } from './lib/folderParser';

const ANSI_ESCAPE_REGEX =
  // eslint-disable-next-line no-control-regex
  /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><~]/g;

const MAX_CRASH_LOG_LINES = 25;

function pickInitialFile(filesMap) {
  const candidates = [
    'src/App.jsx',
    'src/App.tsx',
    'src/App.js',
    'src/main.jsx',
    'src/main.tsx',
    'src/index.jsx',
    'src/index.js',
    'package.json'
  ];
  for (const candidate of candidates) {
    if (filesMap[candidate] && !filesMap[candidate].isBinary) {
      return candidate;
    }
  }
  const firstText = Object.values(filesMap).find((entry) => !entry.isBinary);
  return firstText ? firstText.path : null;
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('snaphost-theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [isIsolated, setIsIsolated] = useState(() =>
    typeof window !== 'undefined' ? Boolean(window.crossOriginIsolated) : true
  );
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isHydratingStorage, setIsHydratingStorage] = useState(true);

  // Project & Pipeline state
  const [project, setProject] = useState(null);
  const [stage, setStage] = useState('idle'); // 'idle' | 'restoring' | 'uploading' | 'booting' | 'installing' | 'starting' | 'rebuilding' | 'live' | 'error'
  const [failedStage, setFailedStage] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [crashLogs, setCrashLogs] = useState([]);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [processLabel, setProcessLabel] = useState('Idle');
  const [isRebuilding, setIsRebuilding] = useState(false);

  // Server state (exact server-ready URL & port)
  const [serverUrl, setServerUrl] = useState(null);
  const [serverPort, setServerPort] = useState(null);
  const [buildNonce, setBuildNonce] = useState(0);
  const [isFullScreenBrowserOpen, setIsFullScreenBrowserOpen] = useState(false);

  // Files & Editor state
  const [fileTreeNodes, setFileTreeNodes] = useState([]);
  const [filesCache, setFilesCache] = useState({});
  const [drafts, setDrafts] = useState({});
  const [dirtyFiles, setDirtyFiles] = useState(() => new Set());
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSavingFile, setIsSavingFile] = useState(false);
  const [justSavedFile, setJustSavedFile] = useState(null);
  const [isRefreshingTree, setIsRefreshingTree] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('snaphost-autosave');
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });

  // Responsive Workspace Layout state
  const [isExplorerOpen, setIsExplorerOpen] = useState(true);
  const [desktopViewMode, setDesktopViewMode] = useState('split'); // 'preview' | 'split' | 'code'
  const [isTerminalOpen, setIsTerminalOpen] = useState(true);
  const [terminalHeight, setTerminalHeight] = useState(210);
  const [mobileTab, setMobileTab] = useState('server'); // 'server' | 'files' | 'code' | 'terminal'

  // Toasts
  const [toasts, setToasts] = useState([]);

  // Runtime & zero-rerender log ring buffer refs
  const terminalRef = useRef(null);
  const logRingBufferRef = useRef([]);
  const runIdRef = useRef(0);
  const activeProcessRef = useRef(null);
  const inputWriterRef = useRef(null);
  const timerStartRef = useRef(null);
  const listenersBoundRef = useRef(false);
  const serverReadyCallbackRef = useRef(null);
  const containerErrorCallbackRef = useRef(null);
  const isResizingTerminalRef = useRef(false);
  const packageJsonModifiedRef = useRef(false);
  const stageRef = useRef(stage);
  const draftsRef = useRef(drafts);
  const dirtyFilesRef = useRef(dirtyFiles);
  const filesCacheRef = useRef(filesCache);
  const selectedFileRef = useRef(selectedFile);
  const projectRef = useRef(project);

  stageRef.current = stage;
  draftsRef.current = drafts;
  dirtyFilesRef.current = dirtyFiles;
  filesCacheRef.current = filesCache;
  selectedFileRef.current = selectedFile;
  projectRef.current = project;

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message, type = 'info', durationMs = 4500) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    if (durationMs > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    }
  }, []);

  // Track < 768px viewport so mobile only opens iframe inside FullScreenBrowser
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const syncViewport = () => setIsMobileViewport(mq.matches);
    syncViewport();
    mq.addEventListener('change', syncViewport);
    return () => mq.removeEventListener('change', syncViewport);
  }, []);

  // Sync theme class on document root and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('snaphost-theme', theme);
    } catch {
      // Ignore storage errors in private contexts
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      const root = document.documentElement;
      if (next === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      try {
        localStorage.setItem('snaphost-theme', next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Verify Cross-Origin Isolation on mount
  useEffect(() => {
    setIsIsolated(Boolean(window.crossOriginIsolated));
  }, []);

  // Live 100ms elapsed build stopwatch
  useEffect(() => {
    const isRunningStage =
      stage === 'uploading' ||
      stage === 'restoring' ||
      stage === 'booting' ||
      stage === 'mounting' ||
      stage === 'installing' ||
      stage === 'starting' ||
      stage === 'rebuilding';

    if (!isRunningStage) {
      return undefined;
    }

    if (!timerStartRef.current) {
      timerStartRef.current = Date.now();
    }

    const interval = setInterval(() => {
      if (timerStartRef.current) {
        setElapsedMs(Date.now() - timerStartRef.current);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [stage]);

  // Guard against accidental refresh/pull-to-refresh while active
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      const s = stageRef.current;
      if (
        s === 'live' ||
        s === 'installing' ||
        s === 'rebuilding' ||
        s === 'starting' ||
        s === 'mounting' ||
        s === 'booting' ||
        s === 'restoring'
      ) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const appendToLogRingBuffer = useCallback((chunk) => {
    const clean = String(chunk).replace(ANSI_ESCAPE_REGEX, '');
    const lines = clean.split(/\r?\n/);
    const buf = logRingBufferRef.current;
    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line) continue;
      buf.push(line);
      if (buf.length > MAX_CRASH_LOG_LINES) {
        buf.shift();
      }
    }
  }, []);

  const releaseInputWriter = useCallback(() => {
    if (inputWriterRef.current) {
      try {
        inputWriterRef.current.releaseLock();
      } catch {
        // Ignore if already released
      }
      inputWriterRef.current = null;
    }
  }, []);

  const killActiveProcess = useCallback(async () => {
    releaseInputWriter();
    const proc = activeProcessRef.current;
    activeProcessRef.current = null;
    await killChildProcess(proc);
  }, [releaseInputWriter]);

  const bindContainerListeners = useCallback((wc) => {
    if (listenersBoundRef.current) return;
    listenersBoundRef.current = true;

    wc.on('server-ready', (port, url) => {
      serverReadyCallbackRef.current?.(port, url);
    });

    wc.on('error', (err) => {
      containerErrorCallbackRef.current?.(err);
    });
  }, []);

  const pipeProcessOutput = useCallback(
    (proc, runId) => {
      const writable = new WritableStream({
        write(chunk) {
          if (runId !== runIdRef.current) return;
          appendToLogRingBuffer(chunk);
          terminalRef.current?.write(chunk);
        }
      });
      proc.output.pipeTo(writable).catch(() => {
        // Stream closed when process exits or is killed
      });
    },
    [appendToLogRingBuffer]
  );

  const runContainerCommand = useCallback(
    async (wc, runId, command, args, label) => {
      setProcessLabel(label);
      const dims = terminalRef.current?.getDimensions() || { cols: 80, rows: 24 };
      const proc = await wc.spawn(command, args, {
        env: { CI: 'false', FORCE_COLOR: '1' },
        terminal: dims
      });

      if (runId !== runIdRef.current) {
        await killChildProcess(proc);
        return { cancelled: true, exitCode: 0 };
      }

      activeProcessRef.current = proc;
      try {
        inputWriterRef.current = proc.input.getWriter();
      } catch {
        inputWriterRef.current = null;
      }

      pipeProcessOutput(proc, runId);

      const exitCode = await proc.exit;
      releaseInputWriter();
      if (activeProcessRef.current === proc) {
        activeProcessRef.current = null;
      }

      return { cancelled: runId !== runIdRef.current, exitCode };
    },
    [pipeProcessOutput, releaseInputWriter]
  );

  const runNpmInstall = useCallback(
    async (wc, runId) => {
      setStage('installing');
      terminalRef.current?.writeln(
        '\x1b[36m[snaphost] Running npm install --no-audit --no-fund --loglevel=error...\x1b[0m'
      );

      const { cancelled, exitCode } = await runContainerCommand(
        wc,
        runId,
        'npm',
        ['install', '--no-audit', '--no-fund', '--loglevel=error'],
        'npm install'
      );
      if (cancelled) return false;
      if (exitCode !== 0) {
        throw new Error(`npm install failed with exit code ${exitCode}.`);
      }

      packageJsonModifiedRef.current = false;
      terminalRef.current?.writeln('\x1b[32m[snaphost] Dependencies installed.\x1b[0m');

      const postInstallTree = await readDirectoryTree(wc);
      if (runId === runIdRef.current) {
        setFileTreeNodes(postInstallTree);
      }
      return true;
    },
    [runContainerCommand]
  );

  const launchDevServer = useCallback(
    async (wc, packageJson, runId, targetStage = 'starting') => {
      const isRebuildRun = targetStage === 'rebuilding';
      const detected = await detectStartScript(packageJson, wc, {
        forceRebuild: isRebuildRun
      });
      if (!detected) {
        throw new Error(
          'No "dev", "start", or "preview" script was found in package.json.'
        );
      }

      setStage(targetStage);
      setFailedStage(null);
      setErrorMessage('');
      setCrashLogs([]);

      if (detected.needsBuildFirst) {
        terminalRef.current?.writeln('\x1b[36m[snaphost] Running npm run build...\x1b[0m');
        const { cancelled, exitCode } = await runContainerCommand(
          wc,
          runId,
          'npm',
          ['run', 'build'],
          'npm run build'
        );
        if (cancelled) return;
        if (exitCode !== 0) {
          throw new Error(`npm run build failed with exit code ${exitCode}.`);
        }
      } else if (isRebuildRun && detected.isVite) {
        await clearViteCache(wc);
      }

      const cmdDisplay = detected.displayCommand;
      setProcessLabel(cmdDisplay);
      terminalRef.current?.writeln(`\x1b[36m[snaphost] Starting server: ${cmdDisplay}\x1b[0m`);

      serverReadyCallbackRef.current = (port, url) => {
        if (runId !== runIdRef.current) return;
        setServerPort(port);
        setServerUrl(url);
        setBuildNonce((n) => n + 1);
        setStage('live');
        setIsRebuilding(false);
        if (timerStartRef.current) {
          setElapsedMs(Date.now() - timerStartRef.current);
        }
        terminalRef.current?.writeln(
          `\x1b[32m[snaphost] Server ready at ${url} (port ${port})\x1b[0m`
        );
      };

      containerErrorCallbackRef.current = (err) => {
        if (runId !== runIdRef.current) return;
        const msg = err?.message || 'WebContainer internal runtime error.';
        setFailedStage('starting');
        setStage('error');
        setIsRebuilding(false);
        setErrorMessage(msg);
        setCrashLogs([...logRingBufferRef.current]);
        setBannerDismissed(false);
        terminalRef.current?.writeln(`\x1b[31m[snaphost] Runtime error: ${msg}\x1b[0m`);
      };

      const dims = terminalRef.current?.getDimensions() || { cols: 80, rows: 24 };
      const devProcess = await wc.spawn(detected.spawnCommand, detected.spawnArgs, {
        env: {
          HOST: '0.0.0.0',
          PORT: '3000',
          BROWSER: 'none',
          CI: 'false',
          FORCE_COLOR: '1'
        },
        terminal: dims
      });

      if (runId !== runIdRef.current) {
        await killChildProcess(devProcess);
        return;
      }

      activeProcessRef.current = devProcess;
      try {
        inputWriterRef.current = devProcess.input.getWriter();
      } catch {
        inputWriterRef.current = null;
      }

      pipeProcessOutput(devProcess, runId);

      devProcess.exit.then((exitCode) => {
        if (runId !== runIdRef.current) return;
        releaseInputWriter();
        if (activeProcessRef.current === devProcess) {
          activeProcessRef.current = null;
        }
        if (exitCode !== 0 && exitCode !== 143) {
          setFailedStage('starting');
          setStage('error');
          setIsRebuilding(false);
          setProcessLabel('Exited');
          const msg = `Dev server exited unexpectedly with code ${exitCode}.`;
          setErrorMessage(msg);
          setCrashLogs([...logRingBufferRef.current]);
          setBannerDismissed(false);
          terminalRef.current?.writeln(`\x1b[31m[snaphost] ${msg}\x1b[0m`);
        }
      });
    },
    [pipeProcessOutput, releaseInputWriter, runContainerCommand]
  );

  const startProjectRuntime = useCallback(
    async (parsedProject, options = {}) => {
      const { isRestore = false, initialFilePath = null } = options;
      const runId = ++runIdRef.current;
      await killActiveProcess();

      logRingBufferRef.current = [];
      packageJsonModifiedRef.current = false;
      timerStartRef.current = Date.now();
      setElapsedMs(0);
      setProject(parsedProject);
      setFilesCache(parsedProject.filesMap);
      setDrafts({});
      setDirtyFiles(new Set());
      setServerUrl(null);
      setServerPort(null);
      setIsFullScreenBrowserOpen(false);
      setErrorMessage('');
      setCrashLogs([]);
      setBannerDismissed(false);
      setFailedStage(null);
      setIsRebuilding(false);
      setMobileTab('server');

      const resolvedInitialFile =
        initialFilePath && parsedProject.filesMap[initialFilePath]
          ? initialFilePath
          : pickInitialFile(parsedProject.filesMap);
      setSelectedFile(resolvedInitialFile);

      terminalRef.current?.clear();

      let currentStep = 'booting';
      try {
        if (!window.crossOriginIsolated) {
          throw new Error(
            'Cross-Origin Isolation is disabled (window.crossOriginIsolated is false). Ensure Cross-Origin-Opener-Policy: same-origin and Cross-Origin-Embedder-Policy: require-corp headers are active.'
          );
        }

        setStage(isRestore ? 'restoring' : 'booting');
        setProcessLabel('WebContainer Boot');
        terminalRef.current?.writeln(
          isRestore
            ? `\x1b[36m[snaphost] Restoring '${parsedProject.projectName}' from IndexedDB & booting WebContainer...\x1b[0m`
            : '\x1b[36m[snaphost] Booting WebContainer Node.js runtime...\x1b[0m'
        );

        const wc = await getWebContainer();
        if (runId !== runIdRef.current) return;

        bindContainerListeners(wc);

        setStage('mounting');
        setProcessLabel('Mounting Files');
        terminalRef.current?.writeln(
          `\x1b[36m[snaphost] Mounting ${parsedProject.totalCount} clean project files...\x1b[0m`
        );
        await clearWorkspaceFiles(wc);
        await wc.mount(parsedProject.fileTree);
        if (runId !== runIdRef.current) return;

        const tree = await readDirectoryTree(wc);
        if (runId !== runIdRef.current) return;
        setFileTreeNodes(tree);

        currentStep = 'installing';
        const installed = await runNpmInstall(wc, runId);
        if (!installed || runId !== runIdRef.current) return;

        currentStep = 'starting';
        await launchDevServer(wc, parsedProject.packageJson, runId, 'starting');
      } catch (err) {
        if (runId !== runIdRef.current) return;
        const message = err instanceof Error ? err.message : 'Failed to run project.';
        setFailedStage(currentStep);
        setStage('error');
        setProcessLabel('Error');
        setErrorMessage(message);
        setCrashLogs([...logRingBufferRef.current]);
        setBannerDismissed(false);
        pushToast(message, 'error');
        terminalRef.current?.writeln(`\x1b[31m[snaphost] Error: ${message}\x1b[0m`);
      }
    },
    [bindContainerListeners, killActiveProcess, launchDevServer, pushToast, runNpmInstall]
  );

  // Auto-restore persisted project from IndexedDB on initial mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restored = await loadActiveProject();
        if (cancelled) return;
        setIsHydratingStorage(false);
        if (restored) {
          pushToast(
            `Restored saved project '${restored.projectName}' from local cache. Resuming dev server...`,
            'info',
            5000
          );
          await startProjectRuntime(restored, {
            isRestore: true,
            initialFilePath: restored.activeFilePath
          });
        }
      } catch {
        if (!cancelled) {
          setIsHydratingStorage(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pushToast, startProjectRuntime]);

  const handleProjectUploaded = useCallback(
    async (parsedProject) => {
      const initialFile = pickInitialFile(parsedProject.filesMap);
      try {
        await saveActiveProject({
          projectName: parsedProject.projectName,
          filesMap: parsedProject.filesMap,
          activeFilePath: initialFile
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to save project to IndexedDB.';
        pushToast(msg, 'error');
      }
      await startProjectRuntime(parsedProject, { initialFilePath: initialFile });
    },
    [pushToast, startProjectRuntime]
  );

  const syncProjectSnapshot = useCallback((updatedEntriesMap, deletedPaths = []) => {
    setProject((prev) => {
      if (!prev) return prev;
      const nextFilesMap = { ...prev.filesMap, ...(updatedEntriesMap || {}) };
      for (const path of deletedPaths) {
        delete nextFilesMap[path];
      }
      let nextPkg = prev.packageJson;
      const pkgEntry = nextFilesMap['package.json'];
      if (pkgEntry && !pkgEntry.isBinary) {
        try {
          nextPkg = JSON.parse(pkgEntry.content);
        } catch {
          // Keep previous parsed packageJson if temporarily invalid
        }
      }
      return {
        ...prev,
        packageJson: nextPkg,
        filesMap: nextFilesMap,
        fileTree: buildFileSystemTree(nextFilesMap),
        totalCount: Object.keys(nextFilesMap).length
      };
    });
  }, []);

  const flushUnsavedDrafts = useCallback(
    async (wc, options = {}) => {
      const { quiet = false } = options;
      const dirtyPaths = Array.from(dirtyFilesRef.current);
      if (dirtyPaths.length === 0) {
        return { touchedPackageJson: false, syncedCount: 0 };
      }

      let touchedPackageJson = false;
      const updatedCache = {};
      const persistedUpdates = {};
      const currentCache = filesCacheRef.current;
      const currentDrafts = draftsRef.current;
      const currentSelected = selectedFileRef.current;

      for (const filePath of dirtyPaths) {
        const entry = currentCache[filePath];
        if (entry?.isBinary) continue;
        const nextContent = currentDrafts[filePath];
        if (typeof nextContent !== 'string') continue;

        if (wc) {
          await writeContainerFile(wc, filePath, nextContent);
        }
        persistedUpdates[filePath] = nextContent;
        updatedCache[filePath] = {
          path: filePath,
          content: nextContent,
          isBinary: false,
          size: nextContent.length
        };
        if (filePath === 'package.json') {
          touchedPackageJson = true;
          packageJsonModifiedRef.current = true;
        }
      }

      const syncedPaths = Object.keys(updatedCache);
      if (syncedPaths.length > 0) {
        updateSavedFiles(persistedUpdates, currentSelected).catch(() => {
          // Non-fatal IndexedDB sync error
        });
        setFilesCache((prev) => ({ ...prev, ...updatedCache }));
        syncProjectSnapshot(updatedCache);
      }

      setDrafts((prev) => {
        const next = { ...prev };
        for (const p of syncedPaths) {
          delete next[p];
        }
        return next;
      });
      setDirtyFiles((prev) => {
        const next = new Set(prev);
        for (const p of syncedPaths) {
          next.delete(p);
        }
        return next;
      });

      if (currentSelected && updatedCache[currentSelected]) {
        setJustSavedFile(currentSelected);
        setTimeout(() => {
          setJustSavedFile((curr) => (curr === currentSelected ? null : curr));
        }, 1800);
      }

      if (!quiet && syncedPaths.length > 0) {
        terminalRef.current?.writeln(
          `\x1b[36m[snaphost] Synced ${syncedPaths.length} modified file(s): ${syncedPaths.join(', ')}\x1b[0m`
        );
      }

      return { touchedPackageJson, syncedCount: syncedPaths.length };
    },
    [syncProjectSnapshot]
  );

  const handleRunRebuild = useCallback(async () => {
    const currentProject = projectRef.current;
    if (!currentProject) return;

    const wc = getExistingWebContainer();
    if (!wc || failedStage === 'booting') {
      const { syncedCount } = await flushUnsavedDrafts(null, { quiet: true });
      const latestProject = projectRef.current || currentProject;
      if (syncedCount > 0) {
        pushToast(`Saved ${syncedCount} file(s). Booting runtime...`, 'info', 3000);
      }
      await startProjectRuntime(latestProject, { initialFilePath: selectedFileRef.current });
      return;
    }

    setIsRebuilding(true);
    setStage('rebuilding');
    setErrorMessage('');
    setCrashLogs([]);
    setBannerDismissed(false);

    const runId = ++runIdRef.current;
    let currentStep = 'starting';

    try {
      const { syncedCount } = await flushUnsavedDrafts(wc);
      await killActiveProcess();

      if (runId !== runIdRef.current) return;

      logRingBufferRef.current = [];
      setServerUrl(null);
      setServerPort(null);
      timerStartRef.current = Date.now();
      setElapsedMs(0);

      terminalRef.current?.writeln('\r\n\x1b[33m[snaphost] Rebuilding & restarting server...\x1b[0m');

      if (packageJsonModifiedRef.current || failedStage === 'installing') {
        currentStep = 'installing';
        const installed = await runNpmInstall(wc, runId);
        if (!installed || runId !== runIdRef.current) return;
      }

      let latestPkg = (projectRef.current || currentProject).packageJson;
      try {
        const rawPkg = await readContainerFile(wc, 'package.json');
        latestPkg = JSON.parse(rawPkg);
      } catch {
        // Fallback to cached package.json
      }

      currentStep = 'starting';
      await launchDevServer(wc, latestPkg, runId, 'rebuilding');
      if (syncedCount > 0) {
        pushToast(`Synced ${syncedCount} edited file(s) & rebuilding server.`, 'success', 3000);
      }
    } catch (err) {
      if (runId !== runIdRef.current) return;
      const msg = err instanceof Error ? err.message : 'Failed to rebuild project.';
      setFailedStage(currentStep);
      setStage('error');
      setIsRebuilding(false);
      setErrorMessage(msg);
      setCrashLogs([...logRingBufferRef.current]);
      setBannerDismissed(false);
      pushToast(msg, 'error');
      terminalRef.current?.writeln(`\x1b[31m[snaphost] Error: ${msg}\x1b[0m`);
    }
  }, [
    failedStage,
    flushUnsavedDrafts,
    killActiveProcess,
    launchDevServer,
    pushToast,
    runNpmInstall,
    startProjectRuntime
  ]);

  const handleUploadNewProject = useCallback(async () => {
    runIdRef.current += 1;
    serverReadyCallbackRef.current = null;
    containerErrorCallbackRef.current = null;
    await killActiveProcess();

    const wc = getExistingWebContainer();
    if (wc) {
      try {
        await clearWorkspaceFiles(wc);
      } catch {
        // Ignore cleanup errors during reset
      }
    }

    try {
      await clearActiveProject();
    } catch {
      // Ignore IndexedDB clear error
    }

    logRingBufferRef.current = [];
    packageJsonModifiedRef.current = false;
    terminalRef.current?.clear();
    timerStartRef.current = null;
    setProject(null);
    setStage('idle');
    setFailedStage(null);
    setErrorMessage('');
    setCrashLogs([]);
    setBannerDismissed(false);
    setIsRebuilding(false);
    setElapsedMs(0);
    setProcessLabel('Idle');
    setServerUrl(null);
    setServerPort(null);
    setIsFullScreenBrowserOpen(false);
    setFileTreeNodes([]);
    setFilesCache({});
    setDrafts({});
    setDirtyFiles(new Set());
    setSelectedFile(null);
    pushToast('Project closed and local cache cleared.', 'info', 3000);
  }, [killActiveProcess, pushToast]);

  const handleSelectFile = useCallback(
    async (filePath) => {
      setSelectedFile(filePath);
      setJustSavedFile(null);

      updateActiveFilePath(filePath).catch(() => {
        // Non-fatal IndexedDB persistence error
      });

      if (desktopViewMode === 'preview') {
        setDesktopViewMode('split');
      }
      setMobileTab('code');

      if (window.innerWidth < 1024) {
        setIsExplorerOpen(false);
      }

      const cached = filesCache[filePath];
      if (!cached) {
        const wc = getExistingWebContainer();
        if (wc) {
          try {
            const text = await readContainerFile(wc, filePath);
            setFilesCache((prev) => ({
              ...prev,
              [filePath]: { path: filePath, content: text, isBinary: false, size: text.length }
            }));
          } catch {
            // Ignore unreadable file
          }
        }
      }
    },
    [desktopViewMode, filesCache]
  );

  const handleCodeChange = useCallback(
    (nextValue) => {
      if (!selectedFile) return;
      const original = filesCache[selectedFile]?.content ?? '';
      setDrafts((prev) => ({
        ...prev,
        [selectedFile]: nextValue
      }));
      setDirtyFiles((prev) => {
        const next = new Set(prev);
        if (nextValue === original) {
          next.delete(selectedFile);
        } else {
          next.add(selectedFile);
        }
        return next;
      });
    },
    [filesCache, selectedFile]
  );

  const handleSaveFile = useCallback(async () => {
    const fileToSave = selectedFileRef.current;
    if (!fileToSave) return;

    const entry = filesCacheRef.current[fileToSave];
    if (entry?.isBinary) return;

    const nextContent = draftsRef.current[fileToSave] ?? entry?.content ?? '';
    const wc = getExistingWebContainer();
    setIsSavingFile(true);
    try {
      if (wc) {
        await writeContainerFile(wc, fileToSave, nextContent);
      }
      await updateSavedFiles({ [fileToSave]: nextContent }, fileToSave);

      if (fileToSave === 'package.json') {
        packageJsonModifiedRef.current = true;
      }
      const nextEntry = {
        path: fileToSave,
        content: nextContent,
        isBinary: false,
        size: nextContent.length
      };
      setFilesCache((prev) => ({
        ...prev,
        [fileToSave]: nextEntry
      }));
      syncProjectSnapshot({ [fileToSave]: nextEntry });
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[fileToSave];
        return copy;
      });
      setDirtyFiles((prev) => {
        const next = new Set(prev);
        next.delete(fileToSave);
        return next;
      });
      setJustSavedFile(fileToSave);
      setTimeout(() => {
        setJustSavedFile((curr) => (curr === fileToSave ? null : curr));
      }, 1800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to write file.';
      pushToast(`Save error (${fileToSave}): ${msg}`, 'error');
      terminalRef.current?.writeln(`\x1b[31m[snaphost] Save error (${fileToSave}): ${msg}\x1b[0m`);
    } finally {
      setIsSavingFile(false);
    }
  }, [pushToast, syncProjectSnapshot]);

  const handleToggleAutoSave = useCallback(() => {
    setAutoSaveEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('snaphost-autosave', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Auto-save dirty files to WebContainer & IndexedDB for instant live HMR
  useEffect(() => {
    if (!autoSaveEnabled || dirtyFiles.size === 0 || stage !== 'live' || isSavingFile || isRebuilding) {
      return undefined;
    }
    const wc = getExistingWebContainer();
    if (!wc) return undefined;

    const timer = setTimeout(() => {
      flushUnsavedDrafts(wc, { quiet: true }).catch(() => {
        // User can still manually save or rebuild if auto-save fails
      });
    }, 750);

    return () => clearTimeout(timer);
  }, [autoSaveEnabled, dirtyFiles, flushUnsavedDrafts, isRebuilding, isSavingFile, stage]);

  const handleCreateFile = useCallback(
    async (rawPath) => {
      const cleaned = rawPath
        .trim()
        .replace(/\\/g, '/')
        .replace(/^(\.\/)+/, '')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');
      if (!cleaned || cleaned.includes('..') || cleaned.startsWith('node_modules/') || cleaned.startsWith('.git/')) {
        pushToast('Invalid file path.', 'error');
        return false;
      }
      if (filesCacheRef.current[cleaned]) {
        pushToast(`File '${cleaned}' already exists.`, 'error');
        return false;
      }

      const wc = getExistingWebContainer();
      const starterContent = '';
      try {
        if (wc) {
          await writeContainerFile(wc, cleaned, starterContent);
          const tree = await readDirectoryTree(wc);
          setFileTreeNodes(tree);
        }
        await updateSavedFiles({ [cleaned]: starterContent }, cleaned);
        const nextEntry = {
          path: cleaned,
          content: starterContent,
          isBinary: false,
          size: 0
        };
        setFilesCache((prev) => ({ ...prev, [cleaned]: nextEntry }));
        syncProjectSnapshot({ [cleaned]: nextEntry });
        setSelectedFile(cleaned);
        setMobileTab('code');
        pushToast(`Created ${cleaned}`, 'success', 2500);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create file.';
        pushToast(msg, 'error');
        return false;
      }
    },
    [pushToast, syncProjectSnapshot]
  );

  const handleDeleteFile = useCallback(
    async (targetPath) => {
      if (!targetPath || targetPath === 'package.json') {
        pushToast('package.json cannot be deleted.', 'error');
        return;
      }
      const wc = getExistingWebContainer();
      try {
        if (wc) {
          await deleteContainerFile(wc, targetPath);
          const tree = await readDirectoryTree(wc);
          setFileTreeNodes(tree);
        }
        const affectedPaths = Object.keys(filesCacheRef.current).filter(
          (p) => p === targetPath || p.startsWith(`${targetPath}/`)
        );
        const pathsToRemove = affectedPaths.length > 0 ? affectedPaths : [targetPath];

        setFilesCache((prev) => {
          const next = { ...prev };
          for (const p of pathsToRemove) delete next[p];
          return next;
        });
        setDrafts((prev) => {
          const next = { ...prev };
          for (const p of pathsToRemove) delete next[p];
          return next;
        });
        setDirtyFiles((prev) => {
          const next = new Set(prev);
          for (const p of pathsToRemove) next.delete(p);
          return next;
        });

        let nextSelected = selectedFileRef.current;
        if (nextSelected && pathsToRemove.includes(nextSelected)) {
          const remaining = { ...filesCacheRef.current };
          for (const p of pathsToRemove) delete remaining[p];
          nextSelected = pickInitialFile(remaining);
          setSelectedFile(nextSelected);
        }

        await deleteSavedFiles(pathsToRemove, nextSelected);
        syncProjectSnapshot({}, pathsToRemove);
        pushToast(`Deleted ${targetPath}`, 'info', 2500);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete file.';
        pushToast(msg, 'error');
      }
    },
    [pushToast, syncProjectSnapshot]
  );

  const handleRevertFile = useCallback(() => {
    if (!selectedFile) return;
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[selectedFile];
      return copy;
    });
    setDirtyFiles((prev) => {
      const next = new Set(prev);
      next.delete(selectedFile);
      return next;
    });
  }, [selectedFile]);

  const handleRefreshTree = useCallback(async () => {
    const wc = getExistingWebContainer();
    if (!wc) return;
    setIsRefreshingTree(true);
    try {
      const tree = await readDirectoryTree(wc);
      setFileTreeNodes(tree);
    } finally {
      setIsRefreshingTree(false);
    }
  }, []);

  const handleTerminalInput = useCallback((data) => {
    if (inputWriterRef.current) {
      inputWriterRef.current.write(data).catch(() => {
        // Ignore write errors if stream closed
      });
    }
  }, []);

  const handleOpenTerminal = useCallback(() => {
    setIsTerminalOpen(true);
    setMobileTab('terminal');
    setIsFullScreenBrowserOpen(false);
  }, []);

  // Desktop terminal vertical drag-resize
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizingTerminalRef.current) return;
      const nextHeight = window.innerHeight - e.clientY;
      const clamped = Math.max(120, Math.min(nextHeight, Math.round(window.innerHeight * 0.65)));
      setTerminalHeight(clamped);
    };
    const handleMouseUp = () => {
      isResizingTerminalRef.current = false;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const activeFileEntry = selectedFile ? filesCache[selectedFile] : null;
  const activeEditorContent =
    selectedFile && drafts[selectedFile] !== undefined
      ? drafts[selectedFile]
      : typeof activeFileEntry?.content === 'string'
      ? activeFileEntry.content
      : '';

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#050509] dark:text-[#F4F4F6] pb-[env(safe-area-inset-bottom)] transition-colors duration-150">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <Header
        hasProject={Boolean(project)}
        projectName={project?.projectName}
        stage={stage}
        failedStage={failedStage}
        elapsedMs={elapsedMs}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        isExplorerOpen={isExplorerOpen}
        onToggleExplorer={() => setIsExplorerOpen((o) => !o)}
        desktopViewMode={desktopViewMode}
        onChangeDesktopViewMode={setDesktopViewMode}
        isTerminalOpen={isTerminalOpen}
        onToggleTerminal={() => setIsTerminalOpen((o) => !o)}
        onRunRebuild={handleRunRebuild}
        onClearTerminal={() => terminalRef.current?.clear()}
        onUploadNewProject={handleUploadNewProject}
        isRebuilding={isRebuilding}
        hasDirtyFiles={dirtyFiles.size > 0}
      />

      {!isIsolated && (
        <CrossOriginBanner onRecheck={() => window.location.reload()} />
      )}

      {errorMessage && !bannerDismissed && (
        <div
          role="alert"
          className="mx-3 mt-2 flex shrink-0 items-start justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <p className="leading-relaxed break-words">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss error banner"
            className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isHydratingStorage ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D0D14] px-4 py-3 text-xs font-medium text-slate-700 dark:text-zinc-300 shadow-lg">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
            <span>Checking IndexedDB workspace cache...</span>
          </div>
        </div>
      ) : !project ? (
        <UploadDropzone
          onUploadStart={() => {
            timerStartRef.current = Date.now();
            setElapsedMs(0);
            setStage('uploading');
            setFailedStage(null);
            setErrorMessage('');
            setCrashLogs([]);
            setBannerDismissed(false);
          }}
          onUploadError={(msg) => {
            setFailedStage('uploading');
            setStage('error');
            setErrorMessage(msg);
            setBannerDismissed(false);
            pushToast(msg, 'error');
          }}
          onProjectReady={handleProjectUploaded}
        />
      ) : (
        <div className="relative flex flex-1 min-h-0 min-w-0 overflow-hidden">
          {/* Tablet Slide-Over Backdrop */}
          <AnimatePresence>
            {isExplorerOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => setIsExplorerOpen(false)}
                className="fixed inset-0 top-14 z-30 bg-black/50 hidden md:block lg:hidden"
              />
            )}
          </AnimatePresence>

          {/* File Explorer Panel */}
          <aside
            className={`${
              mobileTab === 'files' ? 'flex w-full' : 'hidden'
            } ${
              isExplorerOpen
                ? 'md:flex md:fixed md:inset-y-0 md:top-14 md:left-0 md:z-40 md:w-[260px] lg:static lg:z-auto lg:w-[260px] lg:shrink-0'
                : 'md:hidden'
            } flex-col border-r border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0D0D14] min-w-0 min-h-0 shadow-xl lg:shadow-none`}
          >
            <FileExplorer
              tree={fileTreeNodes}
              projectName={project.projectName}
              selectedFile={selectedFile}
              dirtyFiles={dirtyFiles}
              onSelectFile={handleSelectFile}
              onRefreshTree={handleRefreshTree}
              onCreateFile={handleCreateFile}
              onDeleteFile={handleDeleteFile}
              isRefreshing={isRefreshingTree}
              onCloseDrawer={() => setIsExplorerOpen(false)}
            />
          </aside>

          {/* Main Workspace Area */}
          <main
            className={`${
              mobileTab === 'files' ? 'hidden md:flex' : 'flex'
            } flex-1 flex-col min-w-0 min-h-0 overflow-hidden`}
          >
            {/* Upper Split/Single Code & Preview/Launchpad Area */}
            <div
              className={`${
                mobileTab === 'terminal' ? 'hidden md:flex' : 'flex'
              } flex-1 min-h-0 min-w-0 overflow-hidden`}
            >
              {/* Code Editor Pane */}
              <section
                className={`${
                  mobileTab === 'code' ? 'flex w-full' : 'hidden'
                } ${
                  desktopViewMode === 'code'
                    ? 'md:flex md:flex-1'
                    : desktopViewMode === 'split'
                    ? 'md:flex md:w-1/2 md:border-r md:border-slate-200 md:dark:border-white/[0.08]'
                    : 'md:hidden'
                } flex-col min-w-0 min-h-0 overflow-hidden`}
              >
                <CodeEditor
                  filePath={selectedFile}
                  content={activeEditorContent}
                  isBinary={Boolean(activeFileEntry?.isBinary)}
                  binarySize={activeFileEntry?.size}
                  isDirty={selectedFile ? dirtyFiles.has(selectedFile) : false}
                  hasAnyDirtyFiles={dirtyFiles.size > 0}
                  isSaving={isSavingFile}
                  isRebuilding={isRebuilding}
                  justSaved={justSavedFile === selectedFile}
                  autoSaveEnabled={autoSaveEnabled}
                  onToggleAutoSave={handleToggleAutoSave}
                  onChange={handleCodeChange}
                  onSave={handleSaveFile}
                  onRevert={handleRevertFile}
                  onRunRebuild={handleRunRebuild}
                />
              </section>

              {/* Adaptive Preview / Server Launchpad Pane */}
              <section
                className={`${
                  mobileTab === 'server' ? 'flex w-full' : 'hidden'
                } ${
                  desktopViewMode === 'preview'
                    ? 'md:flex md:flex-1'
                    : desktopViewMode === 'split'
                    ? 'md:flex md:w-1/2'
                    : 'md:hidden'
                } flex-col min-w-0 min-h-0 overflow-hidden`}
              >
                {isMobileViewport ? (
                  <MobileServerLaunchpad
                    projectName={project.projectName}
                    stage={stage}
                    failedStage={failedStage}
                    elapsedMs={elapsedMs}
                    serverUrl={serverUrl}
                    serverPort={serverPort}
                    errorMessage={errorMessage}
                    crashLogs={crashLogs}
                    isRebuilding={isRebuilding}
                    onRunRebuild={handleRunRebuild}
                    onOpenTerminal={handleOpenTerminal}
                    onOpenLiveWebsite={() => setIsFullScreenBrowserOpen(true)}
                  />
                ) : (
                  <LivePreview
                    projectName={project.projectName}
                    serverUrl={serverUrl}
                    serverPort={serverPort}
                    buildNonce={buildNonce}
                    stage={stage}
                    failedStage={failedStage}
                    elapsedMs={elapsedMs}
                    errorMessage={errorMessage}
                    crashLogs={crashLogs}
                    isRebuilding={isRebuilding}
                    onExpandFullScreen={() => setIsFullScreenBrowserOpen(true)}
                    onOpenTerminal={handleOpenTerminal}
                    onRunRebuild={handleRunRebuild}
                  />
                )}
              </section>
            </div>

            {/* Desktop/Tablet Drag Handle */}
            {isTerminalOpen && (
              <div
                role="separator"
                aria-orientation="horizontal"
                onMouseDown={() => {
                  isResizingTerminalRef.current = true;
                  document.body.style.cursor = 'row-resize';
                }}
                className="hidden md:block h-1 shrink-0 cursor-row-resize border-t border-slate-200 dark:border-white/[0.08] bg-transparent hover:bg-indigo-500/40 transition-colors"
              />
            )}

            {/* Terminal Drawer */}
            <section
              style={{ '--terminal-height': `${terminalHeight}px` }}
              className={`${
                mobileTab === 'terminal' ? 'flex flex-1' : 'hidden'
              } md:flex md:shrink-0 ${
                isTerminalOpen ? 'md:h-[var(--terminal-height)]' : 'md:h-9'
              } flex-col border-t border-slate-200 dark:border-white/[0.08] min-w-0 min-h-0 overflow-hidden`}
            >
              <TerminalPanel
                ref={terminalRef}
                theme={theme}
                processLabel={processLabel}
                isOpen={isTerminalOpen}
                onToggleCollapse={() => setIsTerminalOpen((o) => !o)}
                onTerminalInput={handleTerminalInput}
                showCollapseButton={mobileTab !== 'terminal'}
              />
            </section>
          </main>
        </div>
      )}

      {/* Full-Screen In-Tab Live Browser (Mobile Launchpad + Desktop Expand) */}
      <FullScreenBrowser
        isOpen={isFullScreenBrowserOpen}
        projectName={project?.projectName}
        serverUrl={serverUrl}
        serverPort={serverPort}
        buildNonce={buildNonce}
        stage={stage}
        failedStage={failedStage}
        elapsedMs={elapsedMs}
        errorMessage={errorMessage}
        crashLogs={crashLogs}
        isRebuilding={isRebuilding}
        onClose={() => setIsFullScreenBrowserOpen(false)}
        onRunRebuild={handleRunRebuild}
        onOpenTerminal={handleOpenTerminal}
      />

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      {project && (
        <MobileNav
          activeTab={mobileTab}
          onChangeTab={setMobileTab}
          hasDirtyFiles={dirtyFiles.size > 0}
          isLive={stage === 'live'}
        />
      )}
    </div>
  );
}
