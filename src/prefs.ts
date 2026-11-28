// SPDX-License-Identifier: Apache-2.0
// What the app remembers in its own store (os_store): the last folder and the view.
import { NotFoundError, type Bos } from "@battalionos/app-api";
import { readView, type ViewPrefs } from "./listing";

export const KEY_DIR = "lastDir";
export const KEY_VIEW = "view";

/** The last folder if it still exists (else the root), and the view. A store that cannot be read gives the defaults. */
export async function loadPrefs(bos: Bos): Promise<{ dir: string; view: ViewPrefs }> {
  let dir = "";
  let view = readView(undefined);
  try {
    view = readView(await bos.store.get(KEY_VIEW));
    const d = await bos.store.get<string>(KEY_DIR);
    if (typeof d === "string" && d) {
      try {
        if ((await bos.fs.stat(d)).target === "dir") dir = d;
      } catch (e) {
        if (!(e instanceof NotFoundError)) throw e;
      }
    }
  } catch {
    // keep the defaults
  }
  return { dir, view };
}
export const saveDir = (bos: Bos, dir: string) => bos.store.set(KEY_DIR, dir);
export const saveView = (bos: Bos, view: ViewPrefs) => bos.store.set(KEY_VIEW, view);
