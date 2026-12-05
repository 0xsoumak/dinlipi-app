import { useEffect, useId, useState } from "react";
import { api, errorMessage } from "../lib/api";
import { CodeInput } from "./CodeInput";
import { ErrorText } from "./Form";

/** Link a new authenticator: show a setup key, confirm one code. After a backup-code sign-in, and in Security. */
export function RelinkPanel({ onDone }: { onDone: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; pending: string } | null>(null);
  const [setupError, setSetupError] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const ids = { input: useId(), err: useId() };

  useEffect(() => {
    api.security.relinkStart().then(setSetup, () => setSetupError(true));
  }, []);

  async function confirm(v = code) {
    if (v.length < 6 || busy || !setup) return;
    setBusy(true);
    try {
      await api.security.relinkConfirm(setup.pending, v);
      onDone();
    } catch (err) {
      setError(errorMessage(err, "Couldn’t check the code. Try again."));
      setShake((s) => s + 1);
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  const grouped = setup?.secret.match(/.{1,4}/g)?.join(" ") ?? "";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void confirm();
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>
          In your authenticator app (Ente Auth works well), add an account with{" "}
          <strong className="font-medium">Enter a setup key</strong>.
        </li>
        <li>Name it “Dinlipi” and paste this key:</li>
      </ol>
      <div className="flex items-center gap-2 rounded-2xl bg-bg p-2 pl-4">
        <code
          className="min-w-0 flex-1 font-mono text-[15px] tracking-wider break-all"
          aria-label="Setup key"
        >
          {setup
            ? grouped
            : setupError
              ? "Couldn’t make a key. Reload to try again."
              : "Making a key…"}
        </code>
        <button
          type="button"
          disabled={!setup}
          className="btn"
          onClick={() => {
            if (!setup) return;
            void navigator.clipboard?.writeText(setup.secret).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? "Setup key copied" : ""}
      </span>
      <CodeInput
        id={ids.input}
        label="3. Enter the code it shows"
        value={code}
        onChange={(v) => {
          setCode(v);
          if (error) setError(null);
        }}
        onComplete={(v) => void confirm(v)}
        invalid={!!error}
        shakeKey={shake}
        describedBy={error ? ids.err : undefined}
      />
      {error && <ErrorText id={ids.err}>{error}</ErrorText>}
      <button type="submit" disabled={busy || code.length < 6} className="btn main w-full">
        {busy ? "Checking…" : "Link authenticator"}
      </button>
    </form>
  );
}
