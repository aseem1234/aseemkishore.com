import assert from "node:assert/strict";
import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test, { after, before } from "node:test";
import { NextRequest, type NextFetchEvent } from "next/server";

/**
 * The gate in front of /admin, with the real sign-in package. This file plays the sign-in
 * service: it signs sessions with a key of its own and publishes that key on this computer.
 */

const ours = generateKeyPairSync("rsa", { modulusLength: 2048 });
const theirs = generateKeyPairSync("rsa", { modulusLength: 2048 });
const service = createServer((_request, response) => {
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify({ keys: [{ ...ours.publicKey.export({ format: "jwk" }), kid: "ins_1", alg: "RS256", use: "sig" }] }));
});

type Gate = (typeof import("../src/proxy"))["proxy"];
let open: Gate;
let closed: Gate;
/** The gate reads its settings when it is loaded. The name makes it load again. */
const load = async (name: string): Promise<Gate> => (await import(`../src/proxy?${name}`)).proxy;

before(async () => {
  await new Promise<void>((resolve) => service.listen(0, "127.0.0.1", resolve));
  const settings = {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_live_${btoa("clerk.example.test$")}`,
    CLERK_SECRET_KEY: "sk_live_made_up",
    CLERK_API_URL: `http://127.0.0.1:${(service.address() as AddressInfo).port}`,
    ADMIN_USER_IDS: "user_owner",
    VERCEL_ENV: "production",
  };
  // The sign-in package reads its keys only once, so the gate with the settings comes first.
  Object.assign(process.env, settings);
  open = await load("with-settings");
  for (const name of Object.keys(settings)) delete process.env[name];
  closed = await load("without-settings");
});
after(() => service.close());

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

function session(sub: string, { azp = "https://aseemkishore.com", key = ours.privateKey }: { azp?: string; key?: KeyObject } = {}): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = { azp, sub, sid: "sess_1", sts: "active", v: 2, iss: "https://clerk.example.test", iat: now, nbf: now - 10, exp: now + 60 };
  const unsigned = `${part({ alg: "RS256", cat: "cl_B7d4PD111AAA", kid: "ins_1", typ: "JWT" })}.${part(claims)}`;
  return `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), key).toString("base64url")}`;
}

async function ask(gate: Gate, path: string, token?: string): Promise<string> {
  const cookie = token && `__session=${token}; __client_uat=${Math.floor(Date.now() / 1000) - 60}`;
  const request = new NextRequest(`https://aseemkishore.com${path}`, { headers: cookie ? { cookie } : {} });
  const response = await gate(request, { waitUntil() {} } as unknown as NextFetchEvent);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
  const location = response.headers.get("location");
  return location ? `${response.status} ${new URL(location, request.url).pathname}` : `${response.status}`;
}

const TO_SIGN_IN = "307 /admin/sign-in";
const LET_THROUGH = "200";

test("without its settings nobody gets in", async () => {
  assert.equal(await ask(closed, "/admin"), TO_SIGN_IN);
  assert.equal(await ask(closed, "/admin", session("user_owner")), TO_SIGN_IN);
  assert.equal(await ask(closed, "/admin/sign-in"), LET_THROUGH);
});

test("the owner gets in, and nobody else", async () => {
  assert.equal(await ask(open, "/admin", session("user_owner")), LET_THROUGH);
  assert.equal(await ask(open, "/admin", session("user_owner", { azp: "https://www.aseemkishore.com" })), LET_THROUGH);
  assert.equal(await ask(open, "/admin"), TO_SIGN_IN);
  assert.equal(await ask(open, "/admin/anything"), TO_SIGN_IN);
  assert.equal(await ask(open, "/admin", session("user_stranger")), TO_SIGN_IN);
  assert.equal(await ask(open, "/admin/sign-in", session("user_stranger")), LET_THROUGH);
});

test("a forged session and one made for another site do not count", async () => {
  assert.equal(await ask(open, "/admin", session("user_owner", { key: theirs.privateKey })), TO_SIGN_IN);
  assert.equal(await ask(open, "/admin", session("user_owner", { azp: "https://other.aseemkishore.com" })), TO_SIGN_IN);
});
