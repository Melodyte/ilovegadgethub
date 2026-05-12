"use client";

import { useEffect, useRef } from "react";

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
  if (!value.trim()) return "<p></p>";
  if (hasHtmlMarkup(value)) return value;

  return value
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br />")}</p>`)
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
  "P",
  "DIV",
  "BR",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
  "A",
]);

function sanitizeHtmlForEditor(rawHtml: string) {
  if (typeof window === "undefined") return rawHtml;
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");

  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as HTMLElement;
      if (!ALLOWED_TAGS.has(element.tagName)) {
        const parent = element.parentNode;
        if (parent) {
          while (element.firstChild) parent.insertBefore(element.firstChild, element);
          parent.removeChild(element);
          return;
        }
      } else {
        [...element.attributes].forEach((attribute) => {
          const isAnchorHref = element.tagName === "A" && attribute.name === "href";
          if (!isAnchorHref) element.removeAttribute(attribute.name);
        });
      }
    }

    [...node.childNodes].forEach(walk);
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

function textToEditorHtml(value: string) {
  return value
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write content...",
  minHeightClassName = "min-h-[280px]",
}: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const isUpdatingRef = useRef(false);

  useEffect(() => {
    if (!editorRef.current) return;
    const normalized = toEditorHtml(value);
    if (editorRef.current.innerHTML !== normalized) {
      isUpdatingRef.current = true;
      editorRef.current.innerHTML = normalized;
    }
  }, [value]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount-only initialization
  useEffect(() => {
    if (!editorRef.current) return;
    const normalized = toEditorHtml(value);
    if (editorRef.current.innerHTML !== normalized) {
      editorRef.current.innerHTML = normalized;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncValue() {
    if (!editorRef.current) return;
    const next = sanitizeHtmlForEditor(editorRef.current.innerHTML || "");
    if (editorRef.current.innerHTML !== next) {
      isUpdatingRef.current = true;
      editorRef.current.innerHTML = next;
    }
    onChange(next);
  }

  function runCommand(command: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    syncValue();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const htmlValue = event.clipboardData.getData("text/html");
    const textValue = event.clipboardData.getData("text/plain");
    if (!htmlValue && !textValue) return;

    const editor = editorRef.current;
    if (!editor) return;

    const sanitized = htmlValue
      ? sanitizeHtmlForEditor(htmlValue)
      : textToEditorHtml(textValue);
    if (!sanitized) return;

    // Use Selection/Range API instead of deprecated execCommand("insertHTML")
    // which fails silently in Safari and some Firefox builds.
    const selection = window.getSelection();
    if (!selection) return;

    // Ensure we have a range inside the editor
    if (selection.rangeCount === 0) {
      editor.focus();
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    const range = selection.getRangeAt(0);
    range.deleteContents();

    const fragment = document.createRange().createContextualFragment(sanitized);
    range.insertNode(fragment);

    // Move cursor to end of inserted content
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);

    syncValue();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white" data-lenis-prevent>
      <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        {toolbar.map((item) => (
          <button
            key={`${item.command}-${item.label}`}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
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
        onPaste={handlePaste}
        onInput={syncValue}
        onBlur={syncValue}
        data-placeholder={placeholder}
        className={`prose prose-slate max-w-none overflow-y-auto px-4 py-3 font-sans text-sm text-slate-800 outline-none ${minHeightClassName} max-h-[420px] [&:empty:before]:pointer-events-none [&:empty:before]:text-slate-400 [&:empty:before]:content-[attr(data-placeholder)] [&_*]:font-sans [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_h2]:mt-2 [&_h2]:font-sans [&_h2]:text-lg [&_h3]:font-sans [&_li]:my-1 [&_p]:font-sans [&_strong]:font-semibold`}
      />
    </div>
  );
}
