// SPDX-License-Identifier: Apache-2.0
// PAIR-4: a paired BattalionOS computer in the sidebar: the computer icon and its status, "Offline · Retry" (bos.fs.roots({retry})),
// the read-only badge, the status event (bos.fs.onRootStatus) and the Connect… entry.
import { createBos, type FsRoot } from "@battalionos/app-api";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CONNECT_PEER_TEXT, Roots } from "../src/components/Roots";
import { Toolbar } from "../src/components/Toolbar";

import { listingTickets } from "../src/listing";
import { canRetry, isReachable, LOCAL_ROOT, retryRoot, rootIcon, peerWhere, readOnlyWhy, rootTitle, statusText, withStatus } from "../src/roots";

const peer = (over: Partial<FsRoot> = {}): FsRoot => ({ id: "p1", label: "droplet-1", kind: "peer", writable: true, trash: false, status: "online", ...over });
const noop = () => undefined;
const draw = (roots: FsRoot[], extra: Record<string, unknown> = {}) => renderToStaticMarkup(h(Roots, { roots, current: "local", onOpen: noop, onRetry: noop, ...extra }));
const rowOf = (html: string, id: string) => html.split("data-root=").find((s) => s.startsWith(`"${id}"`)) ?? "";

describe("peer root in the sidebar", () => {
  it("is a computer with its status", () => {
    expect(rootIcon(peer())).toBe("🖥️");
    expect(rootIcon(LOCAL_ROOT)).toBe("💻");
    const html = draw([LOCAL_ROOT, peer()]);
    expect(rowOf(html, "p1")).toContain("data-kind=\"peer\"");
    expect(rowOf(html, "p1")).toContain("🖥️ droplet-1");
    expect(rowOf(html, "p1")).not.toContain("data-root-status"); // online says nothing
    expect(rootTitle(peer())).toBe("droplet-1 (paired computer), no recycle bin");
  });
  it("offline is greyed with Offline · Retry", () => {
    const html = rowOf(draw([LOCAL_ROOT, peer({ status: "offline" })]), "p1");
    expect(html).toContain("root offline");
    expect(html).toContain("Offline · <button");
    expect(html).toContain("aria-label=\"Retry droplet-1\"");
    expect(isReachable(peer({ status: "offline" }))).toBe(false);
  });
  it("locked and unpaired say why, without a Retry", () => {
    expect(statusText(peer({ status: "locked" }))).toBe("Keystore locked");
    expect(statusText(peer({ status: "unpaired" }))).toBe("Unpaired");
    expect(canRetry(peer({ status: "locked" }))).toBe(false);
    expect(canRetry(peer({ status: "connecting" }))).toBe(true);
    expect(rowOf(draw([LOCAL_ROOT, peer({ status: "unpaired" })]), "p1")).not.toContain("Retry");
  });
  it("carries a read-only badge when the other side allows no changes", () => {
    expect(rowOf(draw([LOCAL_ROOT, peer({ writable: false })]), "p1")).toContain("data-readonly");
    expect(rowOf(draw([LOCAL_ROOT, peer()]), "p1")).not.toContain("data-readonly");
  });
  it("an older OS (no status) is browsable", () => {
    expect(isReachable(peer({ status: undefined }))).toBe(true);
    expect(statusText(peer({ status: undefined }))).toBeNull();
  });
});

describe("status and Retry", () => {
  it("onRootStatus changes the one root at once", () => {
    const rs = withStatus([LOCAL_ROOT, peer()], "p1", "offline");
    expect(rs.map((r) => r.status)).toEqual([undefined, "offline"]);
  });
  it("is told by the OS and Retry is os_fs_roots {retry}", async () => {
    const sent: [string, Record<string, unknown>][] = [];
    const listeners: ((m: Record<string, unknown>) => void)[] = [];
    const bos = createBos({
      send: async (cmd, args) => (sent.push([cmd, args]), cmd === "os_fs_roots" ? [LOCAL_ROOT, peer({ status: "connecting" })] : null),
      listen: (fn) => (listeners.push(fn), () => undefined),
    });
    const seen: string[] = [];
    bos.fs.onRootStatus((e) => seen.push(`${e.root}:${e.status}`));
    listeners.forEach((l) => l({ bos: 1, event: "os_fs_root_status", root: "p1", status: "online" }));
    expect(seen).toEqual(["p1:online"]);
    const rs = await retryRoot(bos, "p1");
    expect(sent).toEqual([["os_fs_roots", { retry: "p1" }]]);
    expect(rs?.[1]?.status).toBe("connecting");
  });
  it("a refused Retry keeps the old list", async () => {
    const bos = createBos({ send: async () => Promise.reject(new Error("no [unsupported]")), listen: () => () => undefined });
    expect(await retryRoot(bos, "p1")).toBeNull();
  });
});

describe("Connect…", () => {
  it("offers Another BattalionOS computer under the OS", () => {
    expect(draw([LOCAL_ROOT], { onConnect: noop })).toContain("Connect…");
    expect(draw([LOCAL_ROOT])).not.toContain("Connect…");
    expect(CONNECT_PEER_TEXT).toContain("Settings > Paired computers");
  });
});

describe("a slow listing never replaces the folder opened after it (PAIR-QA)", () => {
  it("drops the older answer when a newer listing was asked for, whatever order they land in", async () => {
    const ticket = listingTickets();
    const shown: string[] = [];
    const list = async (name: string, ms: number) => {
      const overtaken = ticket();
      await new Promise((r) => setTimeout(r, ms));
      if (!overtaken()) shown.push(name);
    };
    // The paired computer's folder answers late (one ping on a stuck link); This device was opened after it and answers at once.
    await Promise.all([list("peer:pairqa", 40), list("local:", 5)]);
    expect(shown).toEqual(["local:"]);
    // In order, each answer is shown.
    await list("local:a", 1);
    expect(shown).toEqual(["local:", "local:a"]);
  });
});

describe("PAIR-FU nits", () => {
  it("shows a peer file's path relative to that computer's root, never its absolute path", () => {
    expect(peerWhere(peer({ label: "droplet-1" }), "pairqa/fromA.txt")).toBe("droplet-1 / pairqa / fromA.txt");
    expect(peerWhere(peer({ label: "droplet-1" }), "")).toBe("droplet-1");
  });
  it("a read-only root says why New folder and Paste are off", () => {
    const ro = peer({ writable: false });
    expect(readOnlyWhy(ro)).toContain("read-only");
    expect(readOnlyWhy(peer())).toBeNull();
    const bar = (why: string | null) => renderToStaticMarkup(h(Toolbar, { view: { mode: "list", sort: "name", dir: "asc" }, query: "", hasSelection: false, canPaste: true, onQuery: noop, onView: noop, onUp: null, onNewFolder: noop, onRename: noop, onCopy: noop, onCut: noop, onPaste: noop, onTrash: null, onDelete: noop, readOnlyWhy: why }));
    const off = bar(readOnlyWhy(ro));
    expect(off).toMatch(/<button[^>]*disabled=""[^>]*>New folder/);
    expect(off).toMatch(/<button[^>]*disabled=""[^>]*>Paste/);
    expect(off).toContain("shares its Files read-only");
    expect(bar(null)).not.toMatch(/<button[^>]*disabled=""[^>]*>New folder/);
  });
  it("the read-only chip is its own non-shrinking element beside the whole name", () => {
    const html = rowOf(draw([LOCAL_ROOT, peer({ label: "a-very-long-computer-name-here", writable: false })]), "p1");
    expect(html).toContain("a-very-long-computer-name-here");
    expect(html).toContain("data-readonly");
  });
});
