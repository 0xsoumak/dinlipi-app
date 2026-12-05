// Placeholder for the write screen (Phase 5): the blank page, cursor ready.
// Nothing is saved yet.
export default function Write() {
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <main className="mx-auto flex min-h-dvh max-w-[680px] flex-col px-6 pt-16 pb-10">
      <p className="font-page text-muted">{today}</p>
      <label htmlFor="page" className="sr-only">
        Write
      </label>
      <textarea
        id="page"
        autoFocus
        placeholder="What’s on your mind?"
        className="mt-6 flex-1 resize-none bg-transparent font-page text-page leading-[1.7] outline-none placeholder:text-muted"
      />
    </main>
  );
}
