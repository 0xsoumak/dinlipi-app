import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

/** A Drizzle client over a D1 binding (or the Node SQLite shim in tests). */
export const createDb = (d1: D1Database) => drizzle(d1, { schema });
export type Db = ReturnType<typeof createDb>;

export { schema };
