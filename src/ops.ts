// SPDX-License-Identifier: Apache-2.0
// The file operations behind the buttons, keys and drag-and-drop, on any Bos client (the OS or the local backend).
import type { Bos } from "@battalionos/app-api";
import { badName, base, freeName, join, parent, within } from "./path";

export interface Clip { mode: "copy" | "cut"; paths: string[] }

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

export async function trashAll(bos: Bos, paths: string[]): Promise<void> {
  for (const p of paths) await bos.fs.trash(p);
}
export async function deleteAll(bos: Bos, paths: string[]): Promise<void> {
  for (const p of paths) await bos.fs.delete(p, { recursive: true });
}
