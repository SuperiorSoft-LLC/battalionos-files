// SPDX-License-Identifier: Apache-2.0
// The file operations behind the buttons, keys and drag-and-drop, on any Bos client (the OS or the local backend).
import type { Bos, FsProgressEvent } from "@battalionos/app-api";
import { badName, base, freeName, join, parent, within } from "./path";

/** FS-REMOTE-3: `root` is the root the paths are on (missing = the OS's own root). */
export interface Clip { mode: "copy" | "cut"; paths: string[]; root?: string }

export async function namesIn(bos: Bos, dir: string): Promise<Set<string>> {
  return new Set((await bos.fs.listAll(dir)).map((e) => e.name));
}

/** A new folder "New folder" (or "New folder (2)"...) in `dir`; returns its path. */
export async function newFolder(bos: Bos, dir: string, name = "New folder"): Promise<string> {
  const path = join(dir, freeName(name, await namesIn(bos, dir)));
  await bos.fs.mkdir(path);
  return path;
}

/** Rename in place; returns the new path. */
export async function renameEntry(bos: Bos, path: string, name: string): Promise<string> {
  const problem = badName(name);
  if (problem) throw new Error(problem);
  const to = join(parent(path), name.trim());
  if (to !== path) await bos.fs.rename(path, to);
  return to;
}

/** Move `paths` into folder `dir` (drag and drop, cut + paste). Skips one already there or a folder into itself. */
export async function moveInto(bos: Bos, paths: string[], dir: string): Promise<string[]> {
  const moved: string[] = [];
  for (const p of paths) {
    if (parent(p) === dir || within(dir, p)) continue;
    const to = join(dir, base(p));
    await bos.fs.rename(p, to);
    moved.push(to);
  }
  return moved;
}

/** Paste the clipboard into `dir`. A copy into the same folder gets a free name ("a (2).txt"). */
export async function paste(bos: Bos, clip: Clip, dir: string): Promise<string[]> {
  if (clip.mode === "cut") return moveInto(bos, clip.paths, dir);
  const out: string[] = [];
  const taken = await namesIn(bos, dir);
  for (const p of clip.paths) {
    if (within(dir, p)) throw new Error(`'${base(p)}' cannot be copied into itself.`);
    const name = freeName(base(p), taken);
    taken.add(name);
    const to = join(dir, name);
    await bos.fs.copy(p, to);
    out.push(to);
  }
  return out;
}

/** FS-REMOTE-3: paste (or drop) `paths` of another root into `dir` of root `toRoot`. `src` is the client on the paths' root,
 *  `dst` on `toRoot`. A copy or a cut is done by the OS between the two roots (a cut deletes each source only after its
 *  copy is in place). A taken name gets a free one ("a (2).txt"). `onProgress` gets each job's progress. */
export async function pasteAcross(src: Bos, mode: Clip["mode"], paths: string[], dst: Bos, toRoot: string, dir: string, onProgress?: (p: FsProgressEvent) => void): Promise<string[]> {
  const out: string[] = [];
  const taken = await namesIn(dst, dir);
  for (const p of paths) {
    const name = freeName(base(p), taken);
    taken.add(name);
    const to = join(dir, name);
    if (mode === "cut") await src.fs.rename(p, to, { toRoot, onProgress });
    else await src.fs.copy(p, to, { toRoot, onProgress });
    out.push(to);
  }
  return out;
}

/** A short line for a job's progress: "Copying… 3 of 7 items, 40%". */
export function progressText(verb: string, p: FsProgressEvent): string {
  const pct = p.totalBytes > 0 ? `, ${Math.floor((100 * p.bytes) / p.totalBytes)}%` : "";
  return `${verb}… ${p.entries} of ${p.totalEntries} item${p.totalEntries === 1 ? "" : "s"}${pct}`;
}

export async function trashAll(bos: Bos, paths: string[]): Promise<void> {
  for (const p of paths) await bos.fs.trash(p);
}
export async function deleteAll(bos: Bos, paths: string[]): Promise<void> {
  for (const p of paths) await bos.fs.delete(p, { recursive: true });
}
