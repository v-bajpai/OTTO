import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import superjson from "superjson";
import { auth, currentUser, requireLogin } from "./auth";
import type { Database, Statement } from "./growLedger";

function setup() {
  const sqlite = new DatabaseSync(":memory:");
  for (const f of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    sqlite.exec(readFileSync("drizzle/" + f, "utf8"));
  const db: Database = {
    prepare(sql) {
      let values: any[] = [];
      const statement: Statement = {
        bind(...v) {
          values = v;
          return statement;
        },
        async first<T>() {
          return (sqlite.prepare(sql).get(...values) || null) as T | null;
        },
        async all<T>() {
          return { results: sqlite.prepare(sql).all(...values) as T[] };
        },
        async run() {
          return {
            meta: {
              changes: Number(sqlite.prepare(sql).run(...values).changes),
            },
          };
        },
      };
      return statement;
    },
    async batch(statements) {
      return Promise.all(statements.map((s) => s.run()));
    },
  };
  const req = (path: string, init: RequestInit = {}, cookie = "") =>
    new Request("https://otto.test" + path, {
      ...init,
      headers: { Origin: "https://otto.test", Cookie: cookie, ...init.headers },
    });
  const post = async (body: unknown, cookie = "", origin?: string) => {
    const r = await auth(
      req(
        "/_api/auth",
        {
          method: "POST",
          body: JSON.stringify(body),
          headers: origin ? { Origin: origin } : {},
        },
        cookie,
      ),
      db,
    );
    const set = r.headers.get("Set-Cookie") || "";
    return {
      status: r.status,
      data: superjson.parse<any>(await r.text()),
      set,
      cookie: set.split(";")[0],
    };
  };
  return { sqlite, db, req, post };
}
const person = {
  name: "Test",
  email: "test@example.com",
  password: "fixture-password",
};

test("sign up, log out and log in", async () => {
  const { db, req, post, sqlite } = setup();
  const joined = await post({ action: "signup", ...person });
  assert.equal(joined.status, 201);
  assert.match(joined.set, /HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/);
  assert.ok(!JSON.stringify(joined.data).includes("pbkdf2"));
  const stored = JSON.stringify(sqlite.prepare("SELECT * FROM users").all());
  assert.ok(!stored.includes(person.password));
  assert.ok(
    !JSON.stringify(sqlite.prepare("SELECT * FROM sessions").all()).includes(
      joined.cookie.split("=")[1],
    ),
  );
  assert.equal(
    (await currentUser(req("/", {}, joined.cookie), db))?.email,
    person.email,
  );
  await post({ action: "logout" }, joined.cookie);
  assert.equal(await currentUser(req("/", {}, joined.cookie), db), null);
  const back = await post({
    action: "login",
    email: " TEST@example.com ",
    password: person.password,
  });
  assert.equal(back.status, 200);
  assert.equal(back.data.user.name, "Test");
});
test("wrong password and unknown email give the same answer", async () => {
  const { post } = setup();
  await post({ action: "signup", ...person });
  const wrong = await post({
    action: "login",
    email: person.email,
    password: "nope",
  });
  const nobody = await post({
    action: "login",
    email: "no@example.com",
    password: "nope",
  });
  assert.equal(wrong.status, 401);
  assert.deepEqual([wrong.status, wrong.data], [nobody.status, nobody.data]);
  assert.equal(wrong.set, "");
});
test("rejects duplicates, short passwords, other sites and repeated guessing", async () => {
  const { post } = setup();
  await post({ action: "signup", ...person });
  assert.equal((await post({ action: "signup", ...person })).status, 409);
  assert.equal(
    (
      await post({
        action: "signup",
        ...person,
        email: "b@example.com",
        password: "short",
      })
    ).status,
    400,
  );
  assert.equal(
    (await post({ action: "login", ...person }, "", "https://evil.test"))
      .status,
    403,
  );
  const tries = await Promise.all(
    Array.from({ length: 12 }, () =>
      post({ action: "login", email: person.email, password: "guess" }),
    ),
  );
  assert.equal(tries.filter((t) => t.status === 429).length, 2);
});
test("expired logins stop working", async () => {
  const { db, req, post, sqlite } = setup();
  const { cookie } = await post({ action: "signup", ...person });
  sqlite.prepare("UPDATE sessions SET expires=1").run();
  assert.equal(await currentUser(req("/", {}, cookie), db), null);
});
test("the sandbox bank is closed without a login", async () => {
  const { db, req, post } = setup();
  assert.equal((await requireLogin(req("/_api/nessie"), db))?.status, 401);
  assert.equal(
    (await requireLogin(req("/_api/grow", { method: "POST" }), db))?.status,
    401,
  );
  assert.equal(
    (await (await requireLogin(req("/_api/grow"), db))!.json())
      .transfersSupported,
    false,
  );
  assert.equal(
    (await requireLogin(req("/_api/nessie"), undefined))?.status,
    401,
  );
  const { cookie } = await post({ action: "signup", ...person });
  assert.equal(await requireLogin(req("/_api/nessie", {}, cookie), db), null);
});
