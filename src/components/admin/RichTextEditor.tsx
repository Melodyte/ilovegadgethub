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

const ALLOWED_TAGS = new Set([
  "P", "BR", "STRONG", "B", "EM", "I", "U",
  "H1", "H2", "H3", "H4", "H5", "H6",
  "UL", "OL", "LI", "BLOCKQUOTE", "A",
]);

/**
 * Strip disallowed tags, convert block-level unknowns to <p>, remove all
 * attributes except href on anchors. Preserves paragraph structure.
 */
function sanitize(html: string): string {
  if (typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");

  // Block-level tags that should become <p> when stripped (not just unwrapped).
  const BLOCK_CONVERTS = new Set([
    "DIV", "SECTION", "ARTICLE", "HEADER", "FOOTER", "MAIN",
    "ASIDE", "FIGURE", "FIGCAPTION", "NAV", "DETAILS", "SUMMARY",
  ]);

  // Inline tags to just unwrap (keep children, remove the wrapper).
  // Any tag not in ALLOWED_TAGS and not in BLOCK_CONVERTS gets unwrapped.

  // Iterative: keep looping until no more disallowed elements exist.
  let dirty = true;
  while (dirty) {
    dirty = false;
    const all = doc.body.querySelectorAll("*");
    for (const el of all) {
      if (ALLOWED_TAGS.has(el.tagName)) continue;

      const parent = el.parentNode;
      if (!parent) continue;

      if (BLOCK_CONVERTS.has(el.tagName)) {
        // If children already contain block-level elements (p, h2, ul, etc.),
        // just unwrap — don't nest blocks inside a new <p>.
        const hasBlockChild = [...el.children].some(
          (child) => ALLOWED_TAGS.has(child.tagName) && /^(P|H[1-6]|UL|OL|LI|BLOCKQUOTE)$/.test(child.tagName)
        );
        if (hasBlockChild) {
          // Unwrap: move children up.
          while (el.firstChild) parent.insertBefore(el.firstChild, el);
          parent.removeChild(el);
        } else {
          // No block children — wrap text content in a <p>.
          const p = doc.createElement("p");
          while (el.firstChild) p.appendChild(el.firstChild);
          // Only insert if there's actual content.
          if (p.textContent?.trim()) {
            parent.replaceChild(p, el);
          } else {
            parent.removeChild(el);
          }
        }
      } else {
        // Inline unknown (SPAN, FONT, etc.): unwrap (keep children in place).
        while (el.firstChild) parent.insertBefore(el.firstChild, el);
        parent.removeChild(el);
      }
      dirty = true;
      break; // Restart since DOM changed.
    }
  }

  // Strip attributes.
  for (const el of doc.body.querySelectorAll("*")) {
    [...el.attributes].forEach((attr) => {
      const keep = el.tagName === "A" && attr.name === "href";
      if (!keep) el.removeAttribute(attr.name);
    });
  }

  // Clean up empty paragraphs and normalize spacing.
  for (const p of doc.body.querySelectorAll("p")) {
    if (!p.textContent?.trim() && !p.querySelector("br, img")) {
      p.remove();
    }
  }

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

  // Populate editor on mount.
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = valueToHtml(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync when parent changes value externally (article switch).
  useEffect(() => {
    if (isSelfUpdate.current) {
      isSelfUpdate.current = false;
      return;
    }
    if (!editorRef.current) return;
    const html = valueToHtml(value);
    if (editorRef.current.innerHTML !== html) {
      editorRef.current.innerHTML = html;
    }
  }, [value]);

  function emitChange() {
    if (!editorRef.current) return;
    isSelfUpdate.current = true;
    onChange(editorRef.current.innerHTML || "");
  }

  function runCommand(cmd: string, val?: string) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    emitChange();
  }

  /**
   * Paste strategy: let the browser do the paste natively (don't preventDefault),
   * then after a microtask, sanitize the result and emit.
   *
   * This is the most reliable cross-browser approach because:
   * - Safari's clipboard API has quirks with getData in certain contexts
   * - createContextualFragment can fail silently with large/complex HTML
   * - The browser's native paste handles all edge cases (images, tables, etc.)
   *
   * We just clean up after it.
   */
  function handlePaste() {
    // Don't preventDefault — let the browser paste natively.
    // After the browser finishes inserting, sanitize and sync.
    setTimeout(() => {
      if (!editorRef.current) return;
      const raw = editorRef.current.innerHTML || "";
      const clean = sanitize(raw);
      if (raw !== clean) {
        editorRef.current.innerHTML = clean;
      }
      emitChange();
    }, 0);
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
        className={`prose prose-slate max-w-none overflow-y-auto px-4 py-3 font-sans text-sm text-slate-800 outline-none ${minHeightClassName} max-h-[420px] [&:empty:before]:pointer-events-none [&:empty:before]:text-slate-400 [&:empty:before]:content-[attr(data-placeholder)] [&_*]:font-sans [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:font-sans [&_h2]:text-lg [&_h3]:font-sans [&_li]:my-1 [&_p]:my-3 [&_p]:font-sans [&_strong]:font-semibold`}
      />
    </div>
  );
}
