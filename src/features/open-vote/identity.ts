import "server-only";
import { cookies } from "next/headers";
import { createHash, randomUUID } from "node:crypto";

const COOKIE = "ecp_voter";
const ID = /^[0-9a-f-]{36}$/;
const keyOf = (id: string) => createHash("sha256").update(id).digest("hex");

/**
 * D1059: this phone's voter key, the sha-256 of a random id kept in a cookie, or null when it
 * has none yet. Reads only, so a page can ask "has this phone voted?".
 */
export async function readVoterKey(): Promise<string | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  return id && ID.test(id) ? keyOf(id) : null;
}

/** The key, making the cookie first if needed. Sets a cookie, so only from a Server Action. */
export async function voterKey(): Promise<string> {
  const jar = await cookies();
  let id = jar.get(COOKIE)?.value;
  if (!id || !ID.test(id)) {
    id = randomUUID();
    jar.set(COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365, path: "/" });
  }
  return keyOf(id);
}
