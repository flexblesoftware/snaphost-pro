import { useState } from 'react';
import { Copy, Check, Play, TerminalSquare, RefreshCw } from 'lucide-react';
import { ChromeIcon } from './ChromeIcon';
import { BuildPipelineCard } from './BuildPipelineCard';

export function MobileServerLaunchpad({
  projectName,
  stage,
  failedStage,
  elapsedMs,
  serverUrl,
  serverPort,
  errorMessage,
  crashLogs,
  isRebuilding,
  onRunRebuild,
  onOpenTerminal,
  onOpenLiveWebsite
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    if (!serverUrl) return;
    try {
      await navigator.clipboard.writeText(serverUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore if clipboard access denied
    }
  };

  return (
    <div className="relative flex flex-1 min-h-0 w-full flex-col overflow-y-auto overflow-x-hidden bg-slate-50 dark:bg-[#050509] bg-dot-grid px-4 py-6">
      <div className="mx-auto my-auto flex w-full max-w-md flex-col items-center">
        {stage === 'live' && serverUrl ? (
          <div className="w-full glass-panel glass-specular rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>localhost:{serverPort || 3000}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                {(Math.max(0, elapsedMs) / 1000).toFixed(1)}s
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-[#F4F4F6]">
                {projectName || 'Localhost Server Ready'}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                Your WebContainer Node.js dev server is live. Launch the full-screen preview below with live module loading.
              </p>
            </div>

            {/* Monospace URL Box + Copy */}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#050509]/70 p-2.5">
              <span className="flex-1 truncate font-mono text-xs text-slate-800 dark:text-zinc-200">
                {serverUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-800 dark:text-zinc-200 transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>

            {/* Glowing Primary CTA: Open in Chrome Preview */}
            <button
              type="button"
              onClick={onOpenLiveWebsite}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_6px_24px_rgba(99,102,241,0.38)] transition-opacity hover:opacity-95 active:scale-[0.98]"
            >
              <ChromeIcon className="h-5 w-5 shrink-0" />
              <span>Open in Chrome Preview</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onRunRebuild}
                disabled={isRebuilding}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6] transition-colors hover:border-indigo-500/40 active:scale-[0.98] disabled:opacity-50"
              >
                {isRebuilding ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-500" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-emerald-500" />
                )}
                <span>Run / Rebuild</span>
              </button>

              <button
                type="button"
                onClick={onOpenTerminal}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300/80 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6] transition-colors hover:border-indigo-500/40 active:scale-[0.98]"
              >
                <TerminalSquare className="h-3.5 w-3.5 text-indigo-500" />
                <span>Terminal</span>
              </button>
            </div>
          </div>
        ) : (
          <BuildPipelineCard
            projectName={projectName}
            stage={stage}
            failedStage={failedStage}
            elapsedMs={elapsedMs}
            errorMessage={errorMessage}
            crashLogs={crashLogs}
            isRebuilding={isRebuilding}
            onOpenTerminal={onOpenTerminal}
            onRetry={onRunRebuild}
          />
        )}
      </div>
    </div>
  );
}
