// SPDX-License-Identifier: Apache-2.0
// Files: browse the folders under the OS root. The App owns the state (folder, entries, selection, clipboard, view);
// the components only draw it and call back.
import type { Bos, FsEntry, FsRoot } from "@battalionos/app-api";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Breadcrumbs } from "./components/Breadcrumbs";
import { DetailsPane } from "./components/DetailsPane";
import { Dialog, type Ask } from "./components/Dialog";
import { EntryView } from "./components/EntryView";
import { CONNECT_PEER_TEXT, CONNECT_PEER_TITLE, Roots } from "./components/Roots";
import { Toolbar } from "./components/Toolbar";
import { describeError } from "./errors";
import { keyAction } from "./keys";
import { filterEntries, listingTickets, readView, sortEntries, type ViewPrefs } from "./listing";
import { deleteAll, moveInto, newFolder, paste, pasteAcross, progressText, renameEntry, trashAll, type Clip } from "./ops";
import { base, join, parent } from "./path";
import { loadPrefs, saveDir, saveView } from "./prefs";
import { canRetry, isReachable, LOCAL_ROOT, loadRoots, onRoot, readOnlyWhy, retryRoot, statusText, withStatus } from "./roots";

type Load = { state: "loading" } | { state: "ready" } | { state: "error"; message: string };

export function App({ bos: osBos }: { bos: Bos }) {
  // FS-REMOTE-5: the roots in the sidebar, and the client on the open one (`bos` below: every file call names that root).
  const [roots, setRoots] = useState<FsRoot[]>([LOCAL_ROOT]);
  const [rootId, setRootId] = useState(LOCAL_ROOT.id);
  const bos = useMemo(() => onRoot(osBos, rootId), [osBos, rootId]);
  const root = roots.find((r) => r.id === rootId) ?? LOCAL_ROOT;
  // PAIR-4: a paired computer that is not online is not listed (its calls would fail); it comes back on the `online` event.
  const reachable = isReachable(root);
  // PAIR-4: grows when the open peer root comes back online, so its folder is listed and watched again (a watch does not
  // survive a reconnect: docs/pairing.md section 8).
  const [rootGen, setRootGen] = useState(0);
  const [ready, setReady] = useState(false);
  const [dir, setDir] = useState("");
  const [view, setView] = useState<ViewPrefs>(readView(undefined));
  const [entries, setEntries] = useState<FsEntry[]>([]);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [status, setStatus] = useState<{ text: string; error: boolean } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const say = (text: string) => setStatus({ text, error: false });
  const fail = (e: unknown, what: string) => setStatus({ text: describeError(e, what), error: true });

  useEffect(() => {
    void loadRoots(osBos).then((rs) => {
      setRoots(rs);
      // FS-REMOTE-4: a page on a file service (no OS) has that one root and no "local" one: open it.
      if (rs[0] && !rs.some((r) => r.id === LOCAL_ROOT.id)) setRootId(rs[0].id);
    });
  }, [osBos]);

  // PAIR-4: a peer root's status changes at once (bos.fs.onRootStatus, told after the roots were listed once).
  const rootIdRef = useRef(rootId);
  rootIdRef.current = rootId;
  useEffect(() => {
    if (osBos.backend !== "os") return;
    return osBos.fs.onRootStatus((e) => {
      setRoots((rs) => withStatus(rs, e.root, e.status));
      if (e.status === "online" && e.root === rootIdRef.current) setRootGen((n) => n + 1);
      // PAIR-FU: a refusal said before the root went offline and back is old news: a status change clears the line.
      if (e.root === rootIdRef.current) setStatus((s) => (s?.error ? null : s));
      // PAIR-QA: the event also comes when the other computer turned "Allow changes" off or on (same status): read the roots
      // again (the host answers from memory) so the read-only badge follows at once.
      void loadRoots(osBos).then(setRoots, () => undefined);
    });
  }, [osBos]);

  const retry = (id: string) =>
    void retryRoot(osBos, id).then((rs) => {
      if (rs) setRoots(rs);
    });

  // The remembered folder and view, once (on the OS's own root).
  useEffect(() => {
    void loadPrefs(osBos).then(({ dir, view }) => {
      setDir(dir);
      setView(view);
      setReady(true);
    });
  }, [osBos]);

  // PAIR-QA: the folder on screen and the latest listing asked for. An answer for another folder or root, or one overtaken by a
  // newer listing, is dropped: a slow paired computer's answer must not replace the folder opened since.
  const shownRef = useRef({ bos, dir });
  shownRef.current = { bos, dir };
  const ticket = useRef(listingTickets()).current;
  const reload = useCallback(async () => {
    const overtaken = ticket();
    const stale = () => overtaken() || shownRef.current.bos !== bos || shownRef.current.dir !== dir;
    try {
      const list = await bos.fs.listAll(dir);
      if (stale()) return;
      setEntries(list);
      setLoad({ state: "ready" });
      const names = new Set(list.map((e) => e.name));
      setSelected((s) => new Set([...s].filter((n) => names.has(n))));
      setFocus((f) => (f && names.has(f) ? f : null));
    } catch (e) {
      if (stale()) return;
      setEntries([]);
      setLoad({ state: "error", message: describeError(e, "Opening this folder") });
    }
  }, [bos, dir, ticket]);

  // Open the folder: list it, remember it, and watch it for live changes.
  useEffect(() => {
    if (!ready || !reachable) return;
    let stop: (() => Promise<void>) | null = null;
    let live = true;
    setLoad({ state: "loading" });
    void reload();
    if (rootId === LOCAL_ROOT.id) void saveDir(bos, dir).catch(() => undefined); // the last folder is remembered on the local root only
    bos.fs
      .watch(dir, () => void reload())
      .then((s) => (live ? (stop = s) : void s().catch(() => undefined)))
      .catch(() => undefined); // no watch (not available here): the list still works, it just will not update live
    return () => {
      live = false;
      void stop?.().catch(() => undefined);
    };
  }, [bos, dir, ready, reload, rootId, reachable, rootGen]);

  const changeView = (v: ViewPrefs) => {
    setView(v);
    void saveView(bos, v).catch((e) => fail(e, "Remembering the view"));
  };

  const shown = useMemo(() => sortEntries(filterEntries(entries, query), view.sort, view.dir), [entries, query, view.sort, view.dir]);
  const selPaths = () => shown.filter((e) => selected.has(e.name)).map((e) => join(dir, e.name));
  const focusEntry = shown.find((e) => e.name === focus) ?? null;

  const openDir = (d: string) => {
    setDir(d);
    setQuery("");
    setSelected(new Set());
    setFocus(null);
    setStatus(null);
  };
  const openRoot = (id: string) => {
    if (id === rootId) return openDir("");
    // FS-REMOTE-3: the clipboard keeps its root, so a paste on another root is a cross-root copy (or move).
    setEntries([]);
    setRootId(id);
    openDir("");
  };
  const open = (e: FsEntry) => {
    if (e.kind === "dir") openDir(join(dir, e.name));
    else {
      setSelected(new Set([e.name]));
      setFocus(e.name);
    }
  };
  const select = (name: string, ev: MouseEvent) => {
    if (ev.ctrlKey || ev.metaKey) {
      const s = new Set(selected);
      if (s.has(name)) s.delete(name);
      else s.add(name);
      setSelected(s);
    } else if (ev.shiftKey && focus) {
      const a = shown.findIndex((e) => e.name === focus);
      const b = shown.findIndex((e) => e.name === name);
      const [lo, hi] = a < b ? [a, b] : [b, a];
      setSelected(new Set(shown.slice(lo, hi + 1).map((e) => e.name)));
    } else setSelected(new Set([name]));
    setFocus(name);
  };

  const run = async (what: string, fn: () => Promise<string | void>) => {
    try {
      const msg = await fn();
      if (msg) say(msg);
      await reload();
    } catch (e) {
      fail(e, what);
    }
  };

  const doNewFolder = () =>
    setAsk({
      kind: "name",
      title: "New folder",
      initial: "New folder",
      ok: "Create",
      onOk: (name) =>
        void run("Creating the folder", async () => {
          const p = await newFolder(bos, dir, name);
          setSelected(new Set([base(p)]));
          setFocus(base(p));
          return `Created ${base(p)}.`;
        }),
    });
  const doRename = () => {
    const target = focus && selected.has(focus) ? focus : [...selected][0];
    if (!target) return;
    setAsk({
      kind: "name",
      title: `Rename ${target}`,
      initial: target,
      ok: "Rename",
      onOk: (name) =>
        void run("Renaming", async () => {
          const to = await renameEntry(bos, join(dir, target), name);
          setSelected(new Set([base(to)]));
          setFocus(base(to));
        }),
    });
  };
  const doClip = (mode: Clip["mode"]) => {
    const paths = selPaths();
    if (!paths.length) return;
    setClip({ mode, paths, root: rootId });
    say(`${paths.length} item${paths.length > 1 ? "s" : ""} ${mode === "cut" ? "cut" : "copied"}. Open a folder and paste.`);
  };
  const doPaste = () => {
    if (!clip) return;
    void run("Pasting", async () => {
      const from = clip.root ?? LOCAL_ROOT.id;
      const verb = clip.mode === "cut" ? "Moving" : "Copying";
      const done = from === rootId ? await paste(bos, clip, dir) : await pasteAcross(onRoot(osBos, from), clip.mode, clip.paths, bos, rootId, dir, (p) => say(progressText(verb, p)));
      if (clip.mode === "cut") setClip(null);
      setSelected(new Set(done.map(base)));
      return done.length ? `Pasted ${done.length} item${done.length > 1 ? "s" : ""}.` : "Nothing to paste here.";
    });
  };
  const names = (paths: string[]) => (paths.length === 1 ? `'${base(paths[0]!)}'` : `${paths.length} items`);
  const doTrash = () => {
    if (!root.trash) return say(`${root.label} has no recycle bin: use Delete (Shift+Del).`);
    const paths = selPaths();
    if (!paths.length) return;
    void run("Moving to the recycle bin", async () => {
      await trashAll(bos, paths);
      return `Moved ${names(paths)} to the recycle bin.`;
    });
  };
  const doDelete = () => {
    const paths = selPaths();
    if (!paths.length) return;
    setAsk({
      kind: "confirm",
      title: "Delete permanently?",
      text: `${names(paths)} will be deleted for good, with everything inside. This cannot be undone. (Recycle keeps a copy.)`,
      ok: "Delete",
      danger: true,
      onOk: () =>
        void run("Deleting", async () => {
          await deleteAll(bos, paths);
          return `Deleted ${names(paths)}.`;
        }),
    });
  };
  // FS-REMOTE-3: items dragged onto another root in the sidebar are copied to its top folder (the source stays).
  const doDropOnRoot = (paths: string[], from: string, to: string) => {
    const label = roots.find((r) => r.id === to)?.label ?? to;
    void run("Copying", async () => {
      const done = await pasteAcross(onRoot(osBos, from), "copy", paths, onRoot(osBos, to), to, "", (p) => say(progressText("Copying", p)));
      return done.length ? `Copied ${names(done)} to ${label}.` : undefined;
    });
  };
  const doDrop = (paths: string[], into: string, fromRoot?: string) => {
    if (fromRoot && fromRoot !== rootId) return doDropOnRoot(paths, fromRoot, rootId);
    void run("Moving", async () => {
      const moved = await moveInto(bos, paths, into);
      return moved.length ? `Moved ${names(moved)} to ${into || "Root"}.` : undefined;
    });
  };
  const up = dir ? () => openDir(parent(dir)) : null;

  const onKey = (e: KeyboardEvent, cols: number) => {
    const a = keyAction(e, cols);
    if (!a) return;
    e.preventDefault();
    const at = focus ? shown.findIndex((x) => x.name === focus) : -1;
    const moveTo = (i: number) => {
      const t = shown[Math.max(0, Math.min(shown.length - 1, i))];
      if (!t) return;
      setFocus(t.name);
      setSelected(new Set([t.name]));
      document.getElementById(`e-${t.name}`)?.scrollIntoView({ block: "nearest" });
    };
    switch (a.do) {
      case "move": return moveTo(at < 0 ? 0 : at + a.by);
      case "first": return moveTo(0);
      case "last": return moveTo(shown.length - 1);
      case "open": return focusEntry && open(focusEntry);
      case "up": return up?.();
      case "rename": return doRename();
      case "trash": return doTrash();
      case "delete": return doDelete();
      case "copy": return doClip("copy");
      case "cut": return doClip("cut");
      case "paste": return doPaste();
      case "selectAll": return setSelected(new Set(shown.map((x) => x.name)));
      case "newFolder": return doNewFolder();
    }
  };

  const detailsPath = selected.size === 1 ? join(dir, [...selected][0]!) : null;
  const cutSet = new Set(clip?.mode === "cut" && (clip.root ?? LOCAL_ROOT.id) === rootId ? clip.paths : []);

  return (
    <div className="app" ref={listRef}>
      <header>
        <h1>Files</h1>
        <Breadcrumbs rootLabel={roots.length > 1 ? root.label : undefined} dir={dir} onOpen={openDir} onDrop={doDrop} />
        {bos.backend === "local" && <span className="badge" title="Running in a plain browser on the in-memory local backend">local backend</span>}
        {bos.backend === "remote" && <span className="badge" title="Running in a plain browser on a file service (no OS)">file service</span>}
      </header>
      <Toolbar
        view={view}
        query={query}
        hasSelection={selected.size > 0}
        canPaste={!!clip}
        onQuery={setQuery}
        onView={changeView}
        onUp={up}
        onNewFolder={doNewFolder}
        onRename={doRename}
        onCopy={() => doClip("copy")}
        onCut={() => doClip("cut")}
        onPaste={doPaste}
        onTrash={root.trash ? doTrash : null}
        onDelete={doDelete}
        readOnlyWhy={readOnlyWhy(root)}
      />
      <main className="split">
        {(roots.length > 1 || osBos.backend === "os") && (
          <Roots roots={roots} current={rootId} onOpen={openRoot} onDrop={doDropOnRoot} onRetry={retry}
            onConnect={osBos.backend === "os" ? () => setAsk({ kind: "confirm", title: CONNECT_PEER_TITLE, text: CONNECT_PEER_TEXT, ok: "OK", only: true, onOk: () => undefined }) : undefined} />
        )}
        <section className="pane" aria-busy={reachable && load.state === "loading"}>
          {!reachable ? (
            <div className="empty" role="alert" data-peer-offline>
              <p>{root.label}: {statusText(root) ?? "Offline"}.{root.status === "locked" ? " Unlock the keystore on this computer to connect." : root.status === "unpaired" ? " The other computer unpaired: pair again in Settings > Paired computers." : ""}</p>
              {canRetry(root) && <button type="button" onClick={() => retry(root.id)}>Retry</button>}
            </div>
          ) : load.state === "error" ? (
            <div className="empty" role="alert">
              <p className="error">{load.message}</p>
              <button type="button" onClick={() => void reload()}>Try again</button> {up && <button type="button" onClick={up}>Go up</button>}
            </div>
          ) : load.state === "loading" && entries.length === 0 ? (
            <p className="empty muted">Loading…</p>
          ) : shown.length === 0 ? (
            <p className="empty muted">{query ? `Nothing here matches "${query}".` : "This folder is empty."}</p>
          ) : (
            <EntryView
              dir={dir}
              entries={shown}
              mode={view.mode}
              selected={selected}
              focus={focus}
              cut={cutSet}
              onSelect={select}
              onOpen={open}
              onKey={onKey}
              onDrop={doDrop}
              dragPaths={(name) => (selected.has(name) ? selPaths() : [join(dir, name)])}
              root={rootId}
            />
          )}
        </section>
        <DetailsPane bos={bos} path={detailsPath} onSaved={say} root={root} />
      </main>
      <footer className={status?.error ? "status error" : "status muted"} role="status" aria-live="polite">
        {status?.text ?? `${shown.length} item${shown.length === 1 ? "" : "s"}${selected.size ? `, ${selected.size} selected` : ""}`}
      </footer>
      {ask && <Dialog ask={ask} onClose={() => setAsk(null)} />}
    </div>
  );
}
