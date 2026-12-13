// SPDX-License-Identifier: Apache-2.0
// One clear sentence for each typed error of @battalionos/app-api.
import { BosError, ExistsError, LeavesRootError, NotAvailableError, NotFoundError, PermissionError, TimeoutError, TooLargeError } from "@battalionos/app-api";

export function describeError(e: unknown, what = "That"): string {
  if (e instanceof PermissionError) {
    if (e.permission) return `${what} needs the '${e.permission}' permission, which this app was not given.`;
    // PAIR-QA: a refusal that names no app permission is the far side's (a paired computer with "Allow changes" off): its words.
    return `${what} was refused: ${e.message}`;
  }
  if (e instanceof NotFoundError) return `${what} failed: it no longer exists (moved or deleted elsewhere?).`;
  if (e instanceof ExistsError) return `${what} failed: something with that name is already there.`;
  if (e instanceof LeavesRootError) return `${what} failed: the path is outside the OS root.`;
  if (e instanceof TooLargeError) return `${what} failed: it is over the size limit set in the OS settings.`;
  if (e instanceof NotAvailableError) return `${what} is not available here.`;
  if (e instanceof TimeoutError) return `${what} failed: the OS did not answer in time.`;
  if (e instanceof BosError) {
    switch (e.code) {
      case "not_text": return `${what} failed: it is not a text file.`;
      case "not_empty": return `${what} failed: the folder is not empty.`;
      case "not_a_folder": return `${what} failed: that is not a folder.`;
      case "not_a_file": return `${what} failed: that is not a file.`;
      case "unreachable": return `${what} failed: the remote folder cannot be reached. Is its file service running? Try again when it is.`;
      case "unauthorized": return `${what} failed: the remote folder refused the OS's token. Check the folder's token in the OS settings.`;
      case "no_root": return `${what} failed: that folder is no longer set up in the OS.`;
      case "unsupported": return `${what} is not supported by this folder.`;
      case "is_root": return `${what} failed: the root folder itself cannot be changed.`;
      // PAIR-4 (app-api at 3bba02e): the shared path rule refuses ".." and other unsafe names as bad_path.
      case "bad_path": return `${what} failed: the path is not allowed (outside the OS root or an unsafe name).`;
      default: return `${what} failed: ${e.message}`;
    }
  }
  return `${what} failed: ${e instanceof Error ? e.message : String(e)}`;
}
