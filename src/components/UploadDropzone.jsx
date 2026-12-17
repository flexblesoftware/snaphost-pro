import { useEffect, useRef, useState } from 'react';
import {
  FolderUp,
  FileArchive,
  UploadCloud,
  AlertTriangle,
  Database,
  Cpu,
  Terminal,
  Zap,
  FileCode2,
  RotateCcw
} from 'lucide-react';
import {
  parseDataTransferItems,
  parseFileList,
  parseZipFile
} from '../lib/folderParser';

const ZERO_FILES_ERROR =
  "Browser returned 0 files. On Android Chrome, please compress your project folder into a .zip file and use the 'Upload Project (.zip)' button.";

export function UploadDropzone({ onProjectReady, onUploadStart, onUploadError }) {
  const folderInputRef = useRef(null);
  const zipInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState('idle'); // 'idle' | 'parsing' | 'error'
  const [progress, setProgress] = useState({
    phase: 'scanning',
    percent: 0,
    currentFile: '',
    processedCount: 0,
    totalCount: 0,
    skippedCount: 0
  });
  const [errorMessage, setErrorMessage] = useState('');

  // Attach directory attributes programmatically for cross-browser folder support
  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.setAttribute('webkitdirectory', '');
    input.setAttribute('directory', '');
    input.setAttribute('mozdirectory', '');
  }, []);

  const resetState = () => {
    setStatus('idle');
    setErrorMessage('');
    setProgress({
      phase: 'scanning',
      percent: 0,
      currentFile: '',
      processedCount: 0,
      totalCount: 0,
      skippedCount: 0
    });
    if (folderInputRef.current) {
      folderInputRef.current.value = '';
    }
    if (zipInputRef.current) {
      zipInputRef.current.value = '';
    }
  };

  const failUpload = (message) => {
    setStatus('error');
    setErrorMessage(message);
    onUploadError?.(message);
  };

  const runParser = async (parseFn) => {
    setStatus('parsing');
    setErrorMessage('');
    onUploadStart?.();

    try {
      const result = await parseFn((nextProgress) => {
        setProgress(nextProgress);
      });
      onProjectReady(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse selected project.';
      failUpload(message);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (status === 'parsing') return;

    const items = e.dataTransfer?.items;
    const files = e.dataTransfer?.files;
    if ((!items || items.length === 0) && (!files || files.length === 0)) {
      failUpload(ZERO_FILES_ERROR);
      return;
    }

    await runParser((cb) => parseDataTransferItems(items, files, cb));
  };

  const handleFolderSelect = async (e) => {
    setStatus('parsing');
    setErrorMessage('');
    onUploadStart?.();

    const files = Array.from(e.target.files || []);
    e.target.value = '';

    if (files.length === 0) {
      failUpload(ZERO_FILES_ERROR);
      return;
    }

    try {
      const result = await parseFileList(files, (nextProgress) => {
        setProgress(nextProgress);
      });
      onProjectReady(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse selected folder.';
      failUpload(message);
    }
  };

  const handleZipSelect = async (e) => {
    setStatus('parsing');
    setErrorMessage('');
    onUploadStart?.();

    const files = Array.from(e.target.files || []);
    e.target.value = '';

    if (files.length === 0) {
      failUpload(ZERO_FILES_ERROR);
      return;
    }

    try {
      const result = await parseZipFile(files[0], (nextProgress) => {
        setProgress(nextProgress);
      });
      onProjectReady(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse selected ZIP archive.';
      failUpload(message);
    }
  };

  const handleSelectFolderClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    folderInputRef.current?.click();
  };

  const handleSelectZipClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    zipInputRef.current?.click();
  };

  return (
    <main className="relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-dot-grid px-4 py-6 sm:px-6 lg:px-8">
      {/* Ambient Radial Mesh Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="absolute top-1/3 right-1/5 h-80 w-80 rounded-full bg-violet-600/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto my-auto flex w-full max-w-3xl flex-col gap-6">
        {/* Hero Headline */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-white/70 dark:bg-white/[0.04] backdrop-blur-xl px-3.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 shadow-sm">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>In-Browser Node.js Engine &bull; Auto-Saved Locally</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#F4F4F6] sm:text-4xl">
            Glassmorphism React Studio in Your Browser
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
            Upload a local React project folder or{' '}
            <code className="rounded bg-slate-200/80 dark:bg-white/10 px-1.5 py-0.5 font-mono text-xs text-slate-900 dark:text-zinc-200">
              .zip
            </code>{' '}
            archive. Your workspace persists automatically in IndexedDB, runs{' '}
            <code className="rounded bg-slate-200/80 dark:bg-white/10 px-1.5 py-0.5 font-mono text-xs text-slate-900 dark:text-zinc-200">
              npm install
            </code>
            , and renders a live localhost environment.
          </p>
        </div>

        {/* Centerpiece Glass Dropzone Card */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative rounded-2xl transition-all duration-150 ${
            isDragging
              ? 'border border-indigo-400 bg-indigo-500/15 backdrop-blur-xl shadow-[0_0_0_4px_rgba(99,102,241,0.18)]'
              : 'glass-panel glass-specular hover:border-indigo-500/35'
          }`}
        >
          {/* Hidden Native Inputs */}
          <input
            ref={folderInputRef}
            type="file"
            multiple
            onChange={handleFolderSelect}
            className="sr-only"
            tabIndex={-1}
            aria-label="Select project folder"
          />
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip,application/zip"
            onChange={handleZipSelect}
            className="sr-only"
            tabIndex={-1}
            aria-label="Upload project zip archive"
          />

          <div className="h-auto min-h-[250px] p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4">
            {status === 'idle' && (
              <div className="flex w-full flex-col items-center justify-center text-center gap-4">
                {/* Animated Concentric Glass Icon Ring */}
                <div className="relative flex h-20 w-20 items-center justify-center">
                  <span
                    className={`absolute inset-0 rounded-full border border-indigo-500/20 bg-indigo-500/5 transition-transform duration-300 ${
                      isDragging ? 'scale-125 border-indigo-400/50' : 'scale-100'
                    }`}
                  />
                  <span
                    className={`absolute inset-2 rounded-full border border-cyan-400/25 bg-white/40 dark:bg-white/[0.04] backdrop-blur-md transition-transform duration-300 ${
                      isDragging ? 'scale-110' : 'scale-100'
                    }`}
                  />
                  <UploadCloud className="relative h-7 w-7 text-indigo-600 dark:text-cyan-300" />
                </div>

                <div className="space-y-1.5 max-w-md">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-[#F4F4F6] sm:text-lg">
                    {isDragging
                      ? 'Release folder or ZIP archive to mount'
                      : 'Drag and drop your React project folder or .zip'}
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400 sm:text-sm">
                    Requires a valid <code className="font-mono font-medium text-slate-900 dark:text-zinc-200">package.json</code> at the project root. Automatically strips{' '}
                    <code className="font-mono">node_modules</code>, <code className="font-mono">.git</code>,{' '}
                    <code className="font-mono">dist</code>, <code className="font-mono">build</code>, and platform lockfiles.
                  </p>
                </div>

                <div className="relative z-10 flex w-full sm:w-auto flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSelectFolderClick}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-sm font-medium text-white shadow-[0_6px_20px_rgba(99,102,241,0.3)] transition-opacity hover:opacity-95 active:scale-[0.98]"
                  >
                    <FolderUp className="h-4 w-4 shrink-0" />
                    <span>Select Folder</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSelectZipClick}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.05] backdrop-blur-md px-5 py-2.5 text-sm font-medium text-slate-900 dark:text-[#F4F4F6] transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
                  >
                    <FileArchive className="h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-300" />
                    <span>Upload Project (.zip)</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-zinc-500">
                  Desktop: Select Folder or drag-and-drop. Android/iOS Mobile: Use Upload Project (.zip).
                </p>
              </div>
            )}

            {status === 'parsing' && (
              <div className="w-full space-y-4 py-2 text-left">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCode2 className="h-5 w-5 shrink-0 text-indigo-500" />
                    <span className="font-medium text-slate-900 dark:text-[#F4F4F6]">
                      {progress.phase === 'scanning'
                        ? 'Uploading and scanning project files...'
                        : 'Reading project files...'}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-indigo-600 dark:text-cyan-300">
                    {progress.percent}%
                  </span>
                </div>

                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.06]">
                  <div
                    className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 transition-[width] duration-150 ease-out"
                    style={{ width: `${progress.percent}%` }}
                  >
                    <div className="absolute inset-0 w-1/2 animate-shimmer bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-600 dark:text-zinc-400">
                  <span className="truncate font-mono max-w-full sm:max-w-[60%]">
                    {progress.currentFile || 'Preparing file stream...'}
                  </span>
                  <div className="flex items-center gap-3 shrink-0 font-mono">
                    <span>
                      Valid: <strong className="text-slate-900 dark:text-zinc-200">{progress.processedCount}</strong>
                      {progress.totalCount > 0 ? ` / ${progress.totalCount}` : ''}
                    </span>
                    <span>
                      Skipped: <strong className="text-slate-900 dark:text-zinc-200">{progress.skippedCount}</strong>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {status === 'error' && (
              <div className="flex flex-col items-center py-2 text-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/15 text-rose-500">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-rose-600 dark:text-rose-400">
                  Project Upload Failed
                </h3>
                <p className="max-w-md text-xs leading-relaxed text-slate-600 dark:text-zinc-300 sm:text-sm">
                  {errorMessage}
                </p>
                <button
                  type="button"
                  onClick={resetState}
                  className="relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.06] px-4 py-2 text-xs font-medium text-slate-900 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Try Another Folder or ZIP</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Feature Highlight Glass Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="glass-panel glass-specular rounded-2xl p-4 transition-colors hover:border-indigo-500/40">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6]">
              <Cpu className="h-4 w-4 text-indigo-500 shrink-0" />
              <span>WebContainer WASM Runtime</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
              Boots an isolated Node.js kernel directly inside browser memory via WebAssembly.
            </p>
          </div>

          <div className="glass-panel glass-specular rounded-2xl p-4 transition-colors hover:border-indigo-500/40">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6]">
              <Terminal className="h-4 w-4 text-cyan-500 shrink-0" />
              <span>IndexedDB Refresh Persistence</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
              Saves uploaded projects and edits locally and auto-resumes across refreshes.
            </p>
          </div>

          <div className="glass-panel glass-specular rounded-2xl p-4 transition-colors hover:border-indigo-500/40">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6]">
              <Zap className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Live Terminal &amp; HMR</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
              Edit files in the studio and trigger instant HMR or full server rebuilds.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
