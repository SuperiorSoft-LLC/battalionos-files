// SPDX-License-Identifier: Apache-2.0
// The folder's entries as a list (with columns) or a grid. Selection, keys and drops are the App's; this only draws.
import type { FsEntry } from "@battalionos/app-api";
import type { KeyboardEvent, MouseEvent } from "react";
import { formatDate, formatSize, type ViewMode } from "../listing";
import { isImage, join } from "../path";
import { dragProps, dropProps } from "./drag";

export interface EntryViewProps {
  dir: string;
  entries: FsEntry[];
  mode: ViewMode;
  selected: Set<string>;
  focus: string | null;
  cut: Set<string>;
  onSelect: (name: string, e: MouseEvent) => void;
  onOpen: (e: FsEntry) => void;
  onKey: (e: KeyboardEvent, cols: number) => void;
  onDrop: (paths: string[], dir: string) => void;
  dragPaths: (name: string) => string[];
  /** FS-REMOTE-3: the root the entries are on (carried by a drag). */
  root?: string;
}

const icon = (e: FsEntry) => (e.kind === "dir" ? "📁" : isImage(e.name) ? "🖼️" : "📄");

export function EntryView(p: EntryViewProps) {
  const cols = () => {
    if (p.mode === "list") return 1;
    const el = document.querySelector(".grid");
    const w = el?.clientWidth ?? 0;
    return Math.max(1, Math.floor(w / 112));
  };
  return (
    <div
      className={p.mode === "grid" ? "grid" : "list"}
      role="listbox"
      aria-label="Files and folders"
      aria-multiselectable
      aria-activedescendant={p.focus ? `e-${p.focus}` : undefined}
      tabIndex={0}
      onKeyDown={(e) => p.onKey(e, cols())}
    >
      {p.mode === "list" && (
        <div className="row head" aria-hidden>
          <span>Name</span>
          <span>Modified</span>
          <span className="num">Size</span>
        </div>
      )}
      {p.entries.map((e) => {
        const path = join(p.dir, e.name);
        const cls = ["row", p.selected.has(e.name) && "selected", p.focus === e.name && "focus", p.cut.has(path) && "cut"].filter(Boolean).join(" ");
        const drop = e.kind === "dir" ? dropProps(path, p.onDrop) : {};
        return (
          <div
            key={e.name}
            id={`e-${e.name}`}
            role="option"
            aria-selected={p.selected.has(e.name)}
            className={cls}
            onClick={(ev) => p.onSelect(e.name, ev)}
            onDoubleClick={() => p.onOpen(e)}
            {...dragProps(() => p.dragPaths(e.name), p.root)}
            {...drop}
            title={e.name}
          >
            <span className="name">
              <span className="icon" aria-hidden>{icon(e)}</span>
              <span className="label">{e.name}</span>
            </span>
            {p.mode === "list" && (
              <>
                <span className="muted">{formatDate(e.modified)}</span>
                <span className="num muted">{e.kind === "dir" ? "" : formatSize(e.size)}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
