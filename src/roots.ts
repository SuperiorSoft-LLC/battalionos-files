// SPDX-License-Identifier: Apache-2.0
// FS-REMOTE-5: the file roots (the OS's own folder and remote folders the OS reaches for this app). The app only knows a
// root's id; its url and token stay with the OS.
import type { Bos, FsRoot } from "@battalionos/app-api";

export const LOCAL_ROOT: FsRoot = { id: "local", label: "This device", kind: "local", writable: true, trash: true };

/** The roots the OS offers, local first. An OS without `os_fs_roots` (older) has only its own root. */
export async function loadRoots(bos: Bos): Promise<FsRoot[]> {
  try {
    const roots = await bos.fs.roots();
    return roots.length ? roots : [LOCAL_ROOT];
  } catch {
    return [LOCAL_ROOT];
  }
}

/** The same client with every file call on `root`; the store stays the app's own. */
export function onRoot(bos: Bos, root: string): Bos {
  return { ...bos, fs: bos.fs.root(root) };
}
