// SPDX-License-Identifier: Apache-2.0
// Paths are relative to the OS root, joined with "/". "" is the root.
export const join = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);
export const parent = (path: string) => path.split("/").slice(0, -1).join("/");
export const base = (path: string) => path.split("/").pop() ?? "";
export const crumbs = (dir: string) => (dir ? dir.split("/") : []);
/** True when `path` is `dir` or inside it. */
export const within = (path: string, dir: string) => path === dir || path.startsWith(`${dir}/`);
export const ext = (name: string) => {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
};
const IMAGE = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico"]);
export const isImage = (name: string) => IMAGE.has(ext(name));
export const mimeOf = (name: string) => {
  const e = ext(name);
  if (e === "svg") return "image/svg+xml";
  if (e === "jpg") return "image/jpeg";
  if (e === "ico") return "image/x-icon";
  return `image/${e}`;
};
/** `name`, or "name (2).ext", "name (3).ext"... the first one not in `taken`. */
export function freeName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name;
  const e = ext(name);
  const stem = e ? name.slice(0, -(e.length + 1)) : name;
  for (let i = 2; ; i++) {
    const n = e ? `${stem} (${i}).${e}` : `${stem} (${i})`;
    if (!taken.has(n)) return n;
  }
}
/** The problem with a name for one entry (empty, slashes, "." or ".."), or null when it is fine. */
export function badName(name: string): string | null {
  const n = name.trim();
  if (!n) return "A name is needed.";
  if (/[\\/]/.test(n)) return "A name cannot contain / or \\.";
  if (n === "." || n === "..") return "That name is reserved.";
  return null;
}
