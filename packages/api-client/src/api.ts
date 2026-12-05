// One function per endpoint: plain inputs in, typed bodies out, errors
// thrown as `ApiClientError`. The hooks in ./react.ts are thin wrappers.
import type {
  AuthBackupCodeInput,
  AuthPinInput,
  AuthTotpInput,
  EntryCreate,
  EntryKind,
  EntryPatch,
  Feeling,
  LocalDate,
  LocalMonth,
  PinResetInput,
  SettingsPatch,
} from "@dinlipi/shared";
import { createClient, unwrap, type ClientOptions } from "./client";

/** Calendar, day list and random-page filters. */
export interface EntryFilters {
  kind?: EntryKind;
  mood?: Feeling;
}

/** Query strings carry strings: drop empty values, stringify the rest. */
export function toQuery<T extends object>(q: T): { [K in keyof T]?: string } {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(q)) {
    if (v !== undefined && v !== null && v !== "") out[k] = String(v);
  }
  return out as { [K in keyof T]?: string };
}

export function createApi(options: ClientOptions = {}) {
  const c = createClient(options);
  const api = c.api;

  return {
    client: c,
    health: () => unwrap(api.health.$get()),

    auth: {
      start: (email: string) => unwrap(api.auth.start.$post({ json: { email } })),
      totp: (json: AuthTotpInput) => unwrap(api.auth.totp.$post({ json })),
      backupCode: (json: AuthBackupCodeInput) => unwrap(api.auth["backup-code"].$post({ json })),
      pin: (json: AuthPinInput) => unwrap(api.auth.pin.$post({ json })),
      resetPin: (json: PinResetInput) => unwrap(api.auth.pin.reset.$post({ json })),
      logout: () => unwrap(api.auth.logout.$post()),
      me: () => unwrap(api.auth.me.$get()),
    },

    devices: {
      list: () => unwrap(api.devices.$get()),
      revoke: (id: string) => unwrap(api.devices[":id"].$delete({ param: { id } })),
    },

    security: {
      changePin: (currentPin: string, newPin: string) =>
        unwrap(api.security.pin.$post({ json: { currentPin, newPin } })),
      backupCodesLeft: () => unwrap(api.security["backup-codes"].$get()),
      regenerateBackupCodes: (pin: string) =>
        unwrap(api.security["backup-codes"].$post({ json: { pin } })),
      relinkStart: () => unwrap(api.security.totp.relink.$post()),
      relinkConfirm: (pending: string, code: string) =>
        unwrap(api.security.totp.relink.confirm.$post({ json: { pending, code } })),
    },

    settings: {
      get: () => unwrap(api.settings.$get()),
      update: (json: SettingsPatch) => unwrap(api.settings.$patch({ json })),
    },

    entries: {
      /** Both dates inclusive, oldest first; a year at most. */
      list: (range: { from: LocalDate; to: LocalDate } & EntryFilters) =>
        unwrap(api.entries.$get({ query: toQuery(range) as { from: string; to: string } })),
      get: (id: string) => unwrap(api.entries[":id"].$get({ param: { id } })),
      onThisDay: () => unwrap(api.entries["on-this-day"].$get()),
      /** An entry at least 30 days old, or null. */
      random: (filters: EntryFilters = {}) =>
        unwrap(api.entries.random.$get({ query: toQuery(filters) })),
      /** Idempotent: the same id saved twice returns the first save. */
      create: (json: EntryCreate) => unwrap(api.entries.$post({ json })),
      update: (id: string, json: EntryPatch) =>
        unwrap(api.entries[":id"].$patch({ param: { id }, json })),
      remove: (id: string) => unwrap(api.entries[":id"].$delete({ param: { id } })),
      restore: (id: string) => unwrap(api.entries[":id"].restore.$post({ param: { id } })),
    },

    calendar: {
      month: (month: LocalMonth, filters: EntryFilters = {}) =>
        unwrap(api.calendar.month.$get({ query: { month, ...toQuery(filters) } })),
      year: (year: number, filters: EntryFilters = {}) =>
        unwrap(api.calendar.year.$get({ query: { year: String(year), ...toQuery(filters) } })),
      /** Years that have entries, newest first. */
      years: () => unwrap(api.calendar.years.$get()),
    },

    search: (q: string, cursor?: string) =>
      unwrap(api.search.$get({ query: toQuery({ q, cursor }) as { q: string } })),

    /** Everything, for the Markdown zip built on the device (`exportZip`). */
    exportData: () => unwrap(api.export.$get()),
  };
}
export type Api = ReturnType<typeof createApi>;
