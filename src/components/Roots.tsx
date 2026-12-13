// SPDX-License-Identifier: Apache-2.0
// FS-REMOTE-5: the sidebar of roots. A remote root carries a badge; one without a recycle bin says so.
// FS-REMOTE-3: items dragged onto another root are copied to its top folder.
// PAIR-4: a paired computer (kind "peer") is drawn with a computer icon and its status; an offline one is greyed with
// "Offline · Retry" (Retry answers at once). "Connect…" offers "Another BattalionOS computer" (Settings > Paired computers).
import type { FsRoot } from "@battalionos/app-api";
import { canRetry, isReachable, rootIcon, rootTitle, statusText } from "../roots";
import { dropProps } from "./drag";

export function Roots({ roots, current, onOpen, onDrop, onRetry, onConnect }: {
  roots: FsRoot[];
  current: string;
  onOpen: (id: string) => void;
  onDrop?: (paths: string[], fromRoot: string, toRoot: string) => void;
  /** PAIR-4: Retry a peer root that is offline. */
  onRetry?: (id: string) => void;
  /** PAIR-4: the "Connect…" entry (under the OS only). */
  onConnect?: () => void;
}) {
  return (
    <nav className="roots" aria-label="Places">
      {roots.map((r) => {
        const reachable = isReachable(r);
        const st = statusText(r);
        const cls = ["root", r.id === current ? "current" : "", reachable ? "" : "offline"].filter(Boolean).join(" ");
        return (
          <div key={r.id} className="root-row" data-root={r.id} data-kind={r.kind} data-status={r.status ?? ""}>
            <button
              type="button"
              className={cls}
              aria-current={r.id === current ? "true" : undefined}
              onClick={() => onOpen(r.id)}
              {...(onDrop && r.id !== current && r.writable && reachable ? dropProps("", (paths, _dir, from) => onDrop(paths, from ?? current, r.id), "copy") : {})}
              title={rootTitle(r)}
            >
              <span className="label">{rootIcon(r)} {r.label}</span>
              {r.kind === "remote" && <span className="badge">remote</span>}
              {!r.writable && <span className="badge" data-readonly>read-only</span>}
            </button>
            {st && (
              <span className="root-status muted" data-root-status>
                {st}
                {canRetry(r) && onRetry && (
                  <>
                    {" · "}
                    <button type="button" className="link" onClick={() => onRetry(r.id)} aria-label={`Retry ${r.label}`}>Retry</button>
                  </>
                )}
              </span>
            )}
          </div>
        );
      })}
      {onConnect && (
        <button type="button" className="root connect-entry" onClick={onConnect} data-connect>
          <span className="label">＋ Connect…</span>
        </button>
      )}
    </nav>
  );
}

/** PAIR-4: what "Connect…" says: paired computers are added in the OS's own Settings (the pairing secret lives in its keystore). */
export const CONNECT_PEER_TITLE = "Another BattalionOS computer";
export const CONNECT_PEER_TEXT =
  "To browse another BattalionOS computer here, pair it in Settings > Paired computers: on that computer choose Pair a computer, then on this one choose Add a computer and paste its link (or its address and code). It then shows in this sidebar with its status.";
