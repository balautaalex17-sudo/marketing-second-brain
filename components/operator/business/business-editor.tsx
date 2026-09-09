"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  businessRecords,
  businessSections,
  type BusinessRecord,
  type BusinessSection,
} from "@/lib/operator/business-catalog";
import { saveBusinessDraft, type RecordDraft } from "@/lib/operator/business-drafts";
import { keepDialogFocus } from "../dialog-focus";

export function BusinessEditor({
  record,
  draft,
  isNew,
  onClose,
  onSaved,
}: {
  record: BusinessRecord;
  draft?: RecordDraft;
  isNew: boolean;
  onClose: () => void;
  onSaved: (record: BusinessRecord) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(isNew ? "" : record.title);
  const [description, setDescription] = useState(record.description);
  const [section, setSection] = useState(record.section);
  const [templateId, setTemplateId] = useState(
    businessRecords.find((r) => r.section === record.section)?.id ?? "desk-kit",
  );
  const [fields, setFields] = useState(record.fields);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(record.fields.map((f) => [f.id, draft?.values[f.id] ?? f.value ?? ""])),
  );
  const [note, setNote] = useState(draft?.note ?? "");
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function changeSection(value: BusinessSection) {
    setSection(value);
    const template = businessRecords.find((r) => r.section === value);
    if (template) changeTemplate(template.id);
  }
  function changeTemplate(id: string) {
    const template = businessRecords.find((r) => r.id === id);
    setTemplateId(id);
    const next = template?.fields.map((f) => ({ id: f.id, label: f.label })) ?? [];
    setFields(next);
    setValues({});
  }
  function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Give the record a name.");
      return;
    }
    const updated = {
      ...record,
      title: title.trim(),
      description: description.trim(),
      section,
      fields,
    };
    const changed = Object.fromEntries(
      fields
        .filter((f) => (values[f.id] ?? "").trim() !== (f.value ?? ""))
        .map((f) => [f.id, (values[f.id] ?? "").trim()]),
    );
    try {
      saveBusinessDraft(updated, {
        values: changed,
        note: note.trim(),
        updatedAt: new Date().toISOString(),
      });
      dialog.current?.close();
      onSaved(updated);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The draft could not be saved.");
    }
  }
  return (
    <dialog
      className="bw-editor"
      ref={dialog}
      aria-labelledby="bw-editor-title"
      onKeyDown={keepDialogFocus}
      onClose={onClose}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          event.currentTarget.close();
      }}
    >
      <form onSubmit={save}>
        <header>
          <div>
            <span className="bw-eyebrow">Local business draft</span>
            <h2 id="bw-editor-title">{isNew ? "Add a business record" : record.title}</h2>
          </div>
          <button type="button" className="op-text-link" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </header>
        <p className="bw-editor-note">
          Saved in this browser for review. Existing source records stay available.
        </p>
        {isNew || record.local ? (
          <div className="bw-editor-identity">
            {isNew ? (
              <>
                <label>
                  Section
                  <select
                    value={section}
                    onChange={(e) => changeSection(e.target.value as BusinessSection)}
                  >
                    {businessSections
                      .filter((s) => s.id !== "summary")
                      .map((s) => (
                        <option value={s.id} key={s.id}>
                          {s.label}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Fields based on
                  <select value={templateId} onChange={(e) => changeTemplate(e.target.value)}>
                    {businessRecords
                      .filter((r) => r.section === section)
                      .map((r) => (
                        <option value={r.id} key={r.id}>
                          {r.title}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            ) : null}
            <label>
              Record name
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={120}
              />
            </label>
            <label className="bw-wide">
              Short description
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
              />
            </label>
          </div>
        ) : null}
        <div className="bw-editor-fields">
          {fields.map((f) => (
            <label key={f.id}>
              {f.label}
              <textarea
                rows={2}
                value={values[f.id] ?? ""}
                onChange={(e) => setValues({ ...values, [f.id]: e.target.value })}
                placeholder="Not supplied"
                maxLength={2000}
              />
              {f.hint ? <small>{f.hint}</small> : null}
            </label>
          ))}
        </div>
        <label className="bw-editor-source">
          Source or context for these changes
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Document name, URL, or reason for the update"
            maxLength={2000}
          />
        </label>
        {error ? (
          <p className="bw-form-error" role="alert">
            {error}
          </p>
        ) : null}
        <footer>
          <span>Draft · not confirmed</span>
          <button className="gd-primary" type="submit">
            Save draft
          </button>
        </footer>
      </form>
    </dialog>
  );
}
