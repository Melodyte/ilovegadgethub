"use client";

import { useEffect, useRef, useCallback } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeightClassName?: string;
};

function hasHtmlMarkup(value: string) {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toEditorHtml(value: string) {
  if (!value.trim()) return "";
  if (hasHtmlMarkup(value)) return value;
  return value
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("");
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

const ALLOWED_TAGS = new Set([
  "P", "DIV", "BR", "STRONG", "B", "EM", "I", "U",
  "H1", "H2", "H3", "H4", "H5", "H6",
  "UL", "OL", "LI", "BLOCKQUOTE", "A",
]);

function sanitizeHtml(rawHtml: string) {
  if (typeof window === "undefined") return rawHtml;
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");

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

function plainTextToHtml(text: string) {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write content...",
  minHeightClassName = "min-h-[280px]",
}: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  // Guard: when WE set innerHTML programmatically, skip the next onInput.
  const internalUpdateRef = useRef(false);
  // Track the last value we pushed to parent so we don't loop.
  const lastPushedRef = useRef(value);

  // Sync external value → editor DOM (only when parent changes value externally,
  // e.g. on initial load or when switching articles in the queue).
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    // If the value matches what we last pushed, skip — it's our own echo.
    if (value === lastPushedRef.current) return;
    const html = toEditorHtml(value);
    internalUpdateRef.current = true;
    editor.innerHTML = html;
    lastPushedRef.current = value;
  }, [value]);

  // Push editor DOM → parent state.
  const pushToParent = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = editor.innerHTML || "";
    // Don't push if nothing changed.
    if (html === lastPushedRef.current) return;
    lastPushedRef.current = html;
    onChange(html);
  }, [onChange]);

  function handleInput() {
    // If we just set innerHTML ourselves, ignore this event.
    if (internalUpdateRef.current) {
      internalUpdateRef.current = false;
      return;
    }
    pushToParent();
  }

  function runCommand(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    pushToParent();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();

    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    if (!html && !text) return;

    const editor = editorRef.current;
    if (!editor) return;

    // Build sanitized content to insert.
    const cleaned = html ? sanitizeHtml(html) : plainTextToHtml(text);
    if (!cleaned) return;

    // Insert via Selection/Range — works in Safari, Chrome, Firefox.
    const sel = window.getSelection();
    if (!sel) return;

    // If no selection exists inside the editor, place cursor at end.
    if (sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) {
      editor.focus();
      const r = document.createRange();
      r.selectNodeContents(editor);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }

    const range = sel.getRangeAt(0);
    range.deleteContents();

    // Parse the HTML into a fragment and insert.
    const frag = range.createContextualFragment(cleaned);
    const lastInserted = frag.lastChild;
    range.insertNode(frag);

    // Move cursor after the inserted content.
    if (lastInserted) {
      const after = document.createRange();
      after.setStartAfter(lastInserted);
      after.collapse(true);
      sel.removeAllRanges();
      sel.addRange(after);
    }

    pushToParent();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        {toolbar.map((item) => (
          <button
            key={`${item.command}-${item.label}`}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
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
        onInput={handleInput}
        onBlur={pushToParent}
        onPaste={handlePaste}
        data-placeholder={placeholder}
        className={`prose prose-slate max-w-none overflow-y-auto px-4 py-3 font-sans text-sm text-slate-800 outline-none ${minHeightClassName} max-h-[420px] [&:empty:before]:pointer-events-none [&:empty:before]:text-slate-400 [&:empty:before]:content-[attr(data-placeholder)] [&_*]:font-sans [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_h2]:mt-2 [&_h2]:font-sans [&_h2]:text-lg [&_h3]:font-sans [&_li]:my-1 [&_p]:font-sans [&_strong]:font-semibold`}
      />
    </div>
  );
}
