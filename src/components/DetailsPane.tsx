// SPDX-License-Identifier: Apache-2.0
// The selected entry: its details, and a preview (text you can edit and save, or an image).
import { type Bos, type FsRoot, type FsStat } from "@battalionos/app-api";
import { useEffect, useState } from "react";
import { describeError } from "../errors";
import { formatDate, formatSize } from "../listing";
import { isImage, mimeOf } from "../path";
import { peerWhere } from "../roots";

/** Above this a text file is not opened for editing (the OS's own read limit still applies under it). */
const TEXT_PREVIEW_MAX = 2 * 1024 * 1024;

type Preview = { kind: "none" } | { kind: "loading" } | { kind: "text"; text: string } | { kind: "image"; url: string } | { kind: "error"; message: string };

export function DetailsPane({ bos, path, onSaved, root }: { bos: Bos; path: string | null; onSaved: (msg: string) => void; root?: FsRoot }) {
  const [stat, setStat] = useState<FsStat | null>(null);
  const [statErr, setStatErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview>({ kind: "none" });
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    let url: string | null = null;
    let gotStat = false;
    setStat(null);
    setStatErr(null);
    setSaveErr(null);
    setPreview({ kind: "none" });
    if (path === null) return;
    (async () => {
      try {
        const s = await bos.fs.stat(path);
        if (!live) return;
        gotStat = true;
        setStat(s);
        if (s.target !== "file") return;
        setPreview({ kind: "loading" });
        if (isImage(s.name)) {
          const bytes = await bos.fs.readBytes(path);
          url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeOf(s.name) }));
          if (live) setPreview({ kind: "image", url });
        } else if (s.size > TEXT_PREVIEW_MAX) {
          if (live) setPreview({ kind: "error", message: `Too large to preview (${formatSize(s.size)}).` });
        } else {
          const text = await bos.fs.readText(path);
          if (live) {
            setPreview({ kind: "text", text });
            setDraft(text);
          }
        }
      } catch (e) {
        if (!live) return;
        if (!gotStat) setStatErr(describeError(e, "Reading the details"));
        setPreview({ kind: "error", message: describeError(e, "The preview") });
      }
    })();
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [bos, path]);

  if (path === null) return <aside className="details muted">Select a file to see its details.</aside>;
  if (statErr) return <aside className="details"><p className="error" role="alert">{statErr}</p></aside>;
  if (!stat) return <aside className="details muted" aria-busy>Loading…</aside>;

  const dirty = preview.kind === "text" && draft !== preview.text;
  const save = async () => {
    setSaving(true);
    setSaveErr(null);
    try {
      await bos.fs.writeText(path, draft, { overwrite: true });
      setPreview({ kind: "text", text: draft });
      onSaved(`Saved ${stat.name}.`);
    } catch (e) {
      setSaveErr(describeError(e, "Saving"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside className="details" aria-label="Details">
      <h2 title={stat.name}>{stat.name}</h2>
      <dl>
        <dt>Type</dt><dd>{stat.target === "dir" ? "Folder" : "File"}{stat.kind === "link" ? " (link)" : ""}</dd>
        {stat.target === "file" && (<><dt>Size</dt><dd>{formatSize(stat.size)}</dd></>)}
        <dt>Modified</dt><dd>{formatDate(stat.modified)}</dd>
        <dt>Created</dt><dd>{formatDate(stat.created)}</dd>
        {stat.readonly && (<><dt>Access</dt><dd>Read-only</dd></>)}
        <dt>Where</dt><dd className="where">{root?.kind === "peer" ? peerWhere(root, path) : stat.display}</dd>
      </dl>
      {preview.kind === "loading" && <p className="muted" aria-busy>Loading preview…</p>}
      {preview.kind === "error" && <p className="muted">{preview.message}</p>}
      {preview.kind === "image" && <img className="preview" src={preview.url} alt={stat.name} />}
      {preview.kind === "text" && (
        <form
          className="editor"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            readOnly={stat.readonly}
            aria-label={`Contents of ${stat.name}`}
            spellCheck={false}
            onKeyDown={(e) => {
              e.stopPropagation();
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                if (dirty) void save();
              }
            }}
          />
          <div className="bar">
            <span className="error" role="alert">{saveErr}</span>
            <span>
              {dirty && <button type="button" onClick={() => setDraft(preview.text)}>Revert</button>}{" "}
              <button type="submit" className="primary" disabled={!dirty || saving || stat.readonly} title="Save (Ctrl+S)">
                {saving ? "Saving…" : "Save"}
              </button>
            </span>
          </div>
        </form>
      )}
    </aside>
  );
}
