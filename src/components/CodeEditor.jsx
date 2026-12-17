import { useMemo, useRef, useState } from 'react';
import {
  Save,
  Play,
  RefreshCw,
  RotateCcw,
  FileCode2,
  WrapText,
  Check,
  FileWarning,
  Zap
} from 'lucide-react';

function detectLanguage(path) {
  if (!path) return 'TEXT';
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const map = {
    js: 'JavaScript',
    jsx: 'JSX',
    ts: 'TypeScript',
    tsx: 'TSX',
    json: 'JSON',
    css: 'CSS',
    scss: 'SCSS',
    html: 'HTML',
    md: 'Markdown',
    svg: 'SVG',
    yml: 'YAML',
    yaml: 'YAML'
  };
  return map[ext] || ext.toUpperCase() || 'TEXT';
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const TOKEN_REGEX =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|export|from|default|const|let|var|function|return|if|else|for|while|switch|case|break|continue|try|catch|finally|throw|async|await|class|extends|new|typeof|instanceof|true|false|null|undefined|void)\b|\b\d+(?:\.\d+)?\b|<\/?[A-Za-z][A-Za-z0-9.]*)/g;

function highlightCode(source) {
  if (!source) return [];
  const tokens = [];
  let lastIndex = 0;

  for (const match of source.matchAll(TOKEN_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ text: source.slice(lastIndex, idx), type: 'plain' });
    }
    const val = match[0];
    let type = 'plain';
    if (val.startsWith('//') || val.startsWith('/*')) {
      type = 'comment';
    } else if (val.startsWith('"') || val.startsWith("'") || val.startsWith('`')) {
      type = 'string';
    } else if (val.startsWith('<')) {
      type = 'tag';
    } else if (/^\d/.test(val)) {
      type = 'number';
    } else {
      type = 'keyword';
    }
    tokens.push({ text: val, type });
    lastIndex = idx + val.length;
  }

  if (lastIndex < source.length) {
    tokens.push({ text: source.slice(lastIndex), type: 'plain' });
  }

  return tokens;
}

const TOKEN_CLASSES = {
  plain: 'text-slate-800 dark:text-zinc-200',
  comment: 'text-slate-400 dark:text-zinc-500 italic',
  string: 'text-emerald-600 dark:text-emerald-400',
  keyword: 'text-indigo-600 dark:text-indigo-400',
  number: 'text-amber-600 dark:text-amber-300',
  tag: 'text-sky-600 dark:text-sky-400'
};

export function CodeEditor({
  filePath,
  content,
  isBinary,
  binarySize,
  isDirty,
  hasAnyDirtyFiles,
  isSaving,
  isRebuilding,
  justSaved,
  autoSaveEnabled,
  onToggleAutoSave,
  onChange,
  onSave,
  onRevert,
  onRunRebuild
}) {
  const [wordWrap, setWordWrap] = useState(false);
  const textareaRef = useRef(null);
  const preRef = useRef(null);
  const gutterRef = useRef(null);

  const lineNumbers = useMemo(() => {
    if (isBinary || typeof content !== 'string') return [1];
    const count = content.split('\n').length;
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [content, isBinary]);

  const highlightedTokens = useMemo(() => {
    if (isBinary || wordWrap || typeof content !== 'string' || content.length > 150000) {
      return null;
    }
    return highlightCode(content);
  }, [content, isBinary, wordWrap]);

  const handleScroll = (e) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (filePath && !isBinary && isDirty && !isSaving) {
        onSave();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isRebuilding) {
        onRunRebuild();
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${content.slice(0, start)}  ${content.slice(end)}`;
      onChange(nextValue);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  if (!filePath) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-white dark:bg-obsidian-950 p-6 text-center min-w-0 min-h-0">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-obsidian-900 text-zinc-400 dark:text-zinc-500">
          <FileCode2 className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
          No File Selected
        </p>
        <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
          Select any file from Files to inspect, edit, and run live HMR or server rebuilds.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col bg-white dark:bg-obsidian-950 min-w-0 min-h-0">
      {/* Editor Top Bar */}
      <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-obsidian-900 px-3 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span className="truncate font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200">
            {filePath}
          </span>
          <span className="hidden sm:inline-flex shrink-0 rounded border border-zinc-200 dark:border-white/10 bg-white dark:bg-obsidian-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
            {detectLanguage(filePath)}
          </span>
          {isDirty && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-300">
              Modified
            </span>
          )}
          {justSaved && !isDirty && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
              <Check className="h-3 w-3" />
              Saved
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isBinary && (
            <>
              <button
                type="button"
                onClick={onToggleAutoSave}
                title={autoSaveEnabled ? 'Auto-Save ON (Live HMR)' : 'Auto-Save OFF'}
                className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                  autoSaveEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                    : 'border-zinc-200 dark:border-white/10 bg-white dark:bg-obsidian-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-obsidian-700'
                }`}
              >
                <Zap className="h-3 w-3" />
                <span className="hidden sm:inline">Auto</span>
              </button>

              <button
                type="button"
                onClick={() => setWordWrap((w) => !w)}
                title="Toggle Word Wrap"
                className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                  wordWrap
                    ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                    : 'border-zinc-200 dark:border-white/10 bg-white dark:bg-obsidian-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-obsidian-700'
                }`}
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>

              {isDirty && (
                <button
                  type="button"
                  onClick={onRevert}
                  title="Revert Unsaved Changes"
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 dark:border-white/10 bg-white dark:bg-obsidian-800 px-2 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 transition-colors hover:bg-zinc-100 dark:hover:bg-obsidian-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="hidden sm:inline">Revert</span>
                </button>
              )}

              <button
                type="button"
                onClick={onSave}
                disabled={!isDirty || isSaving}
                title="Save File (Ctrl+S)"
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-indigo-600 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Save className="h-3 w-3" />
                <span>{isSaving ? 'Saving...' : 'Save'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onRunRebuild}
            disabled={isRebuilding}
            title="Save All & Rebuild Server (Ctrl+Enter)"
            className="relative inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isRebuilding ? (
              <RefreshCw className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            <span>{isRebuilding ? 'Building...' : 'Rebuild'}</span>
            {(isDirty || hasAnyDirtyFiles) && !isRebuilding && (
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-amber-400" />
            )}
          </button>
        </div>
      </div>

      {/* Editor Body */}
      {isBinary ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center min-h-0">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-obsidian-900 text-zinc-500 dark:text-zinc-400">
            <FileWarning className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Binary Asset Preview Unavailable
          </p>
          <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
            {filePath} ({formatBytes(binarySize || 0)})
          </p>
        </div>
      ) : (
        <div className="relative flex flex-1 min-h-0 min-w-0 overflow-hidden bg-white dark:bg-obsidian-950">
          {/* Line Numbers Gutter */}
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-12 shrink-0 select-none overflow-hidden border-r border-zinc-200 dark:border-white/5 bg-zinc-50/70 dark:bg-obsidian-900/50 py-3 pr-2.5 text-right font-mono text-[12px] leading-[21px] text-zinc-400 dark:text-zinc-600"
          >
            {lineNumbers.map((num) => (
              <div key={num}>{num}</div>
            ))}
          </div>

          {/* Syntax Overlay + Editable Textarea */}
          <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
            {highlightedTokens && (
              <pre
                ref={preRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre px-4 py-3 font-mono text-[13px] leading-[21px] [font-variant-ligatures:none]"
              >
                {highlightedTokens.map((tok, idx) => (
                  <span key={idx} className={TOKEN_CLASSES[tok.type]}>
                    {tok.text}
                  </span>
                ))}
                {'\n'}
              </pre>
            )}

            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => onChange(e.target.value)}
              onScroll={handleScroll}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              wrap={wordWrap ? 'soft' : 'off'}
              className={`relative z-10 h-full w-full resize-none border-0 bg-transparent px-4 py-3 font-mono text-[13px] leading-[21px] [font-variant-ligatures:none] focus:outline-none ${
                highlightedTokens
                  ? 'text-transparent caret-zinc-900 dark:caret-white selection:bg-indigo-500/25'
                  : 'text-zinc-800 dark:text-zinc-100'
              } ${wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre overflow-auto'}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
