// Small pieces shared by sign-in and Security.
import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function ErrorText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-3 flex items-start gap-2 text-ink">
      <Icon name="alert" className="mt-0.5 size-[18px] text-accent" />
      <span>{children}</span>
    </p>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mb-6 rounded-2xl bg-surface px-4 py-3 text-ink">
      {children}
    </p>
  );
}

export function SubmitButton({
  children,
  busy,
  disabled,
  busyLabel = "Checking…",
}: {
  children: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  busyLabel?: string;
}) {
  return (
    <button type="submit" disabled={busy || disabled} className="btn main mt-6 w-full">
      {busy ? busyLabel : children}
    </button>
  );
}

export function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="linkbtn">
      {children}
    </button>
  );
}
