import { continueList } from "@dinlipi/shared";
import type { KeyboardEvent, Ref, TextareaHTMLAttributes } from "react";

/**
 * The writing surface: a plain textarea in the page font that grows with its
 * text. Lists keep going on Enter; Enter on an empty item ends the list.
 */
export function PageText({
  value,
  onValue,
  onKeyDown,
  ref,
  className = "",
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string;
  onValue: (value: string) => void;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  function keyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.nativeEvent.isComposing) return;
    const ta = e.currentTarget;
    const pos = ta.selectionStart;
    if (pos !== ta.selectionEnd) return;
    const start = ta.value.lastIndexOf("\n", pos - 1) + 1;
    const next = continueList(ta.value.slice(start, pos));
    if (!next) return;
    e.preventDefault();
    if ("end" in next) ta.setRangeText("", start, pos, "end");
    else ta.setRangeText(`\n${next.next}`, pos, pos, "end");
    onValue(ta.value);
  }

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onValue(e.target.value)}
      onKeyDown={keyDown}
      spellCheck
      className={`page ${className}`}
      {...rest}
    />
  );
}
