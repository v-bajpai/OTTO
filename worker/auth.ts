import superjson from "superjson";
import { z } from "zod";
import type { Database } from "./growLedger";

export type User = { id: string; name: string; email: string };

const COOKIE = "otto_login";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
// Cloudflare Workers rejects PBKDF2 above 100,000 iterations.
const ITERATIONS = 100_000;
export const LOGIN_REQUIRED = "Log in to use the bank sandbox.";

const email = z.string().trim().toLowerCase().email().max(254);
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("signup"),
    name: z.string().trim().min(1).max(60),
    email,
    password: z.string().min(8).max(128),
  }),
  z.object({
    action: z.literal("login"),
    email,
    password: z.string().min(1).max(128),
  }),
  z.object({ action: z.literal("logout") }),
]);

const reply = (data: unknown, status = 200, cookie?: string) =>
  new Response(superjson.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });

const hex = (bytes: Uint8Array) =>
  [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (text: string) =>
  Uint8Array.from(text.match(/../g) || [], (pair) => parseInt(pair, 16));
const random = (size: number) => crypto.getRandomValues(new Uint8Array(size));
const sha256 = async (text: string) =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
  );

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: salt as Uint8Array<ArrayBuffer>,
        iterations,
      },
      key,
      256,
    ),
  );
}
export async function hashPassword(password: string) {
  const salt = random(16);
  return `pbkdf2$${ITERATIONS}$${hex(salt)}$${hex(await derive(password, salt, ITERATIONS))}`;
}
export async function checkPassword(password: string, stored: string) {
  const [, iterations, salt, expected] = stored.split("$");
  const actual = await derive(password, unhex(salt), Number(iterations));
  const wanted = unhex(expected);
  let difference = actual.length ^ wanted.length;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ wanted[i];
  return difference === 0;
}
// Compared against when no account matches, so timing does not reveal who has one.
const NOBODY = `pbkdf2$${ITERATIONS}$${"00".repeat(16)}$${"00".repeat(32)}`;

function readToken(request: Request) {
  const match = (request.headers.get("Cookie") || "").match(
    new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})(?:;|$)`),
  );
  return match?.[1];
}
function cookie(request: Request, value: string, maxAge: number) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
async function startSession(request: Request, db: Database, user: string) {
  const token = hex(random(32));
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires<?").bind(now),
    db
      .prepare("INSERT INTO sessions (id,user,expires) VALUES (?,?,?)")
      .bind(await sha256(token), user, now + SESSION_MS),
  ]);
  return cookie(request, token, SESSION_MS / 1000);
}
async function endSession(request: Request, db: Database) {
  const token = readToken(request);
  if (token)
    await db
      .prepare("DELETE FROM sessions WHERE id=?")
      .bind(await sha256(token))
      .run();
}
export async function currentUser(
  request: Request,
  db?: Database,
): Promise<User | null> {
  const token = readToken(request);
  if (!token || !db) return null;
  return db
    .prepare(
      "SELECT users.id, users.name, users.email FROM sessions JOIN users ON users.id=sessions.user WHERE sessions.id=? AND sessions.expires>?",
    )
    .bind(await sha256(token), Date.now())
    .first<User>();
}

// Counts atomically in the database, so parallel guesses cannot slip past.
async function tooMany(db: Database, key: string, limit: number) {
  const now = Date.now();
  const row = await db
    .prepare(
      `INSERT INTO auth_attempts (key,count,until) VALUES (?1,1,?2)
       ON CONFLICT(key) DO UPDATE SET
         count=CASE WHEN until<?3 THEN 1 ELSE count+1 END,
         until=CASE WHEN until<?3 THEN ?2 ELSE until END
       RETURNING count`,
    )
    .bind(key, now + WINDOW_MS, now)
    .first<{ count: number }>();
  return Number(row?.count) > limit;
}

export async function auth(request: Request, db?: Database) {
  try {
    if (request.method === "GET")
      return reply({ user: await currentUser(request, db) });
    if (request.method !== "POST")
      return reply({ error: "Method not allowed." }, 405);
    if (request.headers.get("Origin") !== new URL(request.url).origin)
      return reply({ error: "Log in from the OTTO website." }, 403);
    if (!db)
      return reply(
        { error: "Accounts are not set up here. You can explore the demo." },
        503,
      );
    const text = await request.text();
    let body: z.infer<typeof schema>;
    try {
      if (text.length > 4000) throw Error("Too long");
      body = schema.parse(JSON.parse(text));
    } catch {
      return reply(
        {
          error:
            "Check your details. Use a valid email and a password of 8 to 128 characters.",
        },
        400,
      );
    }
    if (body.action === "logout") {
      await endSession(request, db);
      return reply({ user: null }, 200, cookie(request, "", 0));
    }
    const ip = request.headers.get("CF-Connecting-IP") || "local";
    const key =
      body.action === "login" ? `login:${ip}:${body.email}` : `signup:${ip}`;
    if (await tooMany(db, key, 10))
      return reply({ error: "Too many tries. Wait 15 minutes." }, 429);
    if (body.action === "login") {
      const found = await db
        .prepare("SELECT * FROM users WHERE email=?")
        .bind(body.email)
        .first<User & { password: string }>();
      const matches = await checkPassword(
        body.password,
        found?.password || NOBODY,
      );
      if (!found || !matches)
        return reply({ error: "That email and password don’t match." }, 401);
      await db
        .prepare("DELETE FROM auth_attempts WHERE key=? OR until<?")
        .bind(key, Date.now())
        .run();
      await endSession(request, db);
      return reply(
        { user: { id: found.id, name: found.name, email: found.email } },
        200,
        await startSession(request, db, found.id),
      );
    }
    const user = {
      id: crypto.randomUUID(),
      name: body.name,
      email: body.email,
    };
    const added = await db
      .prepare(
        "INSERT INTO users (id,email,name,password,created) VALUES (?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
      )
      .bind(
        user.id,
        user.email,
        user.name,
        await hashPassword(body.password),
        Date.now(),
      )
      .run();
    if (!added.meta.changes)
      return reply(
        { error: "That email already has an account. Log in instead." },
        409,
      );
    await endSession(request, db);
    return reply({ user }, 201, await startSession(request, db, user.id));
  } catch {
    return reply({ error: "Accounts are unavailable right now." }, 503);
  }
}

// Returns a response when the caller may not reach the sandbox bank, otherwise null.
export async function requireLogin(request: Request, db?: Database) {
  let user: User | null = null;
  try {
    user = await currentUser(request, db);
  } catch {
    /* Treated as logged out. */
  }
  if (user) return null;
  if (new URL(request.url).pathname === "/_api/grow") {
    // Grow's browser code reads plain JSON and uses GET only to learn what is possible.
    return request.method === "GET"
      ? Response.json(
          { transfersSupported: false, reason: LOGIN_REQUIRED },
          { headers: { "Cache-Control": "no-store" } },
        )
      : Response.json({ error: LOGIN_REQUIRED }, { status: 401 });
  }
  return reply({ error: LOGIN_REQUIRED }, 401);
}
