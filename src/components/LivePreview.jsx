import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  RotateCw,
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Globe,
  TerminalSquare,
  Play,
  RefreshCw
} from 'lucide-react';
import { BuildPipelineCard } from './BuildPipelineCard';
import { buildPreviewUrl } from '../lib/webcontainer';

const VIEWPORTS = [
  { key: 'desktop', label: 'Desktop (100%)', width: '100%', icon: Monitor },
  { key: 'tablet', label: 'Tablet (768px)', width: '768px', icon: Tablet },
  { key: 'mobile', label: 'Mobile (375px)', width: '375px', icon: Smartphone }
];

export function LivePreview({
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
  onExpandFullScreen,
  onOpenTerminal,
  onRunRebuild
}) {
  const [viewport, setViewport] = useState('desktop');
  const [iframeKey, setIframeKey] = useState(0);
  const [isIframeLoading, setIsIframeLoading] = useState(true);
  const loadTimerRef = useRef(null);

  const isLive = stage === 'live' && Boolean(serverUrl);
  const activeViewport = VIEWPORTS.find((v) => v.key === viewport) || VIEWPORTS[0];
  const previewSrc = buildPreviewUrl(serverUrl, buildNonce, iframeKey);

  useEffect(() => {
    if (isLive) {
      setIsIframeLoading(true);
    }
    return () => {
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
      }
    };
  }, [isLive, serverUrl, buildNonce, iframeKey]);

  const statusColor =
    stage === 'live'
      ? 'bg-emerald-500'
      : stage === 'error'
      ? 'bg-rose-500'
      : stage === 'idle'
      ? 'bg-slate-400 dark:bg-zinc-500'
      : 'bg-amber-400 animate-pulse';

  const statusLabel =
    isLive && serverPort
      ? `localhost:${serverPort}`
      : stage === 'restoring'
      ? 'Restoring workspace from IndexedDB...'
      : stage === 'booting'
      ? 'Booting WebContainer runtime...'
      : stage === 'installing'
      ? 'Running npm install...'
      : stage === 'starting'
      ? 'Starting development server...'
      : stage === 'rebuilding'
      ? 'Rebuilding application...'
      : stage === 'error'
      ? 'Server startup error'
      : 'Waiting for server';

  const handleReload = () => {
    if (!isLive) return;
    setIsIframeLoading(true);
    setIframeKey((k) => k + 1);
  };

  const handleRebuild = () => {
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
    <div className="flex h-full w-full flex-col bg-slate-100/70 dark:bg-[#050509] min-w-0 min-h-0">
      {/* Mini-Browser Glass Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.09] bg-white/80 dark:bg-[#0E0E16]/80 backdrop-blur-xl px-2.5 sm:px-3">
        {/* Reload + Virtual Address Bar */}
        <div className="flex flex-1 items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleReload}
            disabled={!isLive}
            title="Reload Preview"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.05] text-slate-600 dark:text-zinc-300 transition-colors hover:border-indigo-500/40 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.04] px-2.5 py-1 min-w-0">
            <span className={`h-2 w-2 shrink-0 rounded-full ${statusColor}`} />
            <Globe className="hidden sm:block h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
            <span className="truncate font-mono text-xs text-slate-700 dark:text-zinc-300">
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Viewport Switcher, Terminal Logs, Run/Rebuild & Full-Screen Expand */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] p-0.5">
            {VIEWPORTS.map((vp) => {
              const Icon = vp.icon;
              const active = viewport === vp.key;
              return (
                <button
                  key={vp.key}
                  type="button"
                  onClick={() => setViewport(vp.key)}
                  title={vp.label}
                  className={`inline-flex h-6 w-7 cursor-pointer items-center justify-center rounded-md transition-colors ${
                    active
                      ? 'bg-white dark:bg-white/[0.12] text-indigo-600 dark:text-cyan-300 shadow-sm'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenTerminal}
            title="View Terminal Logs"
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.05] px-2 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
          >
            <TerminalSquare className="h-3.5 w-3.5 text-indigo-500" />
            <span className="hidden xl:inline">Logs</span>
          </button>

          <button
            type="button"
            onClick={handleRebuild}
            disabled={isRebuilding || stage === 'uploading' || stage === 'booting' || stage === 'mounting' || stage === 'restoring'}
            title="Run / Rebuild"
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-500 px-2.5 text-xs font-medium text-white shadow-sm transition-opacity hover:opacity-95 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isRebuilding ? (
              <RefreshCw className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            <span className="hidden xl:inline">Run / Rebuild</span>
          </button>

          <button
            type="button"
            onClick={onExpandFullScreen}
            disabled={!isLive}
            title="Full-Screen Browser View"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.05] text-slate-600 dark:text-zinc-300 transition-colors hover:border-indigo-500/40 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="relative flex flex-1 min-h-0 min-w-0 items-stretch justify-center overflow-auto bg-dot-grid p-0 sm:p-3">
        {isLive ? (
          <div
            style={{
              width: activeViewport.width,
              maxWidth: activeViewport.key === 'desktop' ? '100%' : activeViewport.width
            }}
            className={`relative h-full shrink-0 overflow-hidden bg-white transition-all duration-150 ${
              activeViewport.key === 'desktop'
                ? 'rounded-none sm:rounded-xl border border-slate-200 dark:border-white/10 shadow-2xl'
                : 'rounded-2xl border-2 border-slate-300 dark:border-white/15 shadow-2xl'
            }`}
          >
            <iframe
              key={`${serverUrl}-${buildNonce}-${iframeKey}`}
              src={previewSrc}
              title="Live Localhost Preview"
              allow="cross-origin-isolated; clipboard-read; clipboard-write"
              onLoad={handleIframeLoad}
              className="w-full h-full border-0 bg-white"
            />

            {/* Glassmorphism Loading Overlay until hydrated */}
            <AnimatePresence>
              {isIframeLoading && (
                <motion.div
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-50/85 dark:bg-[#050509]/85 backdrop-blur-xl p-6 text-center"
                >
                  <div className="w-full max-w-sm glass-panel glass-specular rounded-2xl p-6 space-y-4">
                    <div className="relative mx-auto flex h-12 w-12 items-center justify-center">
                      <span className="absolute inset-0 rounded-full border-2 border-indigo-500/25" />
                      <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-500 border-r-cyan-400 animate-spin" />
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-pulse" />
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-[#F4F4F6]">
                        Connecting to localhost:{serverPort || 3000} &amp; compiling modules...
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Waiting for initial React render
                      </p>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div className="h-full w-1/2 animate-shimmer rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400" />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center overflow-y-auto p-3 sm:p-6">
            <BuildPipelineCard
              projectName={projectName}
              stage={stage}
              failedStage={failedStage}
              elapsedMs={elapsedMs}
              errorMessage={errorMessage}
              crashLogs={crashLogs}
              isRebuilding={isRebuilding}
              onOpenTerminal={onOpenTerminal}
              onRetry={handleRebuild}
            />
          </div>
        )}
      </div>
    </div>
  );
}
