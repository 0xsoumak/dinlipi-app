import "@fontsource-variable/figtree";
import "@fontsource-variable/literata/opsz.css";
import "./app.css";

import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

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

export default function App() {
  return <Outlet />;
}

/** Shown before any JS runs: the empty page, so opening the app never flashes. */
export function HydrateFallback() {
  return <div className="min-h-dvh" role="status" aria-label="Opening Dinlipi" />;
}

export function ErrorBoundary({ error }: { error: unknown }) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="mx-auto flex min-h-dvh max-w-[680px] flex-col justify-center gap-4 p-6">
      <h1 className="font-page text-3xl">{notFound ? "Page not found" : "Something went wrong"}</h1>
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
