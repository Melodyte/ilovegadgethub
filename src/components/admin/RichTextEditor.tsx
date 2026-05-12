"use client";

import { useEffect, useRef } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeightClassName?: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hasHtmlMarkup(value: string) {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function valueToHtml(value: string) {
  if (!value.trim()) return "";
  if (hasHtmlMarkup(value)) return value;
  return value
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function plainToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

const ALLOWED_TAGS = new Set([
  "P", "DIV", "BR", "STRONG", "B", "EM", "I", "U",
  "H1", "H2", "H3", "H4", "H5", "H6",
  "UL", "OL", "LI", "BLOCKQUOTE", "A", "SPAN",
]);

function sanitize(rawHtml: string) {
  if (typeof window === "undefined") return rawHtml;
  const doc = new DOMParser().parseFromString(rawHtml, "text/html");
  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (!ALLOWED_TAGS.has(el.tagName)) {
        const parent = el.parentNode;
        if (parent) {
          while (el.firstChild) parent.insertBefore(el.firstChild, el);
          parent.removeChild(el);
          return;
        }
      } else {
        [...el.attributes].forEach((attr) => {
          if (!(el.tagName === "A" && attr.name === "href")) {
            el.removeAttribute(attr.name);
          }
        });
      }
    }
    [...node.childNodes].forEach(walk);
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

const toolbar: Array<{ label: string; command: string; value?: string }> = [
  { label: "B", command: "bold" },
  { label: "I", command: "italic" },
  { label: "U", command: "underline" },
  { label: "H2", command: "formatBlock", value: "<h2>" },
  { label: "P", command: "formatBlock", value: "<p>" },
  { label: "• List", command: "insertUnorderedList" },
  { label: "1. List", command: "insertOrderedList" },
  { label: "Quote", command: "formatBlock", value: "<blockquote>" },
];

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write content...",
  minHeightClassName = "min-h-[280px]",
}: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const isSelfUpdate = useRef(false);

  // On mount: populate the editor with the initial value.
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = valueToHtml(value);
    }
    // Only run on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When parent changes value externally (e.g. switching articles),
  // update the editor DOM. Skip if we caused the change ourselves.
  useEffect(() => {
    if (isSelfUpdate.current) {
      isSelfUpdate.current = false;
      return;
    }
    if (!editorRef.current) return;
    const html = valueToHtml(value);
    // Only overwrite if actually different to avoid cursor reset.
    if (editorRef.current.innerHTML !== html) {
      editorRef.current.innerHTML = html;
    }
  }, [value]);

  function emitChange() {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML || "";
    isSelfUpdate.current = true;
    onChange(html);
  }

  function runCommand(cmd: string, val?: string) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    emitChange();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();

    const clipHtml = e.clipboardData.getData("text/html");
    const clipText = e.clipboardData.getData("text/plain");
    if (!clipHtml && !clipText) return;

    const editor = editorRef.current;
    if (!editor) return;

    const cleaned = clipHtml ? sanitize(clipHtml) : plainToHtml(clipText);
    if (!cleaned) return;

    // Insert at cursor using Selection API (works in all browsers).
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      // No selection — just append.
      editor.innerHTML += cleaned;
      emitChange();
      return;
    }

    // Make sure the selection is inside our editor.
    if (!editor.contains(sel.anchorNode)) {
      editor.focus();
      const r = document.createRange();
      r.selectNodeContents(editor);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }

    const range = sel.getRangeAt(0);
    range.deleteContents();

    const frag = range.createContextualFragment(cleaned);
    const lastNode = frag.lastChild;
    range.insertNode(frag);

    // Move cursor to end of pasted content.
    if (lastNode) {
      const newRange = document.createRange();
      newRange.setStartAfter(lastNode);
      newRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(newRange);
    }

    emitChange();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        {toolbar.map((item) => (
          <button
            key={`${item.command}-${item.label}`}
            type="button"
            onMouseDown={(ev) => ev.preventDefault()}
            onClick={() => runCommand(item.command, item.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
          >
            {item.label}
          </button>
        ))}
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        onBlur={emitChange}
        onPaste={handlePaste}
        data-placeholder={placeholder}
        className={`prose prose-slate max-w-none overflow-y-auto px-4 py-3 font-sans text-sm text-slate-800 outline-none ${minHeightClassName} max-h-[420px] [&:empty:before]:pointer-events-none [&:empty:before]:text-slate-400 [&:empty:before]:content-[attr(data-placeholder)] [&_*]:font-sans [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_h2]:mt-2 [&_h2]:font-sans [&_h2]:text-lg [&_h3]:font-sans [&_li]:my-1 [&_p]:font-sans [&_strong]:font-semibold`}
      />
    </div>
  );
}
