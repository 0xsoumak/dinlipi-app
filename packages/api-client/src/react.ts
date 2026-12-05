// TanStack Query hooks over `createApi`, shared by web and Android. Wrap the
// app in <ApiProvider api={createApi(...)}> (inside a QueryClientProvider).
// No polling anywhere: data refreshes on focus and after changes.
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { Entry, EntryPatch, LocalDate, LocalMonth, Settings } from "@dinlipi/shared";
import { createContext, createElement, useContext, type ReactNode } from "react";
import type { Api, EntryFilters } from "./api";

const ApiContext = createContext<Api | null>(null);

export function ApiProvider({ api, children }: { api: Api; children?: ReactNode }) {
  return createElement(ApiContext.Provider, { value: api }, children);
}

export function useApi(): Api {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi needs an <ApiProvider> above it.");
  return api;
}

export const queryKeys = {
  me: ["me"] as const,
  devices: ["devices"] as const,
  backupCodesLeft: ["backup-codes-left"] as const,
  entry: (id: string) => ["entries", "one", id] as const,
  day: (date: LocalDate, f: EntryFilters) => ["entries", "day", date, f] as const,
  onThisDay: ["entries", "on-this-day"] as const,
  month: (month: LocalMonth, f: EntryFilters) => ["entries", "month", month, f] as const,
  year: (year: number, f: EntryFilters) => ["entries", "year", year, f] as const,
  years: ["entries", "years"] as const,
  search: (q: string) => ["entries", "search", q] as const,
};

/** Every query under "entries" changes when any entry does. */
export function useInvalidateEntries() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["entries"] });
}

/* ---------- session, devices, security ---------- */

export function useMe() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.me, queryFn: api.auth.me, staleTime: 5 * 60_000 });
}

export function useLogout() {
  const api = useApi();
  return useMutation({ mutationFn: api.auth.logout });
}

export function useDevices() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.devices, queryFn: api.devices.list });
}

export function useRevokeDevice() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.devices.revoke,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.devices }),
  });
}

export function useBackupCodesLeft() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.backupCodesLeft, queryFn: api.security.backupCodesLeft });
}

/** Settings live on `me`; a change updates it in place. */
export function useUpdateSettings() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.settings.update,
    onSuccess: (settings: Settings) =>
      qc.setQueryData(queryKeys.me, (me: Awaited<ReturnType<Api["auth"]["me"]>> | undefined) =>
        me ? { ...me, settings } : me,
      ),
  });
}

/* ---------- calendar ---------- */

export function useMonth(month: LocalMonth, filters: EntryFilters) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.month(month, filters),
    queryFn: () => api.calendar.month(month, filters),
    // Keep the previous month on screen while the next one loads: no flashing.
    placeholderData: keepPreviousData,
  });
}

export function useYear(year: number, filters: EntryFilters) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.year(year, filters),
    queryFn: () => api.calendar.year(year, filters),
    placeholderData: keepPreviousData,
  });
}

export function useYears() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.years, queryFn: api.calendar.years });
}

export function useDay(date: LocalDate | null, filters: EntryFilters) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.day(date ?? "", filters),
    queryFn: () => api.entries.list({ from: date!, to: date!, ...filters }),
    enabled: !!date,
  });
}

export function useOnThisDay(enabled = true) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.onThisDay, queryFn: api.entries.onThisDay, enabled });
}

/* ---------- search ---------- */

export function useSearch(q: string) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.search(q),
    queryFn: ({ pageParam }) => api.search(q, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });
}

/* ---------- one entry ---------- */

export function useEntry(id: string) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.entry(id), queryFn: () => api.entries.get(id) });
}

/**
 * Optimistic: the open entry shows the change at once (typing, a feeling, the
 * moon). Lists refresh after it saves.
 */
export function useUpdateEntry() {
  const api = useApi();
  const qc = useQueryClient();
  const invalidate = useInvalidateEntries();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: EntryPatch }) => api.entries.update(id, patch),
    onMutate: ({ id, patch }) => {
      qc.setQueryData<Entry>(queryKeys.entry(id), (e) => (e ? { ...e, ...patch } : e));
    },
    // The editor keeps its own text while open, so a refetch never undoes typing.
    onSuccess: () => invalidate(),
  });
}

export function useDeleteEntry() {
  const api = useApi();
  const invalidate = useInvalidateEntries();
  return useMutation({ mutationFn: api.entries.remove, onSettled: () => invalidate() });
}

export function useRestoreEntry() {
  const api = useApi();
  const invalidate = useInvalidateEntries();
  return useMutation({ mutationFn: api.entries.restore, onSettled: () => invalidate() });
}
