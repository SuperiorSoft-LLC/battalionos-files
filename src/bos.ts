// SPDX-License-Identifier: Apache-2.0
// The one client of this page. Under BattalionOS it talks to the OS; in a plain browser (`pnpm dev`) it runs on the
// package's local backend: an in-memory file tree with sample files, the store kept in localStorage, unless the person
// connects to a file service first (FS-REMOTE-4, Connect.tsx).
import { connect } from "@battalionos/app-api";

export const bos = connect({
  local: {
    files: {
      "Welcome.md": "# Files\n\nThis tree is the local backend: nothing here touches your disk.\n",
      "Documents/notes.txt": "- rename me with F2\n- drag me onto a folder\n",
      "Documents/Work/plan.md": "# Plan\n",
      "Pictures/dot.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="28" fill="#5b8def"/></svg>',
    },
    storage: typeof localStorage === "undefined" ? undefined : localStorage,
    storageKey: "files",
  },
});
