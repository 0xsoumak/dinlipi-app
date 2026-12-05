import { useState, type Ref } from "react";

interface CodeInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Called once all digits are entered. */
  onComplete?: (value: string) => void;
  length?: number;
  /** Show dots instead of digits (PINs). */
  mask?: boolean;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  autoComplete?: string;
  /** Increment to replay the "wrong code" shake. */
  shakeKey?: number;
  ref?: Ref<HTMLInputElement>;
}

/**
 * A single real <input> laid over N visual slots, so paste, autofill
 * (one-time-code), password managers and screen readers all just work.
 */
export function CodeInput({
  id,
  label,
  value,
  onChange,
  onComplete,
  length = 6,
  mask = false,
  invalid,
  describedBy,
  disabled,
  autoComplete,
  shakeKey = 0,
  ref,
}: CodeInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative mt-2">
        {/* Only the visual slots re-key to replay the shake; the real input keeps focus. */}
        <div
          key={shakeKey}
          aria-hidden="true"
          className={`grid gap-2 ${invalid && shakeKey ? "shake" : ""}`}
          style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
        >
          {Array.from({ length }, (_, i) => {
            const ch = value[i];
            const active = focused && i === Math.min(value.length, length - 1);
            return (
              <div
                key={i}
                className={`grid h-14 place-items-center rounded-2xl border bg-surface font-page text-2xl transition-colors ${
                  active ? "border-accent" : invalid ? "border-muted" : "border-line"
                } ${disabled ? "opacity-50" : ""}`}
              >
                {ch ? (
                  mask ? (
                    <span className="size-3 rounded-full bg-ink" />
                  ) : (
                    ch
                  )
                ) : active ? (
                  <span className="h-7 w-px animate-pulse bg-accent" />
                ) : null}
              </div>
            );
          })}
        </div>
        <input
          ref={ref}
          id={id}
          type={mask ? "password" : "text"}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={autoComplete ?? (mask ? "off" : "one-time-code")}
          maxLength={length}
          value={value}
          disabled={disabled}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, length);
            onChange(v);
            if (v.length === length) onComplete?.(v);
          }}
          className="absolute inset-0 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-[0.01] outline-none"
        />
      </div>
    </div>
  );
}
