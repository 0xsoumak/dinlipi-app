export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [
      1,
      "always",
      [
        "api",
        "web",
        "mobile",
        "shared",
        "api-client",
        "db",
        "config",
        "scripts",
        "prototype",
        "ci",
        "deps",
      ],
    ],
  },
};
