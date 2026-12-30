import { type ClipboardEvent, type DragEvent, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Field } from "./Field";
import { toast } from "./Toast";
import "./forms.css";

interface Props {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the box. */
  labelUnseen?: boolean;
  value: string;
  onChange: (value: string) => void;
  /** The files added so far, held by the product like `value`. */
  files: readonly File[];
  /** Called with all of them after some were added or one was removed. */
  onFiles: (files: File[]) => void;
  /** An example, such as "Such as Thank you, we will be there". It never replaces the label. */
  placeholder?: string;
  /** While it is being sent, or cannot be written in: nothing is typed, added or removed. */
  disabled?: boolean;
  /** As in Field. */
  error?: string;
}

/** A box to write in that also takes files: by a button, dropped on it or pasted into it. */
export function WritingBox({ files, onFiles, disabled, ...field }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [said, setSaid] = useState("");
  /** Where a file was just removed, so that the keyboard can go on from there. */
  const removed = useRef<number>(undefined);

  useEffect(() => {
    const at = removed.current;
    if (at === undefined) return;
    removed.current = undefined;
    const buttons = root.current?.querySelectorAll<HTMLButtonElement>(".writing-file button");
    const next = buttons?.[Math.min(at, buttons.length - 1)];
    (next ?? root.current?.querySelector<HTMLButtonElement>(".writing-add"))?.focus();
  });

  const add = (more: File[]): void => {
    if (!more.length) return;
    onFiles([...files, ...more]);
    setSaid(`Added ${more.map((file) => file.name).join(", ")}`);
  };

  const paste = (event: ClipboardEvent): void => {
    const { files: pasted, types } = event.clipboardData;
    // Words copied from a document come with a picture of themselves: those are pasted as words.
    if (disabled || !pasted.length || (types.includes("text/plain") && types.includes("text/html"))) return;
    // A copied file also brings its name as words, which would be typed.
    event.preventDefault();
    add([...pasted]);
  };

  // Words that are dragged are left to the box. Files are always taken here, also while disabled: left to the browser,
  // a dropped file is opened in place of the page.
  const drag = (event: DragEvent): void => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    setOver(!disabled);
  };

  const drop = (event: DragEvent): void => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setOver(false);
    if (disabled) return;
    let folder = false;
    const dropped: File[] = [];
    for (const item of event.dataTransfer.items) {
      // A folder comes as a file that cannot be read.
      if (item.webkitGetAsEntry?.()?.isDirectory) folder = true;
      else {
        const file = item.getAsFile();
        if (file) dropped.push(file);
      }
    }
    add(dropped);
    if (folder) toast("A folder cannot be added. Add the files in it.", "problem");
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dropping and pasting are extra ways; "Add files" does the same
    <div
      ref={root}
      className="writing"
      data-over={over || undefined}
      onPaste={paste}
      onDragEnter={drag}
      onDragOver={drag}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={drop}
    >
      <Field {...field} long disabled={disabled} />
      {files.length > 0 && (
        <ul className="ruled" aria-label="Files">
          {files.map((file, at) => (
            <li key={keyOf(file)} className="writing-file">
              <Preview file={file} />
              <span className="writing-name">
                {file.name} <span className="small soft figures">{size(file.size)}</span>
              </span>
              <Button
                kind="bare"
                label={`Remove ${file.name}`}
                disabled={disabled}
                onPress={() => {
                  removed.current = at;
                  setSaid(`Removed ${file.name}`);
                  onFiles(files.filter((_, i) => i !== at));
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button className="writing-add" disabled={disabled} onPress={() => picker.current?.click()}>
          Add files
        </Button>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            add([...(event.target.files ?? [])]);
            // So that the same file can be picked again after it was removed.
            event.target.value = "";
          }}
        />
      </div>
      <p className="unseen" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

const keys = new WeakMap<File, number>();
let count = 0;

/** A file has no id of its own, and two may share a name, as pasted pictures do. */
function keyOf(file: File): number {
  const key = keys.get(file) ?? ++count;
  keys.set(file, key);
  return key;
}

function size(bytes: number): string {
  if (bytes < 1000) return `${bytes}\u00a0B`;
  if (bytes < 999_500) return `${Math.round(bytes / 1000)}\u00a0KB`;
  return `${(bytes / 1_000_000).toFixed(1)}\u00a0MB`;
}

/** A small picture of a picture; a sheet of paper for anything else, and for a picture the browser cannot draw. */
function Preview({ file }: { file: File }) {
  const [address, setAddress] = useState("");
  useEffect(() => {
    if (!file.type.startsWith("image/")) return;
    const made = URL.createObjectURL(file);
    setAddress(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return (
    <span className="writing-preview">
      {address ? (
        <img src={address} alt="" onError={() => setAddress("")} />
      ) : (
        <svg width="20" height="24" viewBox="0 0 20 24" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M2 1h11l5 5v17H2zM13 1v5h5" strokeWidth="1.5" />
        </svg>
      )}
    </span>
  );
}
