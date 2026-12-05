/** A quiet "couldn't load" line with a retry. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <p className="soft py-8 text-center">
      Couldn’t load this just now.{" "}
      <button type="button" className="linkbtn" onClick={onRetry}>
        Try again
      </button>
    </p>
  );
}
