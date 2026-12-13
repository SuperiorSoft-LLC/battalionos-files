// SPDX-License-Identifier: Apache-2.0
// The actions, the search filter, the sort and the list/grid toggle.
import type { SortKey, ViewPrefs } from "../listing";

export interface ToolbarProps {
  view: ViewPrefs;
  query: string;
  hasSelection: boolean;
  canPaste: boolean;
  onQuery: (q: string) => void;
  onView: (v: ViewPrefs) => void;
  onUp: (() => void) | null;
  onNewFolder: () => void;
  onRename: () => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  /** Null where the root has no recycle bin (`root.trash` false): the button is not shown. */
  onTrash: (() => void) | null;
  onDelete: () => void;
  /** PAIR-FU: why New folder and Paste are off (a read-only root, e.g. a paired computer that shares its Files read-only); null: they work. */
  readOnlyWhy?: string | null;
}

export function Toolbar(p: ToolbarProps) {
  const sel = !p.hasSelection;
  return (
    <div className="toolbar" role="toolbar" aria-label="File actions">
      <button type="button" onClick={p.onUp ?? undefined} disabled={!p.onUp} title="Up (Backspace)">↑ Up</button>
      <button type="button" onClick={p.onNewFolder} disabled={!!p.readOnlyWhy} title={p.readOnlyWhy ?? "New folder (Ctrl+Shift+N)"}>New folder</button>
      <button type="button" onClick={p.onRename} disabled={sel} title="Rename (F2)">Rename</button>
      <button type="button" onClick={p.onCopy} disabled={sel} title="Copy (Ctrl+C)">Copy</button>
      <button type="button" onClick={p.onCut} disabled={sel} title="Cut (Ctrl+X)">Cut</button>
      <button type="button" onClick={p.onPaste} disabled={!p.canPaste || !!p.readOnlyWhy} title={p.readOnlyWhy ?? "Paste (Ctrl+V)"}>Paste</button>
      {p.onTrash && <button type="button" onClick={p.onTrash} disabled={sel} title="Move to recycle bin (Del)">Recycle</button>}
      <button type="button" onClick={p.onDelete} disabled={sel} className="danger" title="Delete permanently (Shift+Del)">Delete</button>
      <span className="grow" />
      <input type="search" placeholder="Filter this folder" aria-label="Filter this folder" value={p.query} onChange={(e) => p.onQuery(e.target.value)} />
      <label className="sort">
        <span className="sr-only">Sort by</span>
        <select value={p.view.sort} onChange={(e) => p.onView({ ...p.view, sort: e.target.value as SortKey })} aria-label="Sort by">
          <option value="name">Name</option>
          <option value="modified">Modified</option>
          <option value="size">Size</option>
          <option value="kind">Type</option>
        </select>
      </label>
      <button type="button" onClick={() => p.onView({ ...p.view, dir: p.view.dir === "asc" ? "desc" : "asc" })} aria-label={p.view.dir === "asc" ? "Ascending" : "Descending"} title="Sort direction">
        {p.view.dir === "asc" ? "↓ A–Z" : "↑ Z–A"}
      </button>
      <div className="seg" role="group" aria-label="View">
        <button type="button" aria-pressed={p.view.mode === "list"} onClick={() => p.onView({ ...p.view, mode: "list" })}>List</button>
        <button type="button" aria-pressed={p.view.mode === "grid"} onClick={() => p.onView({ ...p.view, mode: "grid" })}>Grid</button>
      </div>
    </div>
  );
}
