// SPDX-License-Identifier: Apache-2.0
// Drag to move within the app: the dragged paths travel as JSON under this app's own type.
import type { DragEvent } from "react";

const TYPE = "application/x-bos-files-paths";
/** FS-REMOTE-3: the root the dragged paths are on (a drop on another root is a cross-root copy). */
const ROOT_TYPE = "application/x-bos-files-root";

export function dragProps(paths: () => string[], root?: string) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(TYPE, JSON.stringify(paths()));
      if (root) e.dataTransfer.setData(ROOT_TYPE, root);
      e.dataTransfer.effectAllowed = "copyMove";
    },
  };
}

export function dropProps(dir: string, onDrop: (paths: string[], dir: string, fromRoot?: string) => void, effect: "move" | "copy" = "move") {
  return {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes(TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = effect;
      e.currentTarget.classList.add("drop");
    },
    onDragLeave: (e: DragEvent) => e.currentTarget.classList.remove("drop"),
    onDrop: (e: DragEvent) => {
      e.currentTarget.classList.remove("drop");
      const raw = e.dataTransfer.getData(TYPE);
      if (!raw) return;
      e.preventDefault();
      try {
        const paths = JSON.parse(raw) as unknown;
        if (Array.isArray(paths)) onDrop(paths.filter((p): p is string => typeof p === "string"), dir, e.dataTransfer.getData(ROOT_TYPE) || undefined);
      } catch {
        // not ours
      }
    },
  };
}
