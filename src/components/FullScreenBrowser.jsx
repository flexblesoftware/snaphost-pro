import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  RotateCw,
  Play,
  RefreshCw,
  TerminalSquare
} from 'lucide-react';
import { BuildPipelineCard } from './BuildPipelineCard';
import { buildPreviewUrl } from '../lib/webcontainer';

export function FullScreenBrowser({
  isOpen,
  projectName,
  serverUrl,
  serverPort,
  buildNonce = 0,
  stage,
  failedStage,
  elapsedMs,
  errorMessage,
  crashLogs,
  isRebuilding,
  onClose,
  onRunRebuild,
  onOpenTerminal
}) {
  const [iframeKey, setIframeKey] = useState(0);
  const [isIframeLoading, setIsIframeLoading] = useState(true);
  const loadTimerRef = useRef(null);

  const isLive = stage === 'live' && Boolean(serverUrl);
  const previewSrc = buildPreviewUrl(serverUrl, buildNonce, iframeKey);

  useEffect(() => {
    if (isOpen && isLive) {
      setIsIframeLoading(true);
    }
    return () => {
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
      }
    };
  }, [isOpen, isLive, serverUrl, buildNonce, iframeKey]);

  if (!isOpen) {
    return null;
  }

  const handleReload = () => {
    if (!isLive) return;
    setIsIframeLoading(true);
    setIframeKey((k) => k + 1);
  };

  const handleRebuildClick = () => {
    setIsIframeLoading(true);
    onRunRebuild();
  };

  const handleIframeLoad = () => {
    if (loadTimerRef.current) {
      clearTimeout(loadTimerRef.current);
    }
    loadTimerRef.current = setTimeout(() => {
      setIsIframeLoading(false);
    }, 450);
  };

  return (
    <div className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-slate-50 dark:bg-[#050509] pb-[env(safe-area-inset-bottom)]">
      {/* Compact Floating Glass Top Browser Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.09] bg-white/85 dark:bg-[#0E0E16]/85 backdrop-blur-xl px-2.5 sm:px-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] px-2.5 text-xs font-medium text-slate-800 dark:text-[#F4F4F6] transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden xs:inline sm:inline">Back to Studio</span>
        </button>

        {/* Virtual Localhost Address Pill */}
        <div className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] px-3 py-1 min-w-0">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isLive
                ? 'bg-emerald-500'
                : stage === 'error'
                ? 'bg-rose-500'
                : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span className="truncate font-mono text-xs text-slate-700 dark:text-zinc-200">
            {isLive
              ? `localhost:${serverPort || 3000}`
              : stage === 'error'
              ? 'Server Error'
              : 'Building...'}
          </span>
        </div>

        {/* View Terminal Logs, Reload & Rebuild Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTerminal}
            title="View Terminal Logs"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] px-2 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
          >
            <TerminalSquare className="h-3.5 w-3.5 text-indigo-500" />
            <span className="hidden md:inline">View Terminal Logs</span>
          </button>

          <button
            type="button"
            onClick={handleReload}
            disabled={!isLive}
            title="Reload Website"
            aria-label="Reload Website"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] text-slate-700 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRebuildClick}
            disabled={isRebuilding}
            title="Rebuild Server"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-2.5 text-xs font-medium text-white shadow-sm transition-opacity hover:opacity-95 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isRebuilding ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Rebuild</span>
          </button>
        </div>
      </header>

      {/* Full-Screen Live Website Canvas */}
      <div className="relative flex-1 w-full min-h-0 overflow-hidden bg-white dark:bg-[#050509]">
        {isLive ? (
          <>
            <iframe
              key={`${serverUrl}-${buildNonce}-${iframeKey}`}
              src={previewSrc}
              title="Live Localhost Preview"
              allow="cross-origin-isolated; clipboard-read; clipboard-write"
              onLoad={handleIframeLoad}
              className="w-full h-full border-0 bg-white"
            />

            {/* Glassmorphism Loading Overlay until React hydration completes */}
            <AnimatePresence>
              {isIframeLoading && (
                <motion.div
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-50/85 dark:bg-[#050509]/85 backdrop-blur-xl p-6 text-center"
                >
                  <div className="w-full max-w-sm glass-panel glass-specular rounded-2xl p-6 space-y-4">
                    <div className="relative mx-auto flex h-14 w-14 items-center justify-center">
                      <span className="absolute inset-0 rounded-full border-2 border-indigo-500/25" />
                      <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-500 border-r-cyan-400 animate-spin" />
                      <span className="h-3 w-3 rounded-full bg-indigo-500 animate-pulse" />
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#F4F4F6]">
                        Connecting to localhost:{serverPort || 3000} &amp; compiling modules...
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Waiting for initial render &amp; module hydration
                      </p>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div className="h-full w-1/2 animate-shimmer rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400" />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-dot-grid p-4 sm:p-6">
            <BuildPipelineCard
              projectName={projectName}
              stage={stage}
              failedStage={failedStage}
              elapsedMs={elapsedMs}
              errorMessage={errorMessage}
              crashLogs={crashLogs}
              isRebuilding={isRebuilding}
              onOpenTerminal={onOpenTerminal}
              onRetry={handleRebuildClick}
            />
          </div>
        )}
      </div>
    </div>
  );
}
