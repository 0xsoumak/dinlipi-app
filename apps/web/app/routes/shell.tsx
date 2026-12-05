import { ApiClientError } from "@dinlipi/api-client";
import { useMe, useUpdateSettings } from "@dinlipi/api-client/react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, redirect, useLocation, useNavigate } from "react-router";
import { LookPanel } from "../components/LookPanel";
import { Icon } from "../components/Icon";
import { deviceTimeZone, onSessionEnded } from "../lib/api";
import { useLook } from "../lib/look";
import { forgetPagesUser, resumePages, startPages } from "../lib/pages";
import { wake } from "../lib/quiet";
import { currentUser } from "../lib/session";

/** Every journal screen needs a session; otherwise go to sign-in. */
export async function clientLoader() {
  let me;
  try {
    me = await currentUser();
  } catch (err) {
    // Offline (or the server is away): open the last account's pages anyway.
    if (!(err instanceof ApiClientError) && resumePages()) return null;
    throw err;
  }
  if (!me) throw redirect("/sign-in");
  startPages(me.id);
  return null;
}

/** Fired by the write screen when a page is put down: the Calendar tab pings. */
export const PUT_DOWN_EVENT = "dinlipi:put-down";

export default function Shell() {
  useSessionWatch();
  useAccountSync();
  const location = useLocation();
  const onWrite = location.pathname === "/";
  const ping = usePing();

  // A new screen starts with the chrome visible.
  useEffect(() => wake(), [location.pathname]);

  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header className="top">
        <Link to="/" className="mark">
          Dinlipi
        </Link>
        <nav aria-label="Main" className="flex items-center gap-2.5">
          <div className="tabs">
            <NavLink to="/" end aria-current={onWrite ? "page" : undefined}>
              <Icon name="pen" className="size-[18px]" />
              <span>Write</span>
            </NavLink>
            <NavLink
              to="/calendar"
              aria-current={!onWrite && location.pathname !== "/security" ? "page" : undefined}
              className={ping ? "ping" : undefined}
              key={ping}
            >
              <Icon name="calendar" className="size-[18px]" />
              <span>Calendar</span>
            </NavLink>
          </div>
          <button
            type="button"
            className="icon"
            popoverTarget="look"
            aria-label="Look and feel"
            title="Look and feel"
          >
            <Icon name="sliders" />
          </button>
        </nav>
      </header>
      <LookPanel id="look" />
      <main id="main" tabIndex={-1} className="column outline-none">
        <Outlet />
      </main>
    </>
  );
}

/** A counter that bumps each time a page is put down (re-keys the tab to replay the ping). */
function usePing() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((x) => x + 1);
    window.addEventListener(PUT_DOWN_EVENT, on);
    return () => window.removeEventListener(PUT_DOWN_EVENT, on);
  }, []);
  return n;
}

/** Session gone (expired, revoked elsewhere) → sign-in, saying why. */
function useSessionWatch() {
  const navigate = useNavigate();
  useEffect(
    () =>
      onSessionEnded(() => {
        forgetPagesUser();
        navigate("/sign-in", {
          replace: true,
          state: { notice: "You were signed out. Your unsaved writing is still on this device." },
        });
      }),
    [navigate],
  );
}

/**
 * The account's look wins when the app opens (so every device matches);
 * changes made here are saved back. The account's timezone follows this
 * device, so "today", On this day and the export use the writer's day.
 */
function useAccountSync() {
  const me = useMe();
  const update = useUpdateSettings();
  const { setLook, onChange } = useLook();
  const adopted = useRef(false);
  const settings = me.data?.settings;
  const save = update.mutate;

  useEffect(() => {
    if (!settings || adopted.current) return;
    adopted.current = true;
    const { palette, mode, font, textSize } = settings;
    setLook({ palette, mode, font, textSize }, { save: false });
    const tz = deviceTimeZone();
    if (tz !== settings.timezone) save({ timezone: tz });
  }, [settings, setLook, save]);

  useEffect(() => {
    onChange((patch) => save(patch));
    return () => onChange(null);
  }, [onChange, save]);
}
