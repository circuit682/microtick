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
