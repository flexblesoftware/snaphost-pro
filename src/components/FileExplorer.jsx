import { useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileCode2,
  FileJson,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  Search,
  RefreshCw,
  FilePlus2,
  Trash2,
  X
} from 'lucide-react';

function getFileIcon(filename) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) {
    return <FileJson className="h-3.5 w-3.5 shrink-0 text-amber-500" />;
  }
  if (
    lower.endsWith('.jsx') ||
    lower.endsWith('.tsx') ||
    lower.endsWith('.js') ||
    lower.endsWith('.ts') ||
    lower.endsWith('.mjs') ||
    lower.endsWith('.cjs')
  ) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-500" />;
  }
  if (lower.endsWith('.css') || lower.endsWith('.scss') || lower.endsWith('.html')) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />;
  }
  if (
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.svg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.gif') ||
    lower.endsWith('.ico')
  ) {
    return <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-500" />;
  }
  if (lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.env')) {
    return <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-400" />;
  }
  return <FileIcon className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-400" />;
}

function filterTree(nodes, query) {
  if (!query) return nodes;
  const q = query.toLowerCase();
  const result = [];

  for (const node of nodes) {
    if (node.type === 'directory') {
      const filteredChildren = filterTree(node.children || [], query);
      if (filteredChildren.length > 0 || node.name.toLowerCase().includes(q)) {
        result.push({
          ...node,
          children: filteredChildren
        });
      }
    } else if (node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q)) {
      result.push(node);
    }
  }

  return result;
}

function TreeNode({
  node,
  depth,
  selectedFile,
  dirtyFiles,
  expandedDirs,
  onToggleDir,
  onSelectFile,
  onDeleteFile,
  forceExpand
}) {
  const isDir = node.type === 'directory';
  const isExpanded = forceExpand || expandedDirs.has(node.path);
  const isSelected = !isDir && selectedFile === node.path;
  const isDirty = !isDir && dirtyFiles.has(node.path);
  const canDelete = !isDir && node.path !== 'package.json' && typeof onDeleteFile === 'function';

  return (
    <div>
      <div
        style={{ paddingLeft: `${depth * 12 + 10}px` }}
        className={`group flex w-full items-center gap-1.5 pr-2 text-left text-xs transition-colors min-w-0 ${
          isSelected
            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-medium'
            : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-200/60 dark:hover:bg-white/5'
        }`}
      >
        <button
          type="button"
          onClick={() => (isDir ? onToggleDir(node.path) : onSelectFile(node.path))}
          className="flex flex-1 items-center gap-1.5 py-1.5 text-left min-w-0"
        >
          {isDir ? (
            <>
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
              )}
              {isExpanded ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
              )}
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" />
              {getFileIcon(node.name)}
            </>
          )}

          <span className="truncate flex-1 min-w-0 font-mono text-[12px]">{node.name}</span>
        </button>

        {isDirty && (
          <span
            title="Unsaved changes"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
          />
        )}

        {canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteFile(node.path);
            }}
            title={`Delete ${node.name}`}
            className={`${
              isSelected ? 'inline-flex' : 'hidden group-hover:inline-flex'
            } h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-rose-500/15 hover:text-rose-500 transition-colors`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>

      {isDir && isExpanded && node.children && node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedFile={selectedFile}
              dirtyFiles={dirtyFiles}
              expandedDirs={expandedDirs}
              onToggleDir={onToggleDir}
              onSelectFile={onSelectFile}
              onDeleteFile={onDeleteFile}
              forceExpand={forceExpand}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FileExplorer({
  tree,
  projectName,
  selectedFile,
  dirtyFiles,
  onSelectFile,
  onRefreshTree,
  onCreateFile,
  onDeleteFile,
  isRefreshing,
  onCloseDrawer
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDirs, setExpandedDirs] = useState(() => new Set(['src', 'public']));
  const [isCreating, setIsCreating] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');

  const filteredTree = useMemo(() => filterTree(tree, searchQuery.trim()), [tree, searchQuery]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newFilePath.trim() || !onCreateFile) return;
    const ok = await onCreateFile(newFilePath);
    if (ok) {
      setNewFilePath('');
      setIsCreating(false);
    }
  };

  const toggleDir = (dirPath) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) {
        next.delete(dirPath);
      } else {
        next.add(dirPath);
      }
      return next;
    });
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 dark:bg-obsidian-900 min-w-0 min-h-0">
      {/* Explorer Header */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-200 dark:border-white/10 px-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Explorer
          </span>
          {projectName && (
            <span className="truncate rounded bg-slate-200/70 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:text-zinc-300">
              {projectName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onCreateFile && (
            <button
              type="button"
              onClick={() => setIsCreating((c) => !c)}
              title="New File"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 dark:text-zinc-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-indigo-500 transition"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onRefreshTree}
            disabled={isRefreshing}
            title="Refresh File Tree"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-500 dark:text-zinc-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-zinc-100 transition disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              title="Close Explorer"
              className="inline-flex lg:hidden h-6 w-6 items-center justify-center rounded text-slate-500 dark:text-zinc-400 hover:bg-slate-200/70 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* New File Inline Input */}
      {isCreating && (
        <form
          onSubmit={handleCreateSubmit}
          className="shrink-0 border-b border-slate-200 dark:border-white/10 bg-indigo-500/5 p-2 flex items-center gap-1.5"
        >
          <input
            type="text"
            autoFocus
            value={newFilePath}
            onChange={(e) => setNewFilePath(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsCreating(false);
                setNewFilePath('');
              }
            }}
            placeholder="e.g. src/About.jsx"
            className="flex-1 min-w-0 rounded-md border border-indigo-500/40 bg-white dark:bg-obsidian-850 px-2 py-1 font-mono text-[11px] text-slate-800 dark:text-zinc-200 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
          >
            Add
          </button>
        </form>
      )}

      {/* Filter Input */}
      <div className="shrink-0 border-b border-slate-200 dark:border-white/10 p-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter files..."
            className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-obsidian-850 py-1.5 pl-8 pr-7 text-xs text-slate-800 dark:text-zinc-200 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Tree List */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-1.5 min-h-0">
        {filteredTree.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-400 dark:text-zinc-500">
            {searchQuery ? 'No matching files found.' : 'No files available.'}
          </div>
        ) : (
          filteredTree.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              selectedFile={selectedFile}
              dirtyFiles={dirtyFiles}
              expandedDirs={expandedDirs}
              onToggleDir={toggleDir}
              onSelectFile={onSelectFile}
              onDeleteFile={onDeleteFile}
              forceExpand={Boolean(searchQuery.trim())}
            />
          ))
        )}
      </div>
    </div>
  );
}
