import { useBackupCodesLeft, useDevices, useMe, useRevokeDevice } from "@dinlipi/api-client/react";
import { exportZip, toLocalDate, type Device } from "@dinlipi/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { CodeInput } from "../components/CodeInput";
import { ErrorText } from "../components/Form";
import { LoadError } from "../components/LoadError";
import { RelinkPanel } from "../components/RelinkPanel";
import { useToast } from "../components/Toast";
import {
  api,
  deviceTimeZone,
  endSession,
  errorMessage,
  handleError,
  isSessionEnded,
} from "../lib/api";
import { flush, forgetPagesUser } from "../lib/pages";
import { forgetEmail } from "../lib/session";

export function meta() {
  return [{ title: "Security · Dinlipi" }];
}

type Open = null | "pin" | "codes" | "relink";

export default function Security() {
  const me = useMe();
  const codesLeft = useBackupCodesLeft();
  const [open, setOpen] = useState<Open>(null);
  const toast = useToast();
  const toggle = (o: Exclude<Open, null>) => setOpen((cur) => (cur === o ? null : o));

  return (
    <section className="view">
      <Link to="/" className="back">
        ← Write
      </Link>
      <h1 className="mt-2 mb-1">Security</h1>
      <p className="text-muted">{me.data?.email ?? " "}</p>

      <Devices />

      <h2 className="day mt-10">Signing in</h2>
      <Row
        title="PIN"
        hint="Six digits, asked on every sign-in."
        action={
          <button
            type="button"
            className="btn"
            aria-expanded={open === "pin"}
            onClick={() => toggle("pin")}
          >
            Change PIN
          </button>
        }
      >
        {open === "pin" && (
          <ChangePin
            onDone={() => {
              setOpen(null);
              toast({ message: "PIN changed." });
            }}
          />
        )}
      </Row>
      <Row
        title="Backup codes"
        hint={
          codesLeft.data
            ? `${codesLeft.data.remaining} of 8 left. Use one if you lose your authenticator.`
            : "Use one if you lose your authenticator."
        }
        action={
          <button
            type="button"
            className="btn"
            aria-expanded={open === "codes"}
            onClick={() => toggle("codes")}
          >
            New codes
          </button>
        }
      >
        {open === "codes" && <BackupCodes onDone={() => setOpen(null)} />}
      </Row>
      <Row
        title="Authenticator app"
        hint="Moving to a new phone or app. The old one stops working once this is done."
        action={
          <button
            type="button"
            className="btn"
            aria-expanded={open === "relink"}
            onClick={() => toggle("relink")}
          >
            Re-link
          </button>
        }
      >
        {open === "relink" && (
          <div className="panel-inline">
            <RelinkPanel
              onDone={() => {
                setOpen(null);
                toast({ message: "New authenticator linked." });
              }}
            />
          </div>
        )}
      </Row>

      <h2 className="day mt-10">Your writing</h2>
      <Export />

      <h2 className="day mt-10">This device</h2>
      <SignOut />
    </section>
  );
}

function Row({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint: ReactNode;
  action: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-ink">{title}</p>
          <p className="text-sm text-muted">{hint}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/* ---------- devices ---------- */

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
function ago(iso: string) {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (Math.abs(mins) < 60) return Math.abs(mins) < 2 ? "active now" : rtf.format(mins, "minute");
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 24) return rtf.format(hrs, "hour");
  return rtf.format(Math.round(hrs / 24), "day");
}

function Devices() {
  const devices = useDevices();
  const revoke = useRevokeDevice();
  const navigate = useNavigate();
  const toast = useToast();
  const [asking, setAsking] = useState<string | null>(null);

  async function signOut(d: Device) {
    try {
      const { signedOut } = await revoke.mutateAsync(d.id);
      setAsking(null);
      if (signedOut) {
        // This device is no longer trusted: the next sign-in starts from the email.
        forgetEmail();
        endSession({ notify: false });
        navigate("/sign-in", { replace: true });
        return;
      }
      toast({ message: `${d.name} signed out.` });
    } catch (err) {
      setAsking(null);
      toast({ message: errorMessage(err, "Couldn’t sign that device out. Try again.") });
    }
  }

  return (
    <>
      <h2 className="day mt-8">Trusted devices</h2>
      {devices.isError ? (
        <LoadError onRetry={() => void devices.refetch()} />
      ) : (
        <ul aria-busy={devices.isPending || undefined}>
          {(devices.data ?? []).map((d) => (
            <li key={d.id} className="border-b border-line py-3 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-ink">
                    {d.name}
                    {d.current && <span className="text-muted"> · this device</span>}
                  </p>
                  <p className="text-sm text-muted">
                    {d.platform === "android" ? "Android app" : "Web"} · {ago(d.lastSeenAt)}
                  </p>
                </div>
                {asking === d.id ? (
                  <span className="flex gap-2">
                    <button
                      type="button"
                      className="btn main"
                      disabled={revoke.isPending}
                      onClick={() => void signOut(d)}
                    >
                      {revoke.isPending ? "Signing out…" : "Yes, sign out"}
                    </button>
                    <button type="button" className="btn" onClick={() => setAsking(null)}>
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Sign out ${d.name}`}
                    onClick={() => setAsking(d.id)}
                  >
                    Sign out
                  </button>
                )}
              </div>
              {asking === d.id && (
                <p className="mt-2 text-sm text-muted">
                  {d.current
                    ? "You’ll need your email, authenticator code and PIN to sign in here again."
                    : "It’s signed out right away. Signing in there again needs your authenticator code."}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ---------- PIN ---------- */

const easyPin = (v: string) =>
  /^(\d)\1{5}$/.test(v) || "0123456789".includes(v) || "9876543210".includes(v);

function ChangePin({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState<"current" | "new" | "confirm">("current");
  const [values, setValues] = useState({ current: "", next: "" });
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = { input: useId(), err: useId() };

  const fail = (message: string, back?: typeof stage) => {
    setError(message);
    setShake((s) => s + 1);
    setValue("");
    if (back) setStage(back);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  async function handle(v: string) {
    if (v.length < 6 || busy) return;
    setError(null);
    if (stage === "current") {
      setValues((s) => ({ ...s, current: v }));
      setValue("");
      setStage("new");
    } else if (stage === "new") {
      if (easyPin(v)) return fail("That’s easy to guess. Avoid repeated or sequential digits.");
      setValues((s) => ({ ...s, next: v }));
      setValue("");
      setStage("confirm");
    } else {
      if (v !== values.next) return fail("Those didn’t match. Enter your new PIN again.", "new");
      setBusy(true);
      try {
        await api.security.changePin(values.current, v);
        onDone();
      } catch (err) {
        // A 5th wrong PIN signs this device out.
        if (isSessionEnded(err)) return handleError(err);
        fail(errorMessage(err, "Couldn’t change your PIN."), "current");
      } finally {
        setBusy(false);
      }
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  const labels = {
    current: "Current PIN (step 1 of 3)",
    new: "New PIN (step 2 of 3)",
    confirm: "New PIN again (step 3 of 3)",
  };

  return (
    <form
      noValidate
      className="panel-inline"
      onSubmit={(e) => {
        e.preventDefault();
        void handle(value);
      }}
    >
      <CodeInput
        key={stage}
        ref={inputRef}
        id={ids.input}
        label={labels[stage]}
        mask
        autoComplete={stage === "current" ? "current-password" : "new-password"}
        value={value}
        onChange={(v) => {
          setValue(v);
          if (error) setError(null);
        }}
        onComplete={(v) => void handle(v)}
        invalid={!!error}
        shakeKey={shake}
        describedBy={error ? ids.err : undefined}
      />
      {error && <ErrorText id={ids.err}>{error}</ErrorText>}
      <button type="submit" disabled={busy || value.length < 6} className="btn main mt-4 w-full">
        {busy ? "Saving…" : stage === "confirm" ? "Change PIN" : "Next"}
      </button>
    </form>
  );
}

/* ---------- backup codes ---------- */

function BackupCodes({ onDone }: { onDone: () => void }) {
  const [pin, setPin] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const ids = { input: useId(), err: useId() };

  async function generate(v = pin) {
    if (v.length < 6 || busy) return;
    setBusy(true);
    try {
      setCodes((await api.security.regenerateBackupCodes(v)).codes);
      void qc.invalidateQueries({ queryKey: ["backup-codes-left"] });
    } catch (err) {
      if (isSessionEnded(err)) return handleError(err);
      setError(errorMessage(err, "Couldn’t make new codes. Try again."));
      setShake((s) => s + 1);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!codes) return;
    const text = `Dinlipi backup codes. Each works once.\nMade ${new Date().toLocaleString()}\n\n${codes.join("\n")}\n`;
    saveFile(new Blob([text], { type: "text/plain" }), "dinlipi-backup-codes.txt");
  }

  if (codes) {
    return (
      <div className="panel-inline">
        <p className="mb-3 text-muted">
          Each code works once. Keep them somewhere safe; they won’t be shown again.
        </p>
        <ol
          aria-label="Backup codes"
          className="grid grid-cols-2 gap-2 rounded-2xl bg-bg p-3 font-mono tracking-wider"
        >
          {codes.map((c) => (
            <li key={c} className="py-1 text-center">
              {c}
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn"
            onClick={() =>
              void navigator.clipboard?.writeText(codes.join("\n")).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              })
            }
          >
            {copied ? "Copied" : "Copy all"}
          </button>
          <button type="button" className="btn" onClick={download}>
            Download .txt
          </button>
          <button type="button" className="btn main ml-auto" onClick={onDone}>
            I’ve saved them
          </button>
        </div>
        <span className="sr-only" aria-live="polite">
          {copied ? "Codes copied" : ""}
        </span>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="panel-inline"
      onSubmit={(e) => {
        e.preventDefault();
        void generate();
      }}
    >
      <p className="mb-3 text-muted">Your old codes stop working. Enter your PIN to continue.</p>
      <CodeInput
        id={ids.input}
        label="Your PIN"
        mask
        autoComplete="current-password"
        value={pin}
        onChange={(v) => {
          setPin(v);
          if (error) setError(null);
        }}
        onComplete={(v) => void generate(v)}
        invalid={!!error}
        shakeKey={shake}
        describedBy={error ? ids.err : undefined}
      />
      {error && <ErrorText id={ids.err}>{error}</ErrorText>}
      <button type="submit" disabled={busy || pin.length < 6} className="btn main mt-4 w-full">
        {busy ? "Making codes…" : "Make new codes"}
      </button>
    </form>
  );
}

/* ---------- export, sign out ---------- */

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Every entry as Markdown, one file per day, zipped here on the device. */
function Export() {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function download() {
    setBusy(true);
    try {
      await flush(); // pages still waiting go in too, if they can
      const { timezone, entries } = await api.exportData();
      if (!entries.length) {
        toast({ message: "Nothing written yet, so there’s nothing to download." });
        return;
      }
      const bytes = exportZip(entries, timezone);
      const today = toLocalDate(new Date(), deviceTimeZone());
      saveFile(new Blob([bytes as BlobPart], { type: "application/zip" }), `dinlipi-${today}.zip`);
    } catch (err) {
      toast({ message: errorMessage(err, "Couldn’t make the download. Try again.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Row
      title="Download everything"
      hint="Every entry as Markdown, one file per day, in a zip. Opens in any notes app."
      action={
        <button type="button" className="btn" disabled={busy} onClick={() => void download()}>
          {busy ? "Preparing…" : "Download"}
        </button>
      }
    />
  );
}

function SignOut() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await flush();
      await api.auth.logout();
    } catch {
      // Signed out here either way; the session also expires on its own.
    }
    endSession({ notify: false });
    forgetPagesUser();
    navigate("/sign-in", { replace: true });
  }

  return (
    <Row
      title="Sign out"
      hint="This device stays trusted, so signing back in needs only your PIN."
      action={
        <button type="button" className="btn" disabled={busy} onClick={() => void signOut()}>
          {busy ? "Signing out…" : "Sign out"}
        </button>
      }
    />
  );
}
