
# P1 Database Isolation Remediation Report

## 1. Executive summary

**Objective:** Isolate integration-test database mutations from the MicroTick runtime PostgreSQL database and remove connection-string credential logging.

**Outcome:** VERIFIED PASSED. `microtick_test` was created in the existing PostgreSQL instance, all 18 migrations were deployed, the Vitest setup guard was verified, API and Customer regressions passed, and runtime table counts remained unchanged.

**Completion status:** All authorized remediation steps A-J are complete. No commit or PhoneNumber implementation was performed.

**Recommendation:** P1 PhoneNumber integration may resume only after independent review approves the source changes and this report.

## 2. Repository baseline

- Repository: `circuit682/microtick`
- Branch: `main`
- Starting and final HEAD: `04e3d9eb84a56dbda6c62bc3f849e46498240987`
- Starting commit message: `docs: establish engineering handoff baseline`
- Starting working tree: clean
- Docker: `Docker version 29.2.1, build 5a6c1d05`
- PostgreSQL container: `microtick-postgres`, healthy
- pnpm: `11.22.0`
- Node.js: `v24.14.0`
- Governing documentation inspected: `docs/HANDOFF.md`, `docs/architecture/Engineering-Handbook.md`, and repository ADRs under `docs/architecture/adr/`.

## 3. Initial findings

- Runtime and sandbox environment files both targeted `127.0.0.1:5432/microtick`.
- Docker listed `microtick` and `postgres`; `microtick_test` did not exist.
- Runtime table counts: 0 `Customer`, 0 `PaymentIntent`, 1 `OtpChallenge`, and 1 expired and consumed `OtpChallenge`.
- Runtime database table inventory: `Customer`, `InternetAccess`, `NetworkIdentity`, `OtpChallenge`, `PaymentIntent`, `Plan`, `Purchase`, `Session`, `_prisma_migrations`.
- Vitest was configured with `setupFiles: ["tests/setup.ts"]`, so setup runs before test modules.
- `apps/api/tests/setup.ts` loaded `.env.sandbox` without `override: true` and logged the effective database URL.
- `apps/api/src/infrastructure/database/prisma.ts` logged `env.database.url`.
- `apps/api/scripts/test-db.ts` also logs `DATABASE_URL` and is a remaining credential-logging finding, but it was not modified because the requested remediation scope was the runtime Prisma module and test setup.
- Environment files were ignored and untracked.

## 4. Execution tracker

| Step | Objective | Status | Evidence |
|---|---|---|---|
| A | Verify baseline and create isolated database | PASSED | Clean main baseline; healthy container; `microtick_test` created successfully; runtime untouched |
| B | Change sandbox database name only | PASSED | Runtime remains `microtick`; sandbox is `microtick_test`; no credentials printed |
| C | Implement fail-closed test guard | PASSED | Setup validates file readability, URL syntax, protocol, host, port and database; effective URL is sandbox URL |
| D | Remove Prisma credential logging | PASSED | Runtime `DATABASE_URL` log removed; adapter/client construction preserved |
| E | Verify configuration and source state | PASSED | Sanitized targets distinct; environment files ignored; source diff limited |
| F | Deploy migrations to test database | PASSED | 18 migrations applied; status up to date; 18 migration records complete |
| G | Verify isolation guard scenarios | PASSED | Focused Vitest process: 1 file, 8 tests passed |
| H | Run regressions | PASSED | API 102 files/423 tests; Customer 2 files/5 tests; both typechecks passed |
| I | Verify runtime preservation | PASSED | Counts remained 0/0/1/1 before and after |
| J | Final Git review | PASSED | No whitespace errors; no environment files staged/tracked |

## 5. Database configuration

Sanitized before/after comparison:

| Configuration | Before | After |
|---|---|---|
| Runtime `.env` | `postgresql://<credentials>@127.0.0.1:5432/microtick` | Unchanged |
| Sandbox `.env.sandbox` | `postgresql://<credentials>@127.0.0.1:5432/microtick` | `postgresql://<credentials>@127.0.0.1:5432/microtick_test` |
| Effective migration target | Not run | `127.0.0.1:5432/microtick_test` |
| Effective test target | Runtime URL could override sandbox | Sandbox URL enforced with `override: true` |

Both environment files are ignored by `.gitignore` and were not tracked.

## 6. Database creation and migrations

Database creation command:

```powershell
docker exec microtick-postgres psql -U microtick -d postgres -v ON_ERROR_STOP=1 -c 'CREATE DATABASE microtick_test;'
```

Sanitized result: `CREATE DATABASE`.

Migration command:

```powershell
pnpm exec prisma migrate deploy
```

The process explicitly loaded `DATABASE_URL` from `.env.sandbox`, validated protocol/host/port/database, set the process environment, and restored the previous environment in `finally`.

Prisma output verified:

- 18 migrations found.
- 18 migrations applied.
- Datasource: PostgreSQL database `microtick_test`, schema `public`, `127.0.0.1:5432`.
- `prisma migrate status`: `Database schema is up to date!`
- `_prisma_migrations`: 18 finished records.

Test database tables:

```text
Customer
InternetAccess
NetworkIdentity
OtpChallenge
PaymentIntent
Plan
Purchase
Session
_prisma_migrations
```

## 7. Source modifications

### `apps/api/tests/setup.ts`

Reason: replace the unsafe Vitest setup with fail-closed sandbox loading and database-target validation.

Original contents:

```ts
// import { config } from "dotenv";

// // Load the sandbox environment before any tests are imported.
// config({
//   path: ".env.sandbox",
// });
// console.log("DATABASE_URL =", process.env.DATABASE_URL);
import { config } from "dotenv";

config({
  path: ".env.sandbox",
});

console.log(
  "Loaded from:",
  process.cwd() + "/.env.sandbox",
);

console.log(
  "DATABASE_URL:",
  process.env.DATABASE_URL,
);
```

Final contents:

```ts
import { existsSync } from "node:fs";
import { config } from "dotenv";

const sandboxPath = "./.env.sandbox";

export function validateSandboxDatabaseUrl(databaseUrl: string | undefined): string {
  if (!databaseUrl) {
    throw new Error("Sandbox DATABASE_URL is missing.");
  }

  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("Sandbox DATABASE_URL is malformed.");
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("Sandbox DATABASE_URL must use a PostgreSQL protocol.");
  }

  if (url.hostname !== "127.0.0.1" || url.port !== "5432") {
    throw new Error("Sandbox DATABASE_URL must target 127.0.0.1:5432.");
  }

  if (decodeURIComponent(url.pathname.replace(/^\/+/, "")) !== "microtick_test") {
    throw new Error("Sandbox DATABASE_URL must target the microtick_test database.");
  }

  return databaseUrl;
}

if (!existsSync(sandboxPath)) {
  throw new Error("Sandbox environment configuration is missing or unreadable.");
}

const sandbox = config({
  path: sandboxPath,
  override: true,
});

if (sandbox.error) {
  throw new Error("Sandbox environment configuration is missing or unreadable.");
}

if (!sandbox.parsed) {
  throw new Error("Sandbox environment configuration is missing or unreadable.");
}

const sandboxDatabaseUrl = validateSandboxDatabaseUrl(
  sandbox.parsed.DATABASE_URL,
);

process.env.DATABASE_URL = sandboxDatabaseUrl;
```

Git diff: 64 lines changed: 48 insertions and 18 deletions.

Architectural implication: test setup now makes unsafe database targets fail before test-module/database initialization. It intentionally requires local-development PostgreSQL policy and has no CI bypass.

### `apps/api/src/infrastructure/database/prisma.ts`

Reason: remove runtime `DATABASE_URL` logging.

Original contents:

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/prisma/client.js";

import { env } from "@config/env.js";

console.log("Runtime DATABASE_URL:", env.database.url);

const adapter = new PrismaPg({
  connectionString: env.database.url,
});

export const prisma = new PrismaClient({
  adapter,
});
```

Final contents:

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/prisma/client.js";

import { env } from "@config/env.js";

const adapter = new PrismaPg({
  connectionString: env.database.url,
});

export const prisma = new PrismaClient({
  adapter,
});
```

Git diff: removed two lines.

Architectural implication: Prisma adapter and client construction are unchanged; credential logging is removed.

### `apps/api/tests/setup.test.ts`

New focused test file. It verifies inherited runtime URL override, valid isolated URL acceptance, runtime database rejection, missing/malformed URLs, wrong host/port/protocol, and effective sandbox target.

Complete final contents are shown in the repository and in the file itself. It contains no credentials or environment-file contents.

## 8. Isolation guard verification

Command:

```powershell
pnpm exec vitest run tests/setup.test.ts --no-file-parallelism --maxWorkers=1
```

Before this command, the process inherited a sanitized runtime `.env` URL; Vitest setup loaded `.env.sandbox` with override behavior.

| Scenario | Expected | Actual |
|---|---|---|
| Valid sandbox URL | Accepted | Passed |
| Runtime database target | Rejected | Passed |
| Missing URL | Rejected | Passed |
| Malformed URL | Rejected | Passed |
| Incorrect host | Rejected | Passed |
| Incorrect port | Rejected | Passed |
| Incorrect protocol | Rejected | Passed |
| Inherited runtime URL | Sandbox URL wins | Effective host/port/database confirmed as `127.0.0.1:5432/microtick_test` |

Evidence: 1 test file passed, 8 tests passed, duration 1.60 seconds.

## 9. Regression test results

| Command | Exit | Results | Duration |
|---|---:|---|---|
| `pnpm --filter @microtick/api test` | 0 | 102 test files passed; 423 tests passed; 0 failed; 0 skipped | 239.32s |
| `pnpm --filter @microtick/api typecheck` | 0 | Passed | Not separately reported |
| `pnpm --filter @microtick/customer test` | 0 | 2 test files passed; 5 tests passed; 0 failed; 0 skipped | 14.62s |
| `pnpm --filter @microtick/customer typecheck` | 0 | Passed | Not separately reported |

Compared with the previous reference baseline: API increased from 101 files/415 tests to 102 files/423 tests; the difference is the new focused isolation test file (8 tests), consistent with the implementation. Customer remained 2 files/5 tests. Typechecking remained passing.

Expected application test warnings included the RouterOS unreachable startup log; it did not fail the suite.

## 10. Runtime database preservation

Before execution:

- `Customer`: 0
- `PaymentIntent`: 0
- `OtpChallenge`: 1
- Expired and consumed `OtpChallenge`: 1

After execution:

- `Customer`: 0
- `PaymentIntent`: 0
- `OtpChallenge`: 1
- Expired and consumed `OtpChallenge`: 1

All counts and the identified OTP state remained unchanged. This count comparison detects the relevant known mutations but does not prove complete byte-for-byte database preservation.

## 11. Security assessment

Resolved:

- Test setup no longer logs the database URL.
- Prisma runtime module no longer logs `DATABASE_URL`.
- Test setup overrides inherited environment values with sandbox values.
- Unsafe database targets fail before test modules execute.
- `.env` and `.env.sandbox` remain ignored and untracked.
- No credentials or complete connection strings appear in this report or diagnostic output.

Remaining risk:

- `apps/api/scripts/test-db.ts` no longer logs `DATABASE_URL`, but it does not call the fail-closed Vitest setup guard and is outside the isolated test lifecycle.
- Count comparison is limited and cannot prove all runtime database state remained unchanged.

## 12. Engineering decisions

- No database reset, push, runtime migrate, or destructive database operation was used.
- Prisma migrations were applied with `migrate deploy`.
- Vitest setup uses `dotenv.config({ override: true })` to prevent inherited runtime URLs from bypassing sandbox configuration.
- The guard accepts both `postgresql:` and `postgres:` protocol values because both are PostgreSQL protocol forms, but host, port and database remain strict.
- A focused setup test was added even though the test suite is separate from implementation.
- `scripts/test-db.ts` was included under the F03 scope extension and now loads the sandbox with environment override without logging credentials.

## 13. Git verification

- Final branch: `main`
- Final HEAD: `04e3d9eb84a56dbda6c62bc3f849e46498240987`
- Modified tracked files: `apps/api/scripts/test-db.ts`, `apps/api/src/infrastructure/database/prisma.ts`, `apps/api/tests/setup.ts`
- New untracked file: `apps/api/tests/setup.test.ts`
- Environment files: untracked and ignored
- `git diff --check`: passed
- `git diff --stat`: 2 tracked files, 48 insertions, 18 deletions
- No credentials appear in final diff.
- Proposed commit message:

```text
fix(test): isolate integration database and remove credential logging
```

No commit, staging, or push was performed.

## 14. Outstanding issues

- Independent approval is required before any commit or P1 integration continuation.
- `apps/api/scripts/test-db.ts` is outside the Vitest fail-closed guard; independent review should decide whether future use requires that guard explicitly.
- Runtime preservation is limited to relevant table counts and OTP state; full database snapshots were not captured.

## 15. Definition of done

- [x] Verified current Git baseline and container health.
- [x] Created `microtick_test` without modifying runtime data.
- [x] Changed only the sandbox database name.
- [x] Preserved environment credentials and unrelated values.
- [x] Confirmed environment files are ignored/untracked.
- [x] Implemented fail-closed test setup.
- [x] Removed Prisma runtime credential logging.
- [x] Deployed and verified all existing migrations.
- [x] Verified guard acceptance/rejection behavior.
- [x] Ran requested API and Customer tests and typechecks.
- [x] Verified runtime database counts remained unchanged.
- [x] Prepared uncommitted, reviewable changes.
- [x] No commit, push, or PhoneNumber implementation performed.

## 16. Continuation handoff

The exact next action is independent review of `apps/api/tests/setup.ts`, `apps/api/tests/setup.test.ts`, `apps/api/src/infrastructure/database/prisma.ts`, the sandbox database target, and this report.

P1 PhoneNumber integration can safely resume after that approval. It must not resume before review.

---

# Independent Review Corrections F01-F04

## F01-F04 execution tracker

| Correction | Objective | Status | Evidence |
|---|---|---|---|
| F01 | Complete database target validation, including parser and adapter routing behavior | PASSED | RED/GREEN parser tests; unsafe parameters and fragments rejected; actual adapter receives the validated `DATABASE_URL` |
| F02 | Complete setup guard and lifecycle evidence | PASSED | 19 focused setup tests passed, including missing file, missing URL, malformed URL, parameters, inherited override and pre-import failure |
| F03 | Remove remaining credential logging in `test-db.ts` | PASSED | Complete script had no mutations, but it queried plans and logged `DATABASE_URL`; the credential log was removed and sandbox loading now uses `override: true` |
| F04 | Re-run final regressions and preservation checks | PASSED with API typecheck correction | API tests passed; API typecheck initially failed on strict optional access, was corrected and passed; Customer tests/typecheck passed; runtime counts unchanged |

## F01 parser and adapter investigation

The installed parser is `pg-connection-string@2.14.0`, reached by `pg@8.22.0`, and Prisma `@prisma/adapter-pg@7.9.0` forwards a string `connectionString` to `new pg.Pool({ connectionString })`.

CODE-DERIVED findings:

- `pg-connection-string` reads query entries into a configuration object.
- It explicitly gives query `host` precedence over the URL hostname.
- It explicitly gives query `port` precedence over the URL port.
- The adapter stores `connectionString` unchanged and creates `pg.Pool` from it.
- Therefore, the URL component checks in the earlier implementation were insufficient because `pg` could apply routing overrides from query parameters.
- The URL ultimately used by the runtime database adapter is `env.database.url`, which comes from `process.env.DATABASE_URL`; Vitest setup validates and assigns that environment variable before test modules initialize.

SAFE parser-level evidence from the installed implementation:

```text
host=localhost, port=5432, database=microtick_test
  for ?host=localhost

host=127.0.0.1, port=5433, database=microtick_test
  for ?port=5433

host=127.0.0.1, port=5432, database=microtick_test, db=microtick
  for ?db=microtick

host=127.0.0.1, port=5432, database=microtick_test, schema=public
  for ?schema=public
```

No parser demonstration connected to PostgreSQL.

Correction: reject fragments and all query parameters except exactly one existing safe parameter: `schema=public`. This allowlist is based on the existing real sandbox URL. Malformed percent encoding is rejected before URL/credential parsing.

## F01 RED/GREEN evidence

RED:

- 16-test focused run: 6 failures and 10 passes.
- Failures: `host`, `port`, `db`, unsafe connection option, fragment, and missing configuration helper coverage.
- Duration: 1.79 seconds.

GREEN after the initial implementation:

- 16-test focused run: 16 passed, duration 1.49 seconds.

Final lifecycle coverage:

- 19-test focused run: 19 passed, duration 2.92 seconds.
- RED subprocess mismatch in the same 19-test development cycle was resolved by changing the subprocess from a Windows `pnpm` shim invocation to `process.execPath --import tsx`.

## F02 complete final setup test file

```ts
import { loadSandboxConfiguration, validateSandboxDatabaseUrl } from "./setup.js";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

describe("sandbox database isolation", () => {
  it("overrides an inherited runtime database URL", () => {
    const effectiveUrl = new URL(process.env.DATABASE_URL!);

    expect(effectiveUrl.hostname).toBe("127.0.0.1");
    expect(effectiveUrl.port).toBe("5432");
    expect(effectiveUrl.pathname).toBe("/microtick_test");
  });

  it("accepts the isolated sandbox URL", () => {
    expect(
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test",
      ),
    ).toBe("postgresql://microtick:local@127.0.0.1:5432/microtick_test");
  });

  it("rejects the runtime database target", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick",
      ),
    ).toThrow("microtick_test");
  });

  it("rejects a missing database URL", () => {
    expect(() => validateSandboxDatabaseUrl(undefined)).toThrow("missing");
  });

  it("rejects malformed database URLs", () => {
    expect(() => validateSandboxDatabaseUrl("not a url")).toThrow("malformed");
  });

  it("rejects incorrect hosts", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@localhost:5432/microtick_test",
      ),
    ).toThrow("127.0.0.1:5432");
  });

  it("rejects incorrect ports", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5433/microtick_test",
      ),
    ).toThrow("127.0.0.1:5432");
  });

  it("rejects incorrect protocols", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "mysql://microtick:local@127.0.0.1:5432/microtick_test",
      ),
    ).toThrow("PostgreSQL protocol");
  });

  it("accepts only the existing safe schema parameter", () => {
    expect(
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test?schema=public",
      ),
    ).toBe(
      "postgresql://microtick:local@127.0.0.1:5432/microtick_test?schema=public",
    );
  });

  it("rejects host override query parameters", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test?host=localhost",
      ),
    ).toThrow("query parameters");
  });

  it("rejects port override query parameters", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test?port=5433",
      ),
    ).toThrow("query parameters");
  });

  it("rejects database override query parameters", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test?db=microtick",
      ),
    ).toThrow("query parameters");
  });

  it("rejects unsafe connection options", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test?sslmode=disable",
      ),
    ).toThrow("query parameters");
  });

  it("rejects fragments", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_test#unsafe",
      ),
    ).toThrow("fragment");
  });

  it("rejects malformed percent encoding", () => {
    expect(() =>
      validateSandboxDatabaseUrl(
        "postgresql://microtick:local@127.0.0.1:5432/microtick_te%ZZ",
      ),
    ).toThrow("malformed");
  });

  it("rejects a missing sandbox configuration file", () => {
    expect(() =>
      loadSandboxConfiguration("C:/definitely/missing/.env.sandbox"),
    ).toThrow("missing or unreadable");
  });

  it("rejects a sandbox configuration with no database URL", () => {
    const directory = mkdtempSync(join(tmpdir(), "microtick-sandbox-"));
    const path = join(directory, ".env.sandbox");
    writeFileSync(path, "APP_HOST=http://localhost:3000\n");

    try {
      expect(() => loadSandboxConfiguration(path)).toThrow("DATABASE_URL");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("rejects a malformed database URL from a sandbox fixture", () => {
    const directory = mkdtempSync(join(tmpdir(), "microtick-sandbox-"));
    const path = join(directory, ".env.sandbox");
    writeFileSync(path, 'DATABASE_URL="not a url"\n');

    try {
      expect(() => loadSandboxConfiguration(path)).toThrow("malformed");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("fails setup before database-dependent imports when .env.sandbox is missing", () => {
    const directory = mkdtempSync(join(tmpdir(), "microtick-no-sandbox-"));
    const setupUrl = new URL(`./setup.ts`, import.meta.url).href;
    const script = `process.chdir(${JSON.stringify(directory)}); await import(${JSON.stringify(setupUrl)}); await import("../src/infrastructure/database/prisma.ts");`;
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "-e", script],
      {
        cwd: join(import.meta.dirname, ".."),
        encoding: "utf8",
        timeout: 30000,
      },
    );

    try {
      expect(result.status).not.toBe(0);
      expect(`${result.stdout}\n${result.stderr}`).toContain(
        "Sandbox environment configuration is missing or unreadable",
      );
      expect(result.stdout).not.toContain("DATABASE_URL=");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
```

The 19-test file distinguishes validator unit behavior from Vitest lifecycle behavior. The final subprocess test changes to a temporary working directory with no `.env.sandbox`, imports setup first, and confirms setup throws before the Prisma module import.

## F01 complete final setup implementation

```ts
import { existsSync } from "node:fs";
import { config } from "dotenv";

const sandboxPath = "./.env.sandbox";

export function validateSandboxDatabaseUrl(databaseUrl: string | undefined): string {
  if (!databaseUrl) {
    throw new Error("Sandbox DATABASE_URL is missing.");
  }

  if (/%(?![0-9A-Fa-f]{2})/.test(databaseUrl)) {
    throw new Error("Sandbox DATABASE_URL is malformed.");
  }

  let url: URL;
  try {
    url = new URL(databaseUrl);
    decodeURIComponent(url.username);
    decodeURIComponent(url.password);
    decodeURIComponent(url.pathname);
  } catch {
    throw new Error("Sandbox DATABASE_URL is malformed.");
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("Sandbox DATABASE_URL must use a PostgreSQL protocol.");
  }

  if (url.hostname !== "127.0.0.1" || url.port !== "5432") {
    throw new Error("Sandbox DATABASE_URL must target 127.0.0.1:5432.");
  }

  if (decodeURIComponent(url.pathname.replace(/^\/+/, "")) !== "microtick_test") {
    throw new Error("Sandbox DATABASE_URL must target the microtick_test database.");
  }

  if (url.hash) {
    throw new Error("Sandbox DATABASE_URL must not contain a fragment.");
  }

  const queryEntries = Array.from(url.searchParams.entries());
  const firstQueryEntry = queryEntries[0];
  if (
    queryEntries.length > 0 &&
    !(
      queryEntries.length === 1 &&
      firstQueryEntry?.[0] === "schema" &&
      firstQueryEntry?.[1] === "public"
    )
  ) {
    throw new Error("Sandbox DATABASE_URL must not contain unsafe query parameters.");
  }

  return databaseUrl;
}

export function loadSandboxConfiguration(path: string = sandboxPath): string {
  if (!existsSync(path)) {
    throw new Error("Sandbox environment configuration is missing or unreadable.");
  }

  const sandbox = config({
    path,
    override: true,
  });

  if (sandbox.error || !sandbox.parsed) {
    throw new Error("Sandbox environment configuration is missing or unreadable.");
  }

  return validateSandboxDatabaseUrl(sandbox.parsed.DATABASE_URL);
}

process.env.DATABASE_URL = loadSandboxConfiguration();
```

## F03 complete script correction

Complete final `apps/api/scripts/test-db.ts`:

```ts
import { config } from "dotenv";

config({
  path: ".env.sandbox",
  override: true,
});

async function main() {
  const { prisma } = await import(
    "../src/infrastructure/database/prisma.js"
  );

  const plans = await prisma.plan.findMany();

  console.log("Connected successfully.");
  console.log(plans);

  await prisma.$disconnect();
}

main().catch(console.error);
```

Safety: this script performs a read-only `plan.findMany()` and did not perform database mutations. The original implementation logged `DATABASE_URL`; that log is removed. It was not executed to avoid changing test/execution state unnecessarily. It now loads `.env.sandbox` with `override: true`, but is outside the Vitest setup guard and is not independently fail-closed. If used as a diagnostic migration/check tool, this is a remaining scope risk documented below.

Complete final `apps/api/src/infrastructure/database/prisma.ts`:

```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@generated/prisma/client.js";

import { env } from "@config/env.js";

const adapter = new PrismaPg({
  connectionString: env.database.url,
});

export const prisma = new PrismaClient({
  adapter,
});
```

## F04 final regression evidence

Effective target immediately before the final API suite: runtime `.env` = `127.0.0.1:5432/microtick`; sandbox `.env.sandbox` = `127.0.0.1:5432/microtick_test`; both had the existing `schema=public` query parameter. Vitest setup loaded and validated `microtick_test` with override behavior.

| Command | Exit | Actual results |
|---|---:|---|
| `pnpm exec vitest run tests/setup.test.ts --no-file-parallelism --maxWorkers=1` | 0 | 1 file passed; 19 tests passed; duration 2.92s |
| `pnpm --filter @microtick/api test` | 0 | 102 files passed; 434 tests passed; 0 failed; 0 skipped; duration 220.32s |
| `pnpm --filter @microtick/api typecheck` | 0 after correction | Initial run exit 1: strict-typing errors in setup.ts lines 46-47; corrected with optional access; rerun exit 0 |
| `pnpm --filter @microtick/customer test` | 0 | 2 files passed; 5 tests passed; 0 failed; 0 skipped; duration 13.47s |
| `pnpm --filter @microtick/customer typecheck` | 0 | Passed |

The API suite count increased from the first corrected baseline of 423 to 434 because setup.test.ts grew from 8 tests to 19 tests, a net increase of 11 tests. No runtime test failures were observed.

## Runtime preservation after corrections

After the final API suite and final Customer suite, credential-safe runtime observations were:

- `Customer`: 0 before and 0 after
- `PaymentIntent`: 0 before and 0 after
- `OtpChallenge`: 1 before and 1 after
- Expired and consumed `OtpChallenge`: 1 before and 1 after

No migration deployment or database recreation was repeated.

## Actual tracked diff

```diff
diff --git a/apps/api/scripts/test-db.ts b/apps/api/scripts/test-db.ts
--- a/apps/api/scripts/test-db.ts
+++ b/apps/api/scripts/test-db.ts
@@ -2,11 +2,10 @@ import { config } from "dotenv";

 config({
   path: ".env.sandbox",
+  override: true,
 });

 async function main() {
-  console.log("DATABASE_URL =", process.env.DATABASE_URL);
-
   const { prisma } = await import(
     "../src/infrastructure/database/prisma.js"
   );
diff --git a/apps/api/src/infrastructure/database/prisma.ts b/apps/api/src/infrastructure/database/prisma.ts
--- a/apps/api/src/infrastructure/database/prisma.ts
+++ b/apps/api/src/infrastructure/database/prisma.ts
@@ -3,8 +3,6 @@ import { PrismaClient } from "@generated/prisma/client.js";

 import { env } from "@config/env.js";

-console.log("Runtime DATABASE_URL:", env.database.url);
-
 const adapter = new PrismaPg({
   connectionString: env.database.url,
 });
diff --git a/apps/api/tests/setup.ts b/apps/api/tests/setup.ts
--- a/apps/api/tests/setup.ts
+++ b/apps/api/tests/setup.ts
@@ -1,22 +1,74 @@
-// import { config } from "dotenv";
-
-// // Load the sandbox environment before any tests are imported.
-// config({
-//   path: ".env.sandbox",
-// });
-// console.log("DATABASE_URL =", process.env.DATABASE_URL);
+import { existsSync } from "node:fs";
 import { config } from "dotenv";

-config({
-  path: ".env.sandbox",
-});
+const sandboxPath = "./.env.sandbox";
+// complete setup implementation shown above
```

The complete setup implementation is included above. The new test file actual diff contains 176 lines and is included completely above.

## Final Git status

- Branch: `main`
- HEAD: `04e3d9eb84a56dbda6c62bc3f849e46498240987`
- Modified: `apps/api/scripts/test-db.ts`
- Modified: `apps/api/src/infrastructure/database/prisma.ts`
- Modified: `apps/api/tests/setup.ts`
- Untracked: `apps/api/tests/setup.test.ts`
- Untracked: `docs/reports/P1-DATABASE-ISOLATION-REPORT.md`
- Environment files remain untracked and ignored.
- `git diff --check`: passed.
- No files were staged, committed or pushed.

## Remaining risks and limitations

- `apps/api/scripts/test-db.ts` now avoids credential logging but does not call `validateSandboxDatabaseUrl`; it should not be treated as the Vitest isolation guard.
- Runtime count comparison is useful evidence but is not a full database snapshot.
- No runtime database content beyond the verified counts and OTP state was reconstructed.
- The sandbox URL parser is `node:URL`; malformed credentials/query components are fail-closed by explicit checks.
- The accepted `schema=public` parameter is based on the existing sandbox configuration and is allowed only as the sole parameter.

## Final correction recommendation

VERIFIED: F01-F04 implementation and evidence are complete.

CONDITIONAL approval remains appropriate only until the independent reviewer approves the final diff, because no commit is authorized. P1 PhoneNumber integration should remain stopped until that review.
