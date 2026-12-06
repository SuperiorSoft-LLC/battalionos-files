# Files for BattalionOS

A directory app for [BattalionOS](https://github.com/SuperiorSoft-LLC): browse the folders under the OS root, copy, move,
rename, recycle and delete, preview and edit text, view images.

**This is an example third-party app.** It is built the way anyone outside the BattalionOS repo would build one: a page-only
React + Vite app from the `templates/page-app` template, talking to the OS only through the public client
`@battalionos/app-api` and the documented `os_fs_*` / `os_store_*` calls. It uses no private OS shortcuts.

## Features

- Places: a sidebar of the file roots the OS offers (`bos.fs.roots()`): this device and any remote folders set up in the
  OS (a "remote" badge). Every action works on the open root; a root without a recycle bin hides Recycle, and a remote
  folder that cannot be reached says so with a Try again button. The OS keeps the remote url and token; the app sees an id.
- Breadcrumbs, a list/grid toggle, sort (name, modified, size, type; folders first) and a search filter.
- New folder, rename, copy / cut / paste, move to recycle bin, delete permanently (asks first), drag to move (onto a folder
  or a breadcrumb).
- A details pane (size, modified, created, where) with a text view you can edit and save, and an image view.
- The current folder is watched (`os_fs_watch`): changes made elsewhere show up live.
- The last folder and the view are remembered in the app's own store (`os_store`).
- Keyboard: arrows, Home/End, Enter opens, Backspace goes up, F2 renames, Del recycles, Shift+Del deletes,
  Ctrl+C / Ctrl+X / Ctrl+V, Ctrl+A, Ctrl+Shift+N new folder, Ctrl+S saves the text.
- Clear messages from the API's typed errors (`NotFoundError`, `ExistsError`, `PermissionError`, ...).

Permissions (`app.json`): `files.read`, `files.write`. Nothing else.

## Build

Node 22 and pnpm 11.

```
pnpm install
pnpm dev          # http://127.0.0.1:5173 in a plain browser, on the package's in-memory local backend (no OS, no disk)
pnpm typecheck
pnpm test         # vitest: the app's logic on the local backend, and the packer
pnpm build        # dist-app/ = app.json + ui/
pnpm package      # out/: .bosapp per platform + .minisig, feed.json, catalog-entry.json, public.key
```

## Install it locally in BattalionOS

1. `pnpm build`, then `pnpm package`. Without `BOS_APP_SIGNING_KEY` in the environment the package is signed with a
   **throwaway key**: fine for trying it on your own machine, never for publishing.
2. In BattalionOS open the **Armory**, tab **Installed**, and choose **Install from folder…**. Pick this project folder
   (the Armory takes the `.bosapp` for your device from `out/`), or the `out/` or `dist-app/` folder. Or choose
   **Package file…** and pick `out/files-0.2.0-windows-x86_64.bosapp`.
3. The Armory asks **Unsigned local app: install it only if you built it.** Confirm; Files installs, marked **Local**.
4. To update: bump `version` in `app.json`, build and package again, and use **Reinstall from folder** on the app's page.

## How `@battalionos/app-api` is used

The package is not on npm yet, so it is **vendored**: `vendor/app-api/` is a copy of `packages/app-api` from the
BattalionOS repo (source commit in [vendor/app-api/VENDORED.md](vendor/app-api/VENDORED.md)), and `package.json` depends
on it with `"@battalionos/app-api": "link:./vendor/app-api"`. When the package is published, replace that with a version.

## Signing and releases

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) only typechecks, tests and builds. There is no signing or
release step yet: a release needs the app's real signing key (`BOS_APP_SIGNING_KEY`), which is added later.

License: Apache-2.0 (`LICENSE`; LICENSE-FIX-1, owner decision 2026-12-06: apps are Apache-2.0, only the BattalionOS core is MPL-2.0). `vendor/` keeps the licence of the copy it vendored (Apache-2.0).
