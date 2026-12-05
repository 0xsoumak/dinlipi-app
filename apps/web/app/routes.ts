import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  route("sign-in", "routes/sign-in.tsx"),
  layout("routes/shell.tsx", [
    index("routes/write.tsx"),
    route("calendar", "routes/calendar.tsx"),
    route("search", "routes/search.tsx"),
    route("entry/:id", "routes/entry.tsx"),
    route("security", "routes/security.tsx"),
  ]),
] satisfies RouteConfig;
