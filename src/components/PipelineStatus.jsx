import {
  CheckCircle2,
  Circle,
  Loader2,
  AlertCircle,
  Clock
} from 'lucide-react';

export const PIPELINE_STEPS = [
  { key: 'idle', label: 'Idle', shortLabel: 'Idle' },
  { key: 'uploading', label: 'Uploading', shortLabel: 'Upload' },
  { key: 'booting', label: 'Booting Engine', shortLabel: 'Boot' },
  { key: 'installing', label: 'Installing Packages', shortLabel: 'Install' },
  { key: 'starting', label: 'Starting Server', shortLabel: 'Start' },
  { key: 'live', label: 'Live', shortLabel: 'Live' }
];

const STEP_INDEX = PIPELINE_STEPS.reduce((acc, step, idx) => {
  acc[step.key] = idx;
  return acc;
}, {});

function formatSeconds(ms) {
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}

export function PipelineStatus({ stage, failedStage, elapsedMs }) {
  const isError = stage === 'error';
  const isRebuilding = stage === 'rebuilding';
  const isRestoring = stage === 'restoring';
  const isMounting = stage === 'mounting';
  const mappedKey = isError
    ? failedStage || 'booting'
    : isRebuilding
    ? 'starting'
    : isRestoring || isMounting
    ? 'booting'
    : stage;

  const activeIndex = STEP_INDEX[mappedKey] ?? 0;
  const currentStep = PIPELINE_STEPS[activeIndex] || PIPELINE_STEPS[0];

  const shortText = isError
    ? 'Error'
    : isRebuilding
    ? 'Rebuild'
    : isRestoring
    ? 'Restore'
    : isMounting
    ? 'Mount'
    : currentStep.shortLabel;

  const fullText = isError
    ? `Error (${currentStep.label})`
    : isRebuilding
    ? 'Rebuilding'
    : isRestoring
    ? 'Restoring'
    : isMounting
    ? 'Mounting Files'
    : currentStep.label;

  return (
    <div className="flex items-center shrink-0">
      {/* Compact status pill for mobile & tablet (< xl) */}
      <div className="flex xl:hidden items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#13131D] px-2.5 py-1 text-xs">
        {isError ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
        ) : stage === 'live' ? (
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
        ) : stage === 'idle' ? (
          <Circle className="h-3 w-3 shrink-0 text-slate-400 dark:text-zinc-500" />
        ) : (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-500" />
        )}

        <span className="md:hidden font-medium text-slate-800 dark:text-[#F4F4F6]">
          {shortText}
        </span>
        <span className="hidden md:inline font-medium text-slate-800 dark:text-[#F4F4F6]">
          {fullText}
        </span>

        {elapsedMs > 0 && (
          <span className="hidden sm:inline-flex items-center gap-1 border-l border-slate-300 dark:border-white/10 pl-1.5 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
            <Clock className="h-3 w-3" />
            {formatSeconds(elapsedMs)}
          </span>
        )}
      </div>

      {/* Full pipeline bar for desktop xl+ */}
      <div className="hidden xl:flex items-center gap-1 rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#13131D] px-2.5 py-1">
        {PIPELINE_STEPS.map((step, index) => {
          const isCompleted =
            !isError && (stage === 'live' ? index <= activeIndex : index < activeIndex);
          const isActive =
            !isError && stage !== 'live' && index === activeIndex && stage !== 'idle';
          const isCurrentIdle = stage === 'idle' && index === 0;
          const isFailedHere = isError && index === activeIndex;

          const stepLabel =
            isRebuilding && step.key === 'starting'
              ? 'Rebuilding'
              : isRestoring && step.key === 'booting'
              ? 'Restoring'
              : step.label;

          return (
            <div key={step.key} className="flex items-center">
              <div
                className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  isFailedHere
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                    : isActive
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30'
                    : isCompleted
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isCurrentIdle
                    ? 'bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-[#F4F4F6]'
                    : 'text-slate-400 dark:text-zinc-500'
                }`}
              >
                {isFailedHere ? (
                  <AlertCircle className="h-3 w-3 shrink-0" />
                ) : isActive ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                ) : isCompleted ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                ) : (
                  <Circle className="h-2.5 w-2.5 shrink-0" />
                )}
                <span className="whitespace-nowrap">{stepLabel}</span>
              </div>

              {index < PIPELINE_STEPS.length - 1 && (
                <div
                  className={`mx-0.5 h-px w-2.5 transition-colors ${
                    index < activeIndex && !isError
                      ? 'bg-emerald-500/60'
                      : 'bg-slate-300 dark:bg-white/10'
                  }`}
                />
              )}
            </div>
          );
        })}

        {elapsedMs > 0 && (
          <div className="ml-1.5 flex items-center gap-1 border-l border-slate-200 dark:border-white/10 pl-2 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
            <Clock className="h-3 w-3" />
            <span>{formatSeconds(elapsedMs)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
