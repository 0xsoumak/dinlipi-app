import { FEELINGS, FEELING_VALUES, type Feeling } from "@dinlipi/shared";
import { useState } from "react";
import { Face } from "./Face";

/** The five faces. Tapping the chosen one again clears it. */
export function MoodPicker({
  value,
  onChange,
  label,
}: {
  value: Feeling | null;
  onChange: (mood: Feeling | null) => void;
  label: string;
}) {
  const [popped, setPopped] = useState<Feeling | null>(null);
  return (
    <div role="group" aria-label={label} className={`moods flex ${value != null ? "chosen" : ""}`}>
      {FEELING_VALUES.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => {
            const next = value === m ? null : m;
            setPopped(next);
            onChange(next);
          }}
          className={`mood ${popped === m && value === m ? "pop" : ""}`}
        >
          <Face mood={m} className="size-7" />
          <span>{FEELINGS[m]}</span>
        </button>
      ))}
    </div>
  );
}
