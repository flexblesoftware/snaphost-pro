import { motion } from 'framer-motion';
import {
  Loader2,
  AlertCircle,
  TerminalSquare,
  RotateCw,
  Clock
} from 'lucide-react';

const STAGES = [
  {
    key: 'mounting',
    label: 'Mounting Files',
    subtitle: 'Creating virtual workspace tree...'
  },
  {
    key: 'installing',
    label: 'Installing Packages',
    subtitle: 'Resolving dependencies in browser...'
  },
  {
    key: 'starting',
    label: 'Starting Dev Server',
    subtitle: 'Initializing Vite / React bundler...'
  },
  {
    key: 'live',
    label: 'Server Ready',
    subtitle: 'Live localhost server active'
  }
];

function getPipelineMetrics(stage, failedStage) {
  const effective = stage === 'error' ? failedStage || 'mounting' : stage;

  switch (effective) {
    case 'uploading':
      return { index: 0, percent: 12 };
    case 'restoring':
    case 'booting':
      return { index: 0, percent: 22 };
    case 'mounting':
      return { index: 0, percent: 35 };
    case 'installing':
      return { index: 1, percent: 65 };
    case 'starting':
    case 'rebuilding':
      return { index: 2, percent: 88 };
    case 'live':
      return { index: 3, percent: 100 };
    default:
      return { index: 0, percent: 10 };
  }
}

function AnimatedCheckmark() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
      <motion.path
        d="M3.5 8.5L6.5 11.5L12.5 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      />
    </svg>
  );
}

export function BuildPipelineCard({
  projectName,
  stage,
  failedStage,
  elapsedMs,
  errorMessage,
  crashLogs,
  isRebuilding,
  onOpenTerminal,
  onRetry
}) {
  const isError = stage === 'error';
  const { index: activeIndex, percent } = getPipelineMetrics(stage, failedStage);
  const formattedTime = `${(Math.max(0, elapsedMs) / 1000).toFixed(1)}s`;

  if (isError) {
    return (
      <div className="w-full max-w-xl glass-panel glass-specular rounded-2xl border-rose-500/35 p-5 sm:p-6 text-left">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/15 text-rose-500">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-400">
              Build Pipeline Failed
            </h3>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-zinc-300 break-words">
              {errorMessage || 'Process exited with a non-zero status code.'}
            </p>
          </div>
        </div>

        {crashLogs && crashLogs.length > 0 && (
          <div className="mt-4">
            <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Last Process Output ({crashLogs.length} lines)
            </div>
            <pre className="max-h-48 overflow-auto rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#050509]/90 p-3 font-mono text-[11px] leading-relaxed text-rose-700 dark:text-rose-300 whitespace-pre-wrap break-words">
              {crashLogs.join('\n')}
            </pre>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenTerminal}
            className="inline-flex flex-1 sm:flex-initial cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6] transition-colors hover:bg-slate-200 dark:hover:bg-white/10 active:scale-[0.98]"
          >
            <TerminalSquare className="h-3.5 w-3.5" />
            <span>Open Terminal</span>
          </button>

          <button
            type="button"
            onClick={onRetry}
            disabled={isRebuilding}
            className="inline-flex flex-1 sm:flex-initial cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-500/25 transition-opacity hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isRebuilding ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl glass-panel glass-specular rounded-2xl p-5 sm:p-6">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-400">
            WebContainer Build Pipeline
          </span>
          <h2 className="truncate text-base font-semibold text-slate-900 dark:text-[#F4F4F6]">
            {projectName || 'React Workspace'}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] text-slate-700 dark:text-zinc-300">
            <Clock className="h-3 w-3 text-indigo-500" />
            <span>{formattedTime}</span>
          </span>
          <span className="font-mono text-sm font-semibold text-indigo-600 dark:text-cyan-300">
            {percent}%
          </span>
        </div>
      </div>

      {/* Glowing Animated Overall Progress Bar */}
      <div className="relative mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.06]">
        <motion.div
          className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400"
          initial={{ width: '0%' }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <div className="absolute inset-0 w-1/2 animate-shimmer bg-gradient-to-r from-transparent via-white/35 to-transparent" />
        </motion.div>
      </div>

      {/* 4 Connected Animated Pipeline Stages */}
      <div className="mt-5 space-y-1">
        {STAGES.map((item, idx) => {
          const isCompleted = stage === 'live' ? idx <= activeIndex : idx < activeIndex;
          const isActive = stage !== 'live' && idx === activeIndex;
          const isLast = idx === STAGES.length - 1;

          return (
            <div key={item.key} className="relative">
              <div
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                  isActive
                    ? 'border-indigo-500/45 bg-indigo-500/10 shadow-[0_0_20px_rgba(99,102,241,0.16)]'
                    : isCompleted
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-slate-200/70 dark:border-white/[0.07] bg-slate-50/60 dark:bg-white/[0.02]'
                }`}
              >
                {/* Stage Icon Node */}
                <div
                  className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isCompleted
                      ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                      : isActive
                      ? 'border-cyan-400/50 bg-indigo-500/20 text-indigo-600 dark:text-cyan-300'
                      : 'border-slate-300 dark:border-white/10 bg-white/50 dark:bg-white/[0.03] text-slate-400 dark:text-zinc-600'
                  }`}
                >
                  {isActive && (
                    <span className="absolute inset-0 rounded-full border border-indigo-400/60 animate-ping" />
                  )}
                  {isCompleted ? (
                    <AnimatedCheckmark />
                  ) : isActive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </div>

                {/* Stage Title & Live Subtitle */}
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-semibold ${
                      isCompleted
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : isActive
                        ? 'text-slate-900 dark:text-[#F4F4F6]'
                        : 'text-slate-500 dark:text-zinc-500'
                    }`}
                  >
                    {item.label}
                  </div>
                  {isActive && (
                    <div className="truncate text-[11px] text-indigo-700/85 dark:text-cyan-300/80">
                      {item.subtitle}
                    </div>
                  )}
                </div>

                <span
                  className={`text-[10px] font-mono uppercase tracking-wider ${
                    isCompleted
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : isActive
                      ? 'text-indigo-600 dark:text-cyan-300'
                      : 'text-slate-400 dark:text-zinc-600'
                  }`}
                >
                  {isCompleted ? 'Done' : isActive ? 'Active' : 'Queued'}
                </span>
              </div>

              {/* Animated Connector Line */}
              {!isLast && (
                <div className="ml-[26px] h-2.5 w-0.5 overflow-hidden bg-slate-200 dark:bg-white/10">
                  <motion.div
                    className="w-full bg-gradient-to-b from-emerald-400 to-indigo-500"
                    initial={{ height: '0%' }}
                    animate={{ height: isCompleted ? '100%' : isActive ? '50%' : '0%' }}
                    transition={{ duration: 0.35 }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* View Live Terminal Action */}
      <button
        type="button"
        onClick={onOpenTerminal}
        className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300/80 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-[#F4F4F6] transition-colors hover:border-indigo-500/40 hover:bg-slate-200/80 dark:hover:bg-white/[0.08] active:scale-[0.98]"
      >
        <TerminalSquare className="h-4 w-4 text-indigo-500" />
        <span>View Terminal Logs</span>
      </button>
    </div>
  );
}
