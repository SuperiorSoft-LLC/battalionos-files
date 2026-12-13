// SPDX-License-Identifier: Apache-2.0
// One modal for every question the app asks: a confirm, or a name to type (rename, new folder). Esc cancels.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { badName } from "../path";

export type Ask =
  | { kind: "confirm"; title: string; text: string; ok: string; danger?: boolean; onOk: () => void; /** PAIR-4: a notice with one button (no Cancel). */ only?: boolean }
  | { kind: "name"; title: string; initial: string; ok: string; onOk: (name: string) => void };

export function Dialog({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  const [name, setName] = useState(ask.kind === "name" ? ask.initial : "");
  const input = useRef<HTMLInputElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ask.kind === "name") {
      const el = input.current;
      el?.focus();
      const dot = ask.initial.lastIndexOf(".");
      el?.setSelectionRange(0, dot > 0 ? dot : ask.initial.length);
    } else okBtn.current?.focus();
  }, [ask]);
  const problem = ask.kind === "name" ? badName(name) : null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (problem) return;
    onClose();
    if (ask.kind === "name") ask.onOk(name.trim());
    else ask.onOk();
  };
  return (
    <div className="backdrop" onMouseDown={onClose}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") onClose();
        }}
        onSubmit={submit}
      >
        <h2 id="dlg-title">{ask.title}</h2>
        {ask.kind === "confirm" ? (
          <p>{ask.text}</p>
        ) : (
          <>
            <input ref={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" aria-invalid={!!problem} aria-describedby="dlg-problem" />
            <p id="dlg-problem" className="error" role="alert">{name !== ask.initial ? problem : null}</p>
          </>
        )}
        <div className="actions">
          {!(ask.kind === "confirm" && ask.only) && <button type="button" onClick={onClose}>Cancel</button>}
          <button ref={okBtn} type="submit" className={ask.kind === "confirm" && ask.danger ? "danger" : "primary"} disabled={!!problem}>
            {ask.ok}
          </button>
        </div>
      </form>
    </div>
  );
}
