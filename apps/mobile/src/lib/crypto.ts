// Hermes has no Web Crypto. newId() (packages/shared) makes entry ids on the
// phone with crypto.getRandomValues, so without this "Put it down" threw before
// anything reached the outbox. Imported first thing by the root layout.
import { getRandomValues } from "expo-crypto";

const g = globalThis as { crypto?: Partial<Crypto> };
if (typeof g.crypto?.getRandomValues !== "function") {
  g.crypto = Object.assign(g.crypto ?? {}, { getRandomValues }) as Partial<Crypto>;
}
