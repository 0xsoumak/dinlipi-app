import type { Feeling } from "@dinlipi/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { feelingWord } from "../lib/format";
import { setPageMood, whenSaved, type PendingPage } from "../lib/pages";
import { MoodPicker } from "./MoodPicker";
import { useToast } from "./Toast";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * After putting a page down: asks how it felt, never blocks. Fades on its own
 * after 9 seconds (1.4 once a feeling is chosen); stays while pointed at or
 * focused.
 */
export function FeelingCard({ page, onClose }: { page: PendingPage; onClose: () => void }) {
  const dream = page.kind === "dream";
  const [mood, setMood] = useState<Feeling | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const navigate = useNavigate();
  const toast = useToast();

  const close = useCallback(() => {
    clearTimeout(timer.current);
    if (reduced()) return onClose();
    setLeaving(true);
    timer.current = setTimeout(onClose, 400);
  }, [onClose]);

  const arm = useCallback(
    (ms: number) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(close, ms);
    },
    [close],
  );

  useEffect(() => {
    arm(9000);
    return () => clearTimeout(timer.current);
  }, [arm]);

  function choose(m: Feeling | null) {
    setMood(m);
    setPageMood(page.id, m).catch(() =>
      toast({ message: "Couldn’t save the feeling. You can set it on the entry later." }),
    );
    arm(m == null ? 9000 : 1400);
  }

  async function view() {
    close();
    if (await whenSaved(page.id)) navigate(`/entry/${page.id}`);
    else toast({ message: "It’s safe on this device and will show up once you’re online." });
  }

  return (
    <div
      role="dialog"
      aria-labelledby="ask-q"
      className={`ask ${leaving ? "out" : ""}`}
      onPointerEnter={() => clearTimeout(timer.current)}
      onPointerLeave={() => arm(4000)}
      onFocus={() => clearTimeout(timer.current)}
    >
      <p id="ask-q">
        {mood != null
          ? `Noted: ${feelingWord(mood)}.`
          : dream
            ? "Put down. How did the dream feel?"
            : "Put down. How did that feel?"}
      </p>
      <div className="flex justify-center">
        <MoodPicker value={mood} onChange={choose} label="How did that feel?" />
      </div>
      <div className="askfoot">
        <button type="button" onClick={() => void view()}>
          View entry
        </button>
        <button type="button" onClick={close}>
          Skip
        </button>
      </div>
    </div>
  );
}
