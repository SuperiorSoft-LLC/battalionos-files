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

// PAIR-3/4: a paired BattalionOS computer is a root of kind "peer" with a live `status`. The sidebar draws it as a computer; an
// offline one is greyed with "Offline · Retry" (Retry is `bos.fs.roots({retry: id})`, answered at once), and
// `bos.fs.onRootStatus` changes it without a reload.

/** The sidebar icon of a root. */
export function rootIcon(r: FsRoot): string {
  return r.kind === "peer" ? "🖥️" : r.kind === "remote" ? "🌐" : "💻";
}

/** Whether the root can be browsed now: anything but a peer that is not online. */
export function isReachable(r: FsRoot): boolean {
  return r.kind !== "peer" || r.status === undefined || r.status === "online";
}

/** The words under a peer root's name, null for a root with nothing to say (local, remote, an online peer). */
export function statusText(r: FsRoot): string | null {
  if (r.kind !== "peer") return null;
  switch (r.status) {
    case "online":
    case undefined:
      return null;
    case "connecting":
      return "Connecting…";
    case "locked":
      return "Keystore locked";
    case "unpaired":
      return "Unpaired";
    default:
      return "Offline";
  }
}

/** Whether a peer root offers Retry (offline or stuck connecting; a locked or unpaired one needs the person, not a retry). */
export function canRetry(r: FsRoot): boolean {
  return r.kind === "peer" && (r.status === "offline" || r.status === "connecting");
}

/** The roots with one root's new status (from `onRootStatus`). */
export function withStatus(roots: FsRoot[], id: string, status: FsRoot["status"]): FsRoot[] {
  return roots.map((r) => (r.id === id ? { ...r, status } : r));
}

/** The hover text of a root. */
export function rootTitle(r: FsRoot): string {
  const kind = r.kind === "remote" ? " (remote folder)" : r.kind === "peer" ? " (paired computer)" : "";
  const st = statusText(r);
  return `${r.label}${kind}${st ? `, ${st.toLowerCase()}` : ""}${r.writable ? "" : ", read-only"}${r.trash ? "" : ", no recycle bin"}`;
}

/** Retry a peer root (`os_fs_roots {retry}`): the fresh roots, or null when the OS refused (the old list stays). */
export async function retryRoot(bos: Bos, id: string): Promise<FsRoot[] | null> {
  try {
    const roots = await bos.fs.roots({ retry: id });
    return roots.length ? roots : null;
  } catch {
    return null;
  }
}

/** PAIR-FU: why a root takes no new folder or paste (null: it does). */
export function readOnlyWhy(r: FsRoot): string | null {
  if (r.writable) return null;
  return r.kind === "peer" ? `${r.label} shares its Files read-only: you cannot add or paste here.` : `${r.label} is read-only.`;
}

/** PAIR-FU: where a file is, relative to its root: "<computer> / folder / file" on a paired computer (never its absolute path). */
export function peerWhere(r: FsRoot, path: string): string {
  return [r.label, ...path.split("/").filter(Boolean)].join(" / ");
}
