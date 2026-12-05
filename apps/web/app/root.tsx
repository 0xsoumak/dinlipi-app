import "@fontsource-variable/figtree";
import "@fontsource-variable/literata/opsz.css";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/lora";
import "@fontsource-variable/shantell-sans";
import "./app.css";

import { ApiProvider } from "@dinlipi/api-client/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import { ToastProvider } from "./components/Toast";
import { api, queryClient } from "./lib/api";
import { LOOK_BOOT_SCRIPT, LookProvider } from "./lib/look";

export function meta() {
  return [
    { title: "Dinlipi" },
    { name: "description", content: "A quiet place to put your thoughts down." },
  ];
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-pal="paper" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#f7f4ee" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#1f1d1a" media="(prefers-color-scheme: dark)" />
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <script dangerouslySetInnerHTML={{ __html: LOOK_BOOT_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** The app shell works offline: the service worker keeps the last good copy. */
function useServiceWorker() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
}

export default function App() {
  useServiceWorker();
  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider api={api}>
        <LookProvider>
          <ToastProvider>
            <Outlet />
          </ToastProvider>
        </LookProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}

/** Shown before any JS runs: the empty page, so opening the app never flashes. */
export function HydrateFallback() {
  return <div className="min-h-dvh" role="status" aria-label="Opening Dinlipi" />;
}

export function ErrorBoundary({ error }: { error: unknown }) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="mx-auto flex min-h-dvh max-w-[680px] flex-col justify-center gap-4 p-6">
      <h1>{notFound ? "Page not found" : "Something went wrong"}</h1>
      <p className="text-muted">
        {notFound
          ? "That page doesn’t exist."
          : "Your writing is safe on this device. Reloading usually fixes it."}
      </p>
      <a href="/" className="w-fit underline">
        Back to the blank page
      </a>
    </main>
  );
}
