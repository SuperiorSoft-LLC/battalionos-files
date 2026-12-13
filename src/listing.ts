// SPDX-License-Identifier: Apache-2.0
// Sorting and filtering a folder's entries. Folders always come first.
import type { FsEntry } from "@battalionos/app-api";

export type SortKey = "name" | "size" | "modified" | "kind";
export type SortDir = "asc" | "desc";
export type ViewMode = "list" | "grid";
export interface ViewPrefs { mode: ViewMode; sort: SortKey; dir: SortDir }

const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const typeOf = (e: FsEntry) => {
  const i = e.name.lastIndexOf(".");
  return i > 0 ? e.name.slice(i + 1).toLowerCase() : "";
};

export function sortEntries(entries: FsEntry[], sort: SortKey, dir: SortDir): FsEntry[] {
  const sign = dir === "asc" ? 1 : -1;
  const cmp = (a: FsEntry, b: FsEntry): number => {
    switch (sort) {
      case "size": return a.size - b.size;
      case "modified": return (a.modified ?? 0) - (b.modified ?? 0);
      case "kind": return coll.compare(typeOf(a), typeOf(b));
      default: return 0;
    }
  };
  return [...entries].sort((a, b) => {
    const da = a.kind === "dir" ? 0 : 1;
    const db = b.kind === "dir" ? 0 : 1;
    if (da !== db) return da - db;
    return sign * (cmp(a, b) || coll.compare(a.name, b.name));
  });
}

export function filterEntries(entries: FsEntry[], query: string): FsEntry[] {
  const q = query.trim().toLowerCase();
  return q ? entries.filter((e) => e.name.toLowerCase().includes(q)) : entries;
}

/** A view read back from the store: anything malformed falls back to the default, field by field. */
export function readView(v: unknown): ViewPrefs {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    mode: o.mode === "grid" ? "grid" : "list",
    sort: ["name", "size", "modified", "kind"].includes(o.sort as string) ? (o.sort as SortKey) : "name",
    dir: o.dir === "desc" ? "desc" : "asc",
  };
}

export function formatSize(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
export const formatDate = (ms: number | null) => (ms ? new Date(ms).toLocaleString() : "—");

/** PAIR-QA: one ticket per listing asked for. A ticket is stale once a newer one was handed out, so a slow answer (a paired
 *  computer's) never replaces the folder opened after it. */
export function listingTickets(): () => () => boolean {
  let n = 0;
  return () => {
    const mine = ++n;
    return () => mine !== n;
  };
}
