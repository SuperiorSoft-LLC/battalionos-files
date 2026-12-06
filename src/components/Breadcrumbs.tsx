// SPDX-License-Identifier: Apache-2.0
// The path of the current folder; each part opens that folder and takes a drop (move into it).
import { crumbs } from "../path";
import { dropProps } from "./drag";

export function Breadcrumbs({ rootLabel, dir, onOpen, onDrop }: { rootLabel?: string; dir: string; onOpen: (dir: string) => void; onDrop: (paths: string[], dir: string) => void }) {
  const parts = crumbs(dir);
  const at = (i: number) => parts.slice(0, i + 1).join("/");
  return (
    <nav className="crumbs" aria-label="Folder path">
      <button type="button" className="crumb" onClick={() => onOpen("")} {...dropProps("", onDrop)} aria-current={dir === "" ? "page" : undefined}>
        {rootLabel ?? "Root"}
      </button>
      {parts.map((p, i) => (
        <span key={at(i)}>
          <span className="sep" aria-hidden>›</span>
          <button type="button" className="crumb" onClick={() => onOpen(at(i))} {...dropProps(at(i), onDrop)} aria-current={i === parts.length - 1 ? "page" : undefined}>
            {p}
          </button>
        </span>
      ))}
    </nav>
  );
}
