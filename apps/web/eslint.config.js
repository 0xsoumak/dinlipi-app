import { base, node, react } from "@dinlipi/config/eslint";

export default [
  ...base,
  ...react,
  // Build-time Node scripts (bundle size check).
  ...node.map((c) => ({ ...c, files: ["scripts/**"] })),
];
