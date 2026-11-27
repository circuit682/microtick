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