import { base, node } from "@dinlipi/config/eslint";

export default [...base, { files: ["scripts/**", "drizzle.config.ts"], ...node[0] }];
