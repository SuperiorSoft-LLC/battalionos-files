// SPDX-License-Identifier: Apache-2.0
// WINDOW-MODEL-2: Files opens in a window of its own on the desktop (not the fill area), at a size a directory listing fits.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = JSON.parse(readFileSync("app.json", "utf8"));
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

describe("app.json", () => {
  it("launches windowed with a default and a minimum size", () => {
    expect(app.ui.window.mode).toBe("windowed");
    expect(app.ui.window).toMatchObject({ width: 1000, height: 680, minWidth: 640, minHeight: 420 });
    expect(app.ui.window.minWidth).toBeLessThanOrEqual(app.ui.window.width);
    expect(app.ui.window.minHeight).toBeLessThanOrEqual(app.ui.window.height);
  });

  it("keeps package.json at the app's version", () => {
    expect(app.version).toBe("0.2.0");
    expect(pkg.version).toBe(app.version);
  });
});
