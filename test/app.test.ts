// SPDX-License-Identifier: Apache-2.0
// The app's logic on the package's local backend: the same calls and typed errors as under BattalionOS.
import { connect, ExistsError, NotFoundError, PermissionError, type FsEntry } from "@battalionos/app-api";
import { describe, expect, it } from "vitest";
import { describeError } from "../src/errors";
import { keyAction } from "../src/keys";
import { filterEntries, formatSize, readView, sortEntries } from "../src/listing";
import { deleteAll, moveInto, newFolder, paste, pasteAcross, progressText, renameEntry, trashAll } from "../src/ops";
import { createBos } from "@battalionos/app-api";
import { badName, freeName } from "../src/path";
import { KEY_DIR, loadPrefs, saveDir, saveView } from "../src/prefs";

const make = () =>
  connect({ backend: "local", local: { files: { "a.txt": "a", "docs/b.md": "b", "docs/deep/c.txt": "c", "pics/x.png": "x" } } });
const names = async (bos: ReturnType<typeof make>, dir: string) => (await bos.fs.listAll(dir)).map((e) => e.name).sort();

describe("listing", () => {
  const e = (name: string, kind: "file" | "dir", size = 0, modified = 0): FsEntry => ({ name, kind, size, modified });
  const list = [e("b.txt", "file", 5, 3), e("Zeta", "dir"), e("a10.md", "file", 50, 1), e("a2.md", "file", 1, 2), e("alpha", "dir")];
  it("puts folders first and sorts names naturally", () => {
    expect(sortEntries(list, "name", "asc").map((x) => x.name)).toEqual(["alpha", "Zeta", "a2.md", "a10.md", "b.txt"]);
    expect(sortEntries(list, "name", "desc").map((x) => x.name)).toEqual(["Zeta", "alpha", "b.txt", "a10.md", "a2.md"]);
  });
  it("sorts by size, modified and type", () => {
    expect(sortEntries(list, "size", "asc").slice(2).map((x) => x.name)).toEqual(["a2.md", "b.txt", "a10.md"]);
    expect(sortEntries(list, "modified", "desc").slice(2).map((x) => x.name)).toEqual(["b.txt", "a2.md", "a10.md"]);
    expect(sortEntries(list, "kind", "asc").slice(2).map((x) => x.name)).toEqual(["a2.md", "a10.md", "b.txt"]);
  });
  it("filters by name, case-insensitively", () => {
    expect(filterEntries(list, " A1 ").map((x) => x.name)).toEqual(["a10.md"]);
    expect(filterEntries(list, "")).toHaveLength(list.length);
  });
  it("reads a stored view safely", () => {
    expect(readView({ mode: "grid", sort: "size", dir: "desc" })).toEqual({ mode: "grid", sort: "size", dir: "desc" });
    expect(readView({ mode: 3, sort: "nope" })).toEqual({ mode: "list", sort: "name", dir: "asc" });
    expect(readView(null)).toEqual({ mode: "list", sort: "name", dir: "asc" });
  });
  it("formats sizes", () => {
    expect(formatSize(12)).toBe("12 B");
    expect(formatSize(1536)).toBe("1.5 KB");
    expect(formatSize(300 * 1024 * 1024)).toBe("300 MB");
  });
});

describe("names", () => {
  it("finds a free name", () => {
    expect(freeName("a.txt", new Set(["a.txt", "a (2).txt"]))).toBe("a (3).txt");
    expect(freeName("New folder", new Set(["New folder"]))).toBe("New folder (2)");
    expect(freeName("x", new Set())).toBe("x");
  });
  it("refuses bad names", () => {
    expect(badName(" ")).toBeTruthy();
    expect(badName("a/b")).toBeTruthy();
    expect(badName("..")).toBeTruthy();
    expect(badName("ok.txt")).toBeNull();
  });
});

describe("operations", () => {
  it("makes new folders with free names", async () => {
    const bos = make();
    expect(await newFolder(bos, "docs")).toBe("docs/New folder");
    expect(await newFolder(bos, "docs")).toBe("docs/New folder (2)");
    expect((await bos.fs.stat("docs/New folder")).target).toBe("dir");
  });
  it("renames, and refuses a taken name with a typed error", async () => {
    const bos = make();
    expect(await renameEntry(bos, "a.txt", "z.txt")).toBe("z.txt");
    expect(await bos.fs.readText("z.txt")).toBe("a");
    await expect(renameEntry(bos, "z.txt", "docs")).rejects.toBeInstanceOf(ExistsError);
    await expect(renameEntry(bos, "z.txt", "a/b")).rejects.toThrow("cannot contain");
  });
  it("copy-pastes into the same folder with a free name, and elsewhere as is", async () => {
    const bos = make();
    expect(await paste(bos, { mode: "copy", paths: ["a.txt"] }, "")).toEqual(["a (2).txt"]);
    expect(await paste(bos, { mode: "copy", paths: ["a.txt", "docs/deep"] }, "pics")).toEqual(["pics/a.txt", "pics/deep"]);
    expect(await bos.fs.readText("pics/deep/c.txt")).toBe("c");
    await expect(paste(bos, { mode: "copy", paths: ["docs"] }, "docs/deep")).rejects.toThrow("into itself");
  });
  it("cut-pastes (moves), skipping a folder into itself or where it already is", async () => {
    const bos = make();
    expect(await paste(bos, { mode: "cut", paths: ["a.txt", "pics/x.png"] }, "pics")).toEqual(["pics/a.txt"]);
    expect(await moveInto(bos, ["docs"], "docs/deep")).toEqual([]);
    expect(await moveInto(bos, ["pics/a.txt", "docs/b.md"], "docs/deep")).toEqual(["docs/deep/a.txt", "docs/deep/b.md"]);
    expect(await names(bos, "docs/deep")).toEqual(["a.txt", "b.md", "c.txt"]);
    expect(await names(bos, "")).toEqual(["docs", "pics"]);
  });
  it("moves to the recycle bin and deletes folders with their contents", async () => {
    const bos = make();
    await trashAll(bos, ["a.txt"]);
    await deleteAll(bos, ["docs"]);
    expect(await names(bos, "")).toEqual(["pics"]);
    await expect(bos.fs.stat("docs/deep/c.txt")).rejects.toBeInstanceOf(NotFoundError);
  });
  it("edits and saves a text file", async () => {
    const bos = make();
    await bos.fs.writeText("docs/b.md", "edited", { overwrite: true });
    expect(await bos.fs.readText("docs/b.md")).toBe("edited");
  });
  it("sees live changes in a watched folder", async () => {
    const bos = make();
    const seen: string[] = [];
    const stop = await bos.fs.watch("docs", (e) => seen.push(`${e.change}:${e.path}`));
    await newFolder(bos, "docs", "n");
    await renameEntry(bos, "docs/b.md", "c.md");
    await trashAll(bos, ["a.txt"]); // not in docs
    await stop();
    await bos.fs.mkdir("docs/after");
    expect(seen).toEqual(["created:docs/n", "removed:docs/b.md", "created:docs/c.md"]);
  });
});

describe("remembered folder and view", () => {
  it("round-trips through the app's store", async () => {
    const bos = make();
    expect(await loadPrefs(bos)).toEqual({ dir: "", view: { mode: "list", sort: "name", dir: "asc" } });
    await saveDir(bos, "docs/deep");
    await saveView(bos, { mode: "grid", sort: "modified", dir: "desc" });
    expect(await loadPrefs(bos)).toEqual({ dir: "docs/deep", view: { mode: "grid", sort: "modified", dir: "desc" } });
  });
  it("falls back to the root when the last folder is gone or is a file", async () => {
    const bos = make();
    await bos.store.set(KEY_DIR, "gone/away");
    expect((await loadPrefs(bos)).dir).toBe("");
    await bos.store.set(KEY_DIR, "a.txt");
    expect((await loadPrefs(bos)).dir).toBe("");
  });
});

describe("keys", () => {
  it("maps the documented keys", () => {
    expect(keyAction({ key: "ArrowDown" })).toEqual({ do: "move", by: 1 });
    expect(keyAction({ key: "ArrowUp" }, 4)).toEqual({ do: "move", by: -4 });
    expect(keyAction({ key: "ArrowLeft" })).toBeNull();
    expect(keyAction({ key: "ArrowRight" }, 3)).toEqual({ do: "move", by: 1 });
    expect(keyAction({ key: "Enter" })).toEqual({ do: "open" });
    expect(keyAction({ key: "Backspace" })).toEqual({ do: "up" });
    expect(keyAction({ key: "F2" })).toEqual({ do: "rename" });
    expect(keyAction({ key: "Delete" })).toEqual({ do: "trash" });
    expect(keyAction({ key: "Delete", shiftKey: true })).toEqual({ do: "delete" });
    expect(keyAction({ key: "c", ctrlKey: true })).toEqual({ do: "copy" });
    expect(keyAction({ key: "V", metaKey: true })).toEqual({ do: "paste" });
    expect(keyAction({ key: "q" })).toBeNull();
  });
});

describe("errors", () => {
  it("turns typed errors into clear sentences", async () => {
    const bos = make();
    const err = await bos.fs.readText("nope.txt").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(describeError(err, "Opening")).toMatch(/^Opening failed: it no longer exists/);
    const leave = await bos.fs.list("../up").catch((e: unknown) => e);
    expect(describeError(leave, "Opening")).toMatch(/outside the OS root/);
    expect(describeError(new PermissionError("x", "os_fs_write", "files.write"), "Saving")).toMatch(/'files.write' permission/);
    // PAIR-QA: a paired computer with "Allow changes" off names no app permission: its own words, never "'?' permission".
    const far = describeError(new PermissionError("this computer does not allow changes to its files", "os_fs_mkdir", null), "Creating the folder");
    expect(far).toBe("Creating the folder was refused: this computer does not allow changes to its files");
    expect(describeError(new Error("boom"), "X")).toBe("X failed: boom");
  });
});

describe("FS-REMOTE-5: roots", () => {
  it("lists the local root, and falls back to it on an OS without os_fs_roots", async () => {
    const { loadRoots, LOCAL_ROOT } = await import("../src/roots");
    expect(await loadRoots(make())).toEqual([LOCAL_ROOT]);
    const old = make();
    const noRoots = { ...old, fs: { ...old.fs, roots: () => Promise.reject(new Error("unknown command")) } };
    expect(await loadRoots(noRoots)).toEqual([LOCAL_ROOT]);
  });

  it("runs the file operations on the chosen root, keeping the app's store", async () => {
    const { onRoot } = await import("../src/roots");
    const bos = make();
    const local = onRoot(bos, "local");
    await newFolder(local, "", "fresh");
    expect(await names(bos, "")).toContain("fresh");
    expect(local.store).toBe(bos.store);
    await expect(newFolder(onRoot(bos, "nas"), "")).rejects.toMatchObject({ code: "no_root" });
  });

  it("says plainly when a remote folder cannot be reached", async () => {
    const { BosError } = await import("@battalionos/app-api");
    const msg = describeError(new BosError("cannot reach the file service [unreachable]", "unreachable", "os_fs_list"), "Opening this folder");
    expect(msg).toMatch(/remote folder cannot be reached/);
  });
});

describe("FS-REMOTE-3: paste and drop across roots", () => {
  it("copies or moves through the OS with toRoot, under a free name, from the source root's client", async () => {
    const sent: [string, Record<string, unknown>][] = [];
    const t = {
      send: async (cmd: string, args: Record<string, unknown>) => {
        sent.push([cmd, args]);
        if (cmd === "os_fs_list") return { entries: args.root === undefined ? [{ name: "a.txt", kind: "file", size: 1, modified: 0 }] : [], cursor: null };
        return cmd === "os_fs_copy" ? { entries: 1, bytes: 1 } : null;
      },
      listen: () => () => undefined,
    };
    const os = createBos(t);
    const nas = { ...os, fs: os.fs.root("nas") };
    expect(await pasteAcross(nas, "copy", ["docs/a.txt", "b"], os, "local", "", () => undefined)).toEqual(["a (2).txt", "b"]);
    const copies = sent.filter(([c]) => c === "os_fs_copy").map(([, a]) => ({ ...a, job: typeof a.job }));
    expect(copies).toEqual([
      { root: "nas", from: "docs/a.txt", to: "a (2).txt", toRoot: "local", job: "string" },
      { root: "nas", from: "b", to: "b", toRoot: "local", job: "string" },
    ]);
    sent.length = 0;
    expect(await pasteAcross(os, "cut", ["a.txt"], nas, "nas", "in")).toEqual(["in/a.txt"]);
    expect(sent.find(([c]) => c === "os_fs_rename")).toEqual(["os_fs_rename", { from: "a.txt", to: "in/a.txt", toRoot: "nas" }]);
  });

  it("works on the local backend's one root, and says how far a job is", async () => {
    const bos = make();
    expect(await pasteAcross(bos, "copy", ["a.txt"], bos, "local", "docs")).toEqual(["docs/a.txt"]);
    expect(await names(bos, "docs")).toEqual(["a.txt", "b.md", "deep"]);
    expect(await names(bos, "")).toContain("a.txt");
    expect(progressText("Copying", { bos: 1, event: "os_fs_progress", job: "j", entries: 3, totalEntries: 7, bytes: 40, totalBytes: 100 })).toBe("Copying… 3 of 7 items, 40%");
    expect(progressText("Moving", { bos: 1, event: "os_fs_progress", job: "j", entries: 1, totalEntries: 1, bytes: 0, totalBytes: 0 })).toBe("Moving… 1 of 1 item");
  });
});
