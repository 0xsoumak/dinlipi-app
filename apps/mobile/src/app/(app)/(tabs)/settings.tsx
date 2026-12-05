// Settings: the look (synced to the account), security (devices, PIN, backup
// codes, authenticator, app lock), the Markdown download, account.
import { ApiClientError } from "@dinlipi/api-client";
import {
  queryKeys,
  useBackupCodesLeft,
  useDevices,
  useMe,
  useRevokeDevice,
  useUpdateSettings,
} from "@dinlipi/api-client/react";
import {
  AUTO_LOCK_OPTIONS,
  COLOR_MODES,
  exportZip,
  PAGE_FONTS as FONT_IDS,
  PALETTES as PALETTE_IDS,
  TEXT_SIZES as SIZE_IDS,
  type ColorMode,
  type Device,
  type Palette,
} from "@dinlipi/shared";
import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ErrorText, isWeakPin, pinErrorText } from "../../../features/auth-ui";
import { RelinkPanel } from "../../../features/RelinkPanel";
import { api, errorMessage, isSessionEnded, today } from "../../../lib/api";
import { usePrefs } from "../../../lib/prefs";
import { endSession } from "../../../lib/session";
import { pages } from "../../../lib/pages";
import { PAGE_FONTS, PALETTES, TEXT_SIZES } from "../../../lib/theme";
import { Button } from "../../../ui/Button";
import { Card, Skeleton } from "../../../ui/Card";
import { Chip } from "../../../ui/Chip";
import { CodeInput } from "../../../ui/CodeInput";
import { Screen } from "../../../ui/Screen";
import { Sheet } from "../../../ui/Sheet";
import { T } from "../../../ui/Text";
import { useToast } from "../../../ui/Toast";

const LOCK_LABELS: Record<number, string> = {
  0: "Immediately",
  30: "30 seconds",
  60: "1 minute",
  300: "5 minutes",
};

/** Direct `api` calls skip the query cache, so they report an ended session themselves. */
function failed(err: unknown, toast: ReturnType<typeof useToast>, fallback: string) {
  if (isSessionEnded(err)) {
    void endSession({ notice: "You were signed out. Sign in again to continue." });
    return;
  }
  toast({ message: errorMessage(err, fallback) });
}

export default function Settings() {
  return (
    <Screen title="Settings">
      <Look />
      <Security />
      <Data />
      <Account />
    </Screen>
  );
}

/* ---------- layout bits ---------- */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ gap: 18 }}>
      <T page size={22} accessibilityRole="header">
        {title}
      </T>
      {children}
    </Card>
  );
}

function Row({
  title,
  hint,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        {typeof title === "string" ? (
          <T size={17} weight="semibold">
            {title}
          </T>
        ) : (
          title
        )}
        {typeof hint === "string" ? (
          <T size={14} tone="muted">
            {hint}
          </T>
        ) : (
          hint
        )}
      </View>
      {children}
    </View>
  );
}

const Wrap = ({ children, label }: { children: ReactNode; label: string }) => (
  <View
    accessibilityRole="radiogroup"
    accessibilityLabel={label}
    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
  >
    {children}
  </View>
);

/* ---------- Look ---------- */

const PALETTE_NAMES: Record<Palette, string> = {
  paper: "Paper",
  stone: "Stone",
  dusk: "Dusk",
  cocoa: "Cocoa",
};
const MODE_NAMES: Record<ColorMode, string> = { auto: "Auto", light: "Light", dark: "Dark" };

function Look() {
  const { look, setLook, dark, colors: c } = usePrefs();
  return (
    <Section title="Look">
      <Row title="Palette" hint="Same on every device you use.">
        <Wrap label="Palette">
          {PALETTE_IDS.map((p) => {
            const g = PALETTES[p];
            const pick = (pair: readonly [string, string]) => pair[dark ? 1 : 0];
            const on = look.palette === p;
            return (
              <Pressable
                key={p}
                accessibilityRole="radio"
                accessibilityLabel={PALETTE_NAMES[p]}
                accessibilityState={{ checked: on }}
                onPress={() => setLook({ palette: p })}
                style={{
                  alignItems: "center",
                  gap: 6,
                  padding: 8,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderColor: on ? c.accent : c.line,
                  backgroundColor: on ? c.accentSoft : "transparent",
                }}
              >
                <View
                  importantForAccessibility="no-hide-descendants"
                  style={{
                    flexDirection: "row",
                    width: 60,
                    height: 30,
                    borderRadius: 10,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: c.line,
                  }}
                >
                  <View style={{ flex: 1, backgroundColor: pick(g.bg) }} />
                  <View style={{ flex: 1, backgroundColor: pick(g.ink) }} />
                  <View style={{ flex: 1, backgroundColor: pick(g.accent) }} />
                </View>
                <T size={13}>{PALETTE_NAMES[p]}</T>
              </Pressable>
            );
          })}
        </Wrap>
      </Row>
      <Row title="Light or dark" hint="Auto follows the phone.">
        <Wrap label="Light or dark">
          {COLOR_MODES.map((m) => (
            <Chip
              key={m}
              label={MODE_NAMES[m]}
              selected={look.mode === m}
              onPress={() => setLook({ mode: m })}
            />
          ))}
        </Wrap>
      </Row>
      <Row title="Writing font">
        <View accessibilityRole="radiogroup" accessibilityLabel="Writing font" style={{ gap: 6 }}>
          {FONT_IDS.map((f) => {
            const info = PAGE_FONTS[f];
            const on = look.font === f;
            return (
              <Pressable
                key={f}
                accessibilityRole="radio"
                accessibilityLabel={`${info.name}, ${info.note}`}
                accessibilityState={{ checked: on }}
                onPress={() => setLook({ font: f })}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  minHeight: 52,
                  paddingHorizontal: 14,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: on ? c.accent : c.line,
                  backgroundColor: on ? c.accentSoft : "transparent",
                }}
              >
                <T style={{ fontFamily: info.family, fontSize: 19, flex: 1 }}>{info.name}</T>
                <T size={13} tone="muted">
                  {info.note}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Row>
      <Row title="Text size">
        <Wrap label="Text size">
          {SIZE_IDS.map((s) => (
            <Chip
              key={s}
              label={TEXT_SIZES[s].name}
              selected={look.textSize === s}
              onPress={() => setLook({ textSize: s })}
            />
          ))}
        </Wrap>
      </Row>
    </Section>
  );
}

/* ---------- Security ---------- */

function Security() {
  const me = useMe();
  const update = useUpdateSettings();
  const codesLeft = useBackupCodesLeft();
  const toast = useToast();
  const [open, setOpen] = useState<null | "pin" | "codes" | "relink">(null);
  const lock = me.data?.settings.autoLockSeconds ?? 60;

  return (
    <Section title="Security">
      <Devices />
      <Row title="App lock" hint="Fingerprint again after Dinlipi is in the background this long.">
        <Wrap label="App lock">
          {AUTO_LOCK_OPTIONS.map((s) => (
            <Chip
              key={s}
              label={LOCK_LABELS[s] ?? `${s} s`}
              selected={lock === s}
              onPress={() =>
                update.mutate(
                  { autoLockSeconds: s },
                  { onError: (e) => failed(e, toast, "Couldn’t save. Try again.") },
                )
              }
            />
          ))}
        </Wrap>
      </Row>
      <Row title="PIN" hint="Six digits, asked on every sign-in and when fingerprint isn’t used.">
        <Button
          variant="secondary"
          title="Change PIN"
          onPress={() => setOpen("pin")}
          style={{ alignSelf: "flex-start" }}
        />
      </Row>
      <Row
        title="Backup codes"
        hint={
          codesLeft.data ? (
            <T size={14} tone={codesLeft.data.remaining <= 2 ? "near" : "muted"}>
              {codesLeft.data.remaining} of 8 left · use one if you lose your authenticator
            </T>
          ) : (
            "Use one if you lose your authenticator"
          )
        }
      >
        <Button
          variant="secondary"
          title="New codes"
          onPress={() => setOpen("codes")}
          style={{ alignSelf: "flex-start" }}
        />
      </Row>
      <Row title="Authenticator app" hint="Switch phones or apps.">
        <Button
          variant="secondary"
          title="Re-link"
          onPress={() => setOpen("relink")}
          style={{ alignSelf: "flex-start" }}
        />
      </Row>

      <ChangePinSheet open={open === "pin"} onClose={() => setOpen(null)} />
      <BackupCodesSheet open={open === "codes"} onClose={() => setOpen(null)} />
      <Sheet
        open={open === "relink"}
        onClose={() => setOpen(null)}
        title="Re-link authenticator"
        description="Your old authenticator stops working once this is done."
      >
        {open === "relink" && (
          <RelinkPanel
            onDone={() => {
              setOpen(null);
              toast({ message: "New authenticator linked" });
            }}
          />
        )}
      </Sheet>
    </Section>
  );
}

function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (mins < 2) return "active now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

function Devices() {
  const { colors: c } = usePrefs();
  const devices = useDevices();
  const revokeDevice = useRevokeDevice();
  const toast = useToast();
  const [revoking, setRevoking] = useState<Device | null>(null);

  async function revoke() {
    if (!revoking) return;
    try {
      const { signedOut } = await revokeDevice.mutateAsync(revoking.id);
      setRevoking(null);
      if (signedOut) {
        // This phone is no longer trusted: the next sign-in starts from the email.
        await endSession({ forget: true });
        return;
      }
      toast({ message: `${revoking.name} signed out` });
    } catch (err) {
      setRevoking(null);
      toast({ message: errorMessage(err, "Couldn’t sign that device out. Try again.") });
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <T label accessibilityRole="header">
        Trusted devices
      </T>
      {devices.isPending ? (
        <Skeleton height={140} radius={16} />
      ) : devices.isError ? (
        <T tone="muted">Couldn’t load devices. Pull down to retry.</T>
      ) : (
        devices.data.map((d, i) => (
          <View
            key={d.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingVertical: 10,
              borderBottomWidth: i === devices.data.length - 1 ? 0 : 2,
              borderColor: c.line,
            }}
          >
            <View
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 44,
                height: 44,
                borderRadius: 16,
                backgroundColor: c.raised,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <T size={22}>{d.platform === "android" ? "📱" : "💻"}</T>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="semibold" numberOfLines={1}>
                {d.name}
                {d.current ? (
                  <T mono size={11} weight="bold" tone="accent">
                    {"  "}THIS DEVICE
                  </T>
                ) : null}
              </T>
              <T size={14} tone="muted">
                {d.platform === "android" ? "Android app" : "Web"} · {ago(d.lastSeenAt)}
              </T>
            </View>
            <Button
              variant="ghost"
              title="Sign out"
              accessibilityLabel={`Sign out ${d.name}`}
              onPress={() => setRevoking(d)}
              style={{ paddingHorizontal: 8 }}
            />
          </View>
        ))
      )}
      <Sheet
        open={!!revoking}
        onClose={() => setRevoking(null)}
        title={revoking?.current ? "Sign out this phone?" : `Sign out ${revoking?.name ?? ""}?`}
        description={
          revoking?.current
            ? "You’ll need your email, authenticator code and PIN to sign in here again."
            : "It’s signed out right away. Signing in there again will need your authenticator code."
        }
      >
        <Button
          size="lg"
          variant="danger"
          title="Sign out"
          busy={revokeDevice.isPending}
          onPress={() => void revoke()}
        />
        <Button variant="secondary" title="Cancel" onPress={() => setRevoking(null)} />
      </Sheet>
    </View>
  );
}

function ChangePinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [stage, setStage] = useState<"current" | "new" | "confirm">("current");
  const [values, setValues] = useState({ current: "", next: "" });
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setStage("current");
    setValues({ current: "", next: "" });
    setValue("");
    setError(null);
  };
  const close = () => {
    reset();
    onClose();
  };
  const wrong = (message: string) => {
    setError(message);
    setShake((s) => s + 1);
    setValue("");
  };

  async function handle(v: string) {
    if (v.length < 6 || busy) return;
    if (stage === "current") {
      setValues({ current: v, next: "" });
      setStage("new");
      setValue("");
      return;
    }
    if (stage === "new") {
      if (isWeakPin(v)) return wrong("That’s easy to guess. Avoid repeated or sequential digits.");
      if (v === values.current) return wrong("Pick a PIN different from your current one.");
      setValues((x) => ({ ...x, next: v }));
      setStage("confirm");
      setValue("");
      return;
    }
    if (v !== values.next) {
      setStage("new");
      return wrong("Those didn’t match. Enter your new PIN again.");
    }
    setBusy(true);
    try {
      await api.security.changePin(values.current, v);
      toast({ message: "PIN changed" });
      close();
    } catch (err) {
      if (isSessionEnded(err)) {
        close();
        void endSession({ notice: "Too many wrong PINs. Sign in with your authenticator code." });
        return;
      }
      const e = err instanceof ApiClientError ? err : null;
      setStage("current");
      wrong(
        e?.reason === "invalid" || e?.remaining != null
          ? pinErrorText(e)
          : errorMessage(err, "Couldn’t change your PIN. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  const label =
    stage === "current" ? "Current PIN" : stage === "new" ? "New 6-digit PIN" : "Confirm new PIN";

  return (
    <Sheet open={open} onClose={close} title="Change PIN">
      <CodeInput
        key={stage}
        label={label}
        mask
        autoFocus
        value={value}
        onChange={(v) => {
          setValue(v);
          if (error) setError(null);
        }}
        onComplete={(v) => void handle(v)}
        invalid={!!error}
        shakeKey={shake}
        disabled={busy}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button
        size="lg"
        title={stage === "confirm" ? "Save PIN" : "Next"}
        busy={busy}
        disabled={value.length < 6}
        onPress={() => void handle(value)}
      />
    </Sheet>
  );
}

function BackupCodesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [pin, setPin] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const close = () => {
    setPin("");
    setCodes(null);
    setError(null);
    onClose();
  };

  async function generate(v = pin) {
    if (v.length < 6 || busy) return;
    setBusy(true);
    try {
      setCodes((await api.security.regenerateBackupCodes(v)).codes);
      void qc.invalidateQueries({ queryKey: queryKeys.backupCodesLeft });
    } catch (err) {
      if (isSessionEnded(err)) {
        close();
        void endSession({ notice: "Too many wrong PINs. Sign in with your authenticator code." });
        return;
      }
      const e = err instanceof ApiClientError ? err : null;
      setError(
        e?.remaining != null
          ? pinErrorText(e)
          : errorMessage(err, "Couldn’t make new codes. Try again."),
      );
      setShake((s) => s + 1);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title="New backup codes"
      description={
        codes
          ? "Save these somewhere safe (a password manager). Each works once. They won’t be shown again."
          : "Your old codes stop working. Enter your PIN to make 8 new ones."
      }
    >
      {codes ? (
        <>
          <View accessibilityRole="list" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {codes.map((code) => (
              <View key={code} style={{ width: "47%" }}>
                <T mono weight="bold" size={18} selectable style={{ letterSpacing: 1.5 }}>
                  {code}
                </T>
              </View>
            ))}
          </View>
          <Button
            variant="secondary"
            title={copied ? "Copied" : "Copy all"}
            onPress={async () => {
              await Clipboard.setStringAsync(codes.join("\n"));
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          />
          <Button size="lg" title="I’ve saved them" onPress={close} />
        </>
      ) : (
        <>
          <CodeInput
            label="Your PIN"
            mask
            autoFocus
            value={pin}
            onChange={(v) => {
              setPin(v);
              if (error) setError(null);
            }}
            onComplete={(v) => void generate(v)}
            invalid={!!error}
            shakeKey={shake}
            disabled={busy}
          />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button
            size="lg"
            title="Make new codes"
            busy={busy}
            disabled={pin.length < 6}
            onPress={() => void generate()}
          />
        </>
      )}
    </Sheet>
  );
}

/* ---------- Data ---------- */

/** Every entry as Markdown, one file per day, zipped on the phone, then shared. */
function Data() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await pages.flush(); // pages still waiting go in too, if they can
      const { timezone, entries } = await api.exportData();
      if (!entries.length) {
        toast({ message: "Nothing written yet, so there’s nothing to download." });
        return;
      }
      const bytes = exportZip(entries, timezone);
      const file = new File(Paths.cache, `dinlipi-${today()}.zip`);
      if (file.exists) file.delete();
      file.create();
      file.write(bytes);
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/zip",
        dialogTitle: "Save your journal",
      });
    } catch (err) {
      failed(err, toast, "Couldn’t make the download. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Your writing">
      <Row
        title="Download everything"
        hint="Every entry as Markdown, one file per day, in a zip. Opens in any notes app."
      >
        <Button
          variant="secondary"
          title="Download"
          busy={busy}
          busyTitle="Preparing…"
          onPress={() => void download()}
          style={{ alignSelf: "flex-start" }}
        />
      </Row>
    </Section>
  );
}

/* ---------- Account ---------- */

function Account() {
  const me = useMe();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    // Signed out on the phone either way; the session also expires on its own.
    await api.auth.logout().catch(() => {});
    await endSession();
  }

  return (
    <Section title="Account">
      <Row title={me.data?.email ?? "…"}>
        <Button
          variant="danger"
          title="Sign out"
          busy={busy}
          busyTitle="Signing out…"
          onPress={() => void signOut()}
          style={{ alignSelf: "flex-start" }}
        />
      </Row>
    </Section>
  );
}
