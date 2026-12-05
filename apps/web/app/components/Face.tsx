import type { Feeling } from "@dinlipi/shared";

// The five hand-drawn faces (same paths as packages/config/icons/face-*.svg).
const MOUTH = [
  "M8 16.9Q12 13.9 16 16.9",
  "M8.6 16.3Q12 15 15.4 16.3",
  "M8.6 15.5H15.4",
  "M8 14.4Q12 17.6 16 14.4",
  "M7.4 13.4Q12 19.2 16.6 13.4",
];

/** A feeling face. Decorative: say the feeling in text or a label next to it. */
export function Face({ mood, className = "" }: { mood: Feeling; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`face block flex-none text-face ${className}`}
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="11.5" fill={`var(--d-m${mood})`} stroke="none" />
      {mood === 0 && <path d="M6.3 8.1L9.8 7M17.7 8.1L14.2 7" fill="none" />}
      {mood === 4 ? (
        <path d="M6.9 10.7Q8.5 8.7 10.1 10.7M13.9 10.7Q15.5 8.7 17.1 10.7" fill="none" />
      ) : (
        <>
          <circle cx="8.5" cy="10.2" r="1.25" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="10.2" r="1.25" fill="currentColor" stroke="none" />
        </>
      )}
      <path d={MOUTH[mood]} fill="none" />
    </svg>
  );
}
