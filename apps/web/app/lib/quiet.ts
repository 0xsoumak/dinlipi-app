// While typing, the top bar and the footer fade away (they come back on any
// mouse move, tap outside the page, or 2.6 seconds after the last key).
let timer: ReturnType<typeof setTimeout> | undefined;

export function wake() {
  clearTimeout(timer);
  document.body.classList.remove("quiet");
}

export function typing() {
  document.body.classList.add("quiet");
  clearTimeout(timer);
  timer = setTimeout(wake, 2600);
}

if (typeof window !== "undefined") {
  document.addEventListener("mousemove", wake);
  document.addEventListener(
    "touchstart",
    (e) => {
      if (!(e.target as Element | null)?.closest?.(".page")) wake();
    },
    { passive: true },
  );
}
