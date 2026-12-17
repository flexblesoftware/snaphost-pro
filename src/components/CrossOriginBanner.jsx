import { ShieldAlert, RefreshCw, Terminal } from 'lucide-react';

export function CrossOriginBanner({ onRecheck }) {
  return (
    <div className="mx-3 mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-amber-950 dark:text-amber-100">
              Cross-Origin Isolation Required (window.crossOriginIsolated is false)
            </p>
            <p className="leading-relaxed text-amber-800/90 dark:text-amber-200/80">
              WebContainers require <code className="font-mono font-medium">SharedArrayBuffer</code>, which browsers only enable when the document is served with both{' '}
              <code className="rounded bg-amber-500/15 px-1 py-0.5 font-mono">Cross-Origin-Opener-Policy: same-origin</code> and{' '}
              <code className="rounded bg-amber-500/15 px-1 py-0.5 font-mono">Cross-Origin-Embedder-Policy: require-corp</code>.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-amber-800/80 dark:text-amber-300/80">
              <span className="inline-flex items-center gap-1 font-mono">
                <Terminal className="h-3.5 w-3.5" />
                Verify vite.config.js (dev/preview) or firebase.json (hosting) headers.
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRecheck}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-amber-500/40 bg-amber-500/20 px-3 py-1.5 font-medium text-amber-950 transition hover:bg-amber-500/30 dark:text-amber-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Reload &amp; Recheck</span>
        </button>
      </div>
    </div>
  );
}
