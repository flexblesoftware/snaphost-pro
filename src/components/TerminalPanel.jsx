import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { TerminalSquare, Trash2, ChevronDown, ChevronUp } from 'lucide-react';

const DARK_THEME = {
  background: '#050509',
  foreground: '#F4F4F6',
  cursor: '#818cf8',
  cursorAccent: '#050509',
  selectionBackground: 'rgba(99, 102, 241, 0.3)',
  black: '#18181b',
  red: '#f43f5e',
  green: '#10b981',
  yellow: '#f59e0b',
  blue: '#60a5fa',
  magenta: '#c084fc',
  cyan: '#22d3ee',
  white: '#e4e4e7',
  brightBlack: '#52525b',
  brightRed: '#fb7185',
  brightGreen: '#34d399',
  brightYellow: '#fbbf24',
  brightBlue: '#93c5fd',
  brightMagenta: '#d8b4fe',
  brightCyan: '#67e8f9',
  brightWhite: '#ffffff'
};

const LIGHT_THEME = {
  background: '#ffffff',
  foreground: '#1e293b',
  cursor: '#4f46e5',
  cursorAccent: '#ffffff',
  selectionBackground: 'rgba(79, 70, 229, 0.2)',
  black: '#0f172a',
  red: '#e11d48',
  green: '#059669',
  yellow: '#d97706',
  blue: '#2563eb',
  magenta: '#9333ea',
  cyan: '#0891b2',
  white: '#f8fafc',
  brightBlack: '#64748b',
  brightRed: '#f43f5e',
  brightGreen: '#10b981',
  brightYellow: '#f59e0b',
  brightBlue: '#3b82f6',
  brightMagenta: '#a855f7',
  brightCyan: '#06b6d4',
  brightWhite: '#ffffff'
};

const MAX_REPLAY_CHUNKS = 400;

export const TerminalPanel = forwardRef(function TerminalPanel(
  {
    theme,
    processLabel,
    isOpen,
    onToggleCollapse,
    onClear,
    onTerminalInput,
    showCollapseButton = true
  },
  ref
) {
  const containerRef = useRef(null);
  const termRef = useRef(null);
  const fitAddonRef = useRef(null);
  const replayBufferRef = useRef([]);
  const onInputRef = useRef(onTerminalInput);

  onInputRef.current = onTerminalInput;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const term = new Terminal({
      convertEol: true,
      cursorBlink: true,
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      fontSize: 12,
      lineHeight: 1.4,
      scrollback: 5000,
      theme: theme === 'dark' ? DARK_THEME : LIGHT_THEME
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(el);

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Replay buffered chunks if stream output arrived before xterm mounted
    if (replayBufferRef.current.length > 0) {
      for (const chunk of replayBufferRef.current) {
        term.write(chunk);
      }
    }

    const safeFit = () => {
      if (!containerRef.current) return;
      const { clientWidth, clientHeight } = containerRef.current;
      if (clientWidth > 20 && clientHeight > 20) {
        try {
          fitAddon.fit();
        } catch {
          // Ignore transient fit errors while hidden
        }
      }
    };

    const rafId = requestAnimationFrame(safeFit);
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(safeFit);
    });
    observer.observe(el);

    const dataDisposable = term.onData((data) => {
      onInputRef.current?.(data);
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      dataDisposable.dispose();
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = theme === 'dark' ? DARK_THEME : LIGHT_THEME;
    }
  }, [theme]);

  useEffect(() => {
    if (isOpen && fitAddonRef.current && containerRef.current) {
      const rafId = requestAnimationFrame(() => {
        const { clientWidth, clientHeight } = containerRef.current || {};
        if (clientWidth > 20 && clientHeight > 20) {
          try {
            fitAddonRef.current.fit();
          } catch {
            // Ignore transient fit error
          }
        }
      });
      return () => cancelAnimationFrame(rafId);
    }
    return undefined;
  }, [isOpen]);

  useImperativeHandle(ref, () => ({
    write(chunk) {
      replayBufferRef.current.push(chunk);
      if (replayBufferRef.current.length > MAX_REPLAY_CHUNKS) {
        replayBufferRef.current.shift();
      }
      termRef.current?.write(chunk);
    },
    writeln(line) {
      const withBreak = `${line}\r\n`;
      replayBufferRef.current.push(withBreak);
      if (replayBufferRef.current.length > MAX_REPLAY_CHUNKS) {
        replayBufferRef.current.shift();
      }
      termRef.current?.writeln(line);
    },
    clear() {
      replayBufferRef.current = [];
      termRef.current?.clear();
    },
    focus() {
      termRef.current?.focus();
    },
    getDimensions() {
      if (!termRef.current) return { cols: 80, rows: 24 };
      return {
        cols: termRef.current.cols || 80,
        rows: termRef.current.rows || 24
      };
    }
  }));

  return (
    <div className="flex h-full w-full flex-col bg-white dark:bg-obsidian-950 min-w-0 min-h-0">
      {/* Terminal Header Bar */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-obsidian-900 px-3">
        <div className="flex items-center gap-2 min-w-0">
          <TerminalSquare className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Terminal
          </span>
          {processLabel && (
            <span className="truncate rounded border border-zinc-200 dark:border-white/10 bg-white dark:bg-obsidian-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              {processLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              replayBufferRef.current = [];
              termRef.current?.clear();
              onClear?.();
            }}
            title="Clear Terminal Output"
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 text-[11px] text-zinc-500 dark:text-zinc-400 transition-colors hover:bg-zinc-200/70 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <Trash2 className="h-3 w-3" />
            <span className="hidden sm:inline">Clear</span>
          </button>

          {showCollapseButton && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isOpen ? 'Collapse Terminal' : 'Expand Terminal'}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-zinc-500 dark:text-zinc-400 transition-colors hover:bg-zinc-200/70 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Xterm Mount Container */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 min-w-0 overflow-hidden bg-white dark:bg-obsidian-950"
      />
    </div>
  );
});
