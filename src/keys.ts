// SPDX-License-Identifier: Apache-2.0
// Keyboard: which action a key means in the file list.
export type KeyAction =
  | { do: "move"; by: number }
  | { do: "first" | "last" | "open" | "up" | "rename" | "trash" | "delete" | "copy" | "cut" | "paste" | "selectAll" | "newFolder" };

/** `cols` is how many entries one row holds (1 in the list view). */
export function keyAction(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean }, cols = 1): KeyAction | null {
  if (e.ctrlKey || e.metaKey) {
    switch (e.key.toLowerCase()) {
      case "c": return { do: "copy" };
      case "x": return { do: "cut" };
      case "v": return { do: "paste" };
      case "a": return { do: "selectAll" };
      case "n": return e.shiftKey ? { do: "newFolder" } : null;
      default: return null;
    }
  }
  switch (e.key) {
    case "ArrowDown": return { do: "move", by: cols };
    case "ArrowUp": return { do: "move", by: -cols };
    case "ArrowRight": return cols > 1 ? { do: "move", by: 1 } : null;
    case "ArrowLeft": return cols > 1 ? { do: "move", by: -1 } : null;
    case "Home": return { do: "first" };
    case "End": return { do: "last" };
    case "Enter": return { do: "open" };
    case "Backspace": return { do: "up" };
    case "F2": return { do: "rename" };
    case "Delete": return e.shiftKey ? { do: "delete" } : { do: "trash" };
    default: return null;
  }
}
