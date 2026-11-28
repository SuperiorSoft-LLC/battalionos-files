// SPDX-License-Identifier: Apache-2.0
// Drag to move within the app: the dragged paths travel as JSON under this app's own type.
import type { DragEvent } from "react";

const TYPE = "application/x-bos-files-paths";

export function dragProps(paths: () => string[]) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(TYPE, JSON.stringify(paths()));
      e.dataTransfer.effectAllowed = "move";
    },
  };
}

export function dropProps(dir: string, onDrop: (paths: string[], dir: string) => void) {
  return {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes(TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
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
        if (Array.isArray(paths)) onDrop(paths.filter((p): p is string => typeof p === "string"), dir);
      } catch {
        // not ours
      }
    },
  };
}
