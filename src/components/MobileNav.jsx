import { Server, FolderTree, Code2, TerminalSquare } from 'lucide-react';

const TABS = [
  { key: 'server', label: 'Server', icon: Server },
  { key: 'files', label: 'Files', icon: FolderTree },
  { key: 'code', label: 'Code', icon: Code2 },
  { key: 'terminal', label: 'Terminal', icon: TerminalSquare }
];

export function MobileNav({ activeTab, onChangeTab, hasDirtyFiles, isLive }) {
  return (
    <nav
      aria-label="Workspace navigation"
      className="md:hidden shrink-0 border-t border-slate-200/80 dark:border-white/[0.09] bg-white/85 dark:bg-[#0E0E16]/85 backdrop-blur-xl"
    >
      <div className="grid grid-cols-4 px-1.5 py-1.5 gap-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChangeTab(tab.key)}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-indigo-500/15 text-indigo-600 dark:text-cyan-300 border border-indigo-500/30'
                  : 'text-slate-500 dark:text-zinc-400 border border-transparent'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className="h-4 w-4" />
                {tab.key === 'server' && isLive && (
                  <span className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-500" />
                )}
                {tab.key === 'code' && hasDirtyFiles && (
                  <span className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
