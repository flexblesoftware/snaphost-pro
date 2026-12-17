import { useEffect, useRef, useState } from 'react';
import {
  Layers,
  PanelLeft,
  Play,
  RefreshCw,
  Trash2,
  FolderUp,
  Sun,
  Moon,
  Eye,
  Code2,
  Columns2,
  TerminalSquare
} from 'lucide-react';
import { PipelineStatus } from './PipelineStatus';

export function Header({
  hasProject,
  projectName,
  stage,
  failedStage,
  elapsedMs,
  theme,
  onToggleTheme,
  isExplorerOpen,
  onToggleExplorer,
  desktopViewMode,
  onChangeDesktopViewMode,
  isTerminalOpen,
  onToggleTerminal,
  onRunRebuild,
  onClearTerminal,
  onUploadNewProject,
  isRebuilding,
  hasDirtyFiles
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!confirmOpen) return undefined;
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setConfirmOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [confirmOpen]);

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.09] bg-white/80 dark:bg-[#0E0E16]/80 backdrop-blur-xl px-3 sm:px-4 transition-colors">
      {/* Left: Brand & Explorer Toggle */}
      <div className="flex items-center gap-2 min-w-0 shrink">
        {hasProject && (
          <button
            type="button"
            onClick={onToggleExplorer}
            title={isExplorerOpen ? 'Hide File Explorer' : 'Show File Explorer'}
            className={`hidden md:inline-flex cursor-pointer h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors active:scale-[0.98] ${
              isExplorerOpen
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-cyan-300'
                : 'border-slate-200 dark:border-white/[0.09] bg-slate-50/80 dark:bg-white/[0.04] text-slate-700 dark:text-zinc-300 hover:border-indigo-500/40'
            }`}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-sm shadow-indigo-500/30">
            <Layers className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-[#F4F4F6]">
              <span className="sm:hidden">SnapHost</span>
              <span className="hidden sm:inline">
                SnapHost <span className="text-indigo-500">Pro</span>
              </span>
            </span>
            {hasProject && projectName ? (
              <span className="hidden md:inline-flex max-w-[140px] truncate rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-zinc-300">
                {projectName}
              </span>
            ) : (
              <span className="hidden md:inline-flex rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
                v3 Glass IDE
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Center: Pipeline Status & Elapsed Build Timer */}
      <PipelineStatus
        stage={stage}
        failedStage={failedStage}
        elapsedMs={elapsedMs}
      />

      {/* Right: Workspace Controls & Theme Toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        {hasProject && (
          <>
            {/* Desktop/Tablet View Switcher */}
            <div className="hidden md:flex items-center rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] p-0.5">
              <button
                type="button"
                onClick={() => onChangeDesktopViewMode('preview')}
                title="Preview Only"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                  desktopViewMode === 'preview'
                    ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-[#F4F4F6] shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Preview</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeDesktopViewMode('split')}
                title="Split Code & Preview"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                  desktopViewMode === 'split'
                    ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-[#F4F4F6] shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Split</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeDesktopViewMode('code')}
                title="Code Editor Only"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                  desktopViewMode === 'code'
                    ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-[#F4F4F6] shadow-sm'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Code</span>
              </button>
            </div>

            {/* Terminal Toggle (Tablet/Desktop) */}
            <button
              type="button"
              onClick={onToggleTerminal}
              title={isTerminalOpen ? 'Collapse Terminal' : 'Open Terminal'}
              className={`hidden md:inline-flex cursor-pointer h-8 items-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                isTerminalOpen
                  ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.04] text-slate-700 dark:text-zinc-300 hover:border-indigo-500/40'
              }`}
            >
              <TerminalSquare className="h-3.5 w-3.5" />
            </button>

            {/* Clear Terminal (Desktop) */}
            <button
              type="button"
              onClick={onClearTerminal}
              title="Clear Terminal"
              className="hidden lg:inline-flex cursor-pointer h-8 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.04] px-2.5 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Clear</span>
            </button>

            {/* Run / Rebuild Button */}
            <button
              type="button"
              onClick={onRunRebuild}
              disabled={isRebuilding || stage === 'uploading' || stage === 'booting' || stage === 'mounting' || stage === 'restoring'}
              title="Save Changes & Run / Rebuild Server"
              className="relative inline-flex cursor-pointer h-8 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-2.5 text-xs font-medium text-white shadow-sm transition-opacity hover:opacity-95 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isRebuilding ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span className="hidden lg:inline">Run / Rebuild</span>
              {hasDirtyFiles && !isRebuilding && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#0E0E16] bg-amber-400" />
              )}
            </button>

            {/* Close / New Project Confirmation Popover */}
            <div ref={popoverRef} className="relative">
              <button
                type="button"
                onClick={() => setConfirmOpen((o) => !o)}
                title="Close / New Project"
                className="inline-flex cursor-pointer h-8 items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/15 px-2 lg:px-2.5 text-xs font-medium text-indigo-600 dark:text-indigo-300 transition-colors hover:bg-indigo-500/25 active:scale-[0.98]"
              >
                <FolderUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Project</span>
              </button>

              {confirmOpen && (
                <div className="absolute right-0 top-10 z-50 w-64 glass-panel glass-specular rounded-2xl p-3.5 shadow-2xl">
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F4F6]">
                    Close current project?
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                    This stops the dev server and clears the cached files for{' '}
                    <span className="font-mono font-medium">{projectName}</span> from IndexedDB.
                  </p>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(false)}
                      className="cursor-pointer rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/5"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmOpen(false);
                        onUploadNewProject();
                      }}
                      className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500"
                    >
                      Clear &amp; Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="inline-flex cursor-pointer h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
