// SPDX-License-Identifier: Apache-2.0
// FS-REMOTE-5: the sidebar of roots. A remote root carries a badge; one without a recycle bin says so.
import type { FsRoot } from "@battalionos/app-api";

export function Roots({ roots, current, onOpen }: { roots: FsRoot[]; current: string; onOpen: (id: string) => void }) {
  return (
    <nav className="roots" aria-label="Places">
      {roots.map((r) => (
        <button
          key={r.id}
          type="button"
          className={r.id === current ? "root current" : "root"}
          aria-current={r.id === current ? "true" : undefined}
          onClick={() => onOpen(r.id)}
          title={`${r.label}${r.kind === "remote" ? " (remote folder)" : ""}${r.writable ? "" : ", read-only"}${r.trash ? "" : ", no recycle bin"}`}
        >
          <span className="label">{r.kind === "remote" ? "🌐" : "💻"} {r.label}</span>
          {r.kind === "remote" && <span className="badge">remote</span>}
          {!r.writable && <span className="badge">read-only</span>}
        </button>
      ))}
    </nav>
  );
}
