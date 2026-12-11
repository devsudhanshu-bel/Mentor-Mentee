
import "dotenv/config";
import fs from "node:fs";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma-hod/index.js";

const { Pool } = pg;
const globalForPrisma = globalThis;

const databaseUrl = process.env.NEW_DATABASE_URL;

if (!databaseUrl) {
  throw new Error("NEW_DATABASE_URL is missing from .env");
}

const url = new URL(databaseUrl);

// The pg driver does not accept Prisma's schema URL parameter.
// PostgreSQL defaults to the public schema.
url.searchParams.delete("schema");

// Private Docker-network PostgreSQL does not require TLS.
// External PostgreSQL connections retain certificate-verified TLS.
url.searchParams.delete("sslmode");
url.searchParams.delete("sslrootcert");
url.searchParams.delete("ssl");
url.searchParams.delete("uselibpqcompat");

const isPrivateDockerHost =
  url.hostname === "postgres" ||
  (process.env.NODE_ENV === "development" &&
    ["127.0.0.1", "localhost"].includes(url.hostname) &&
    url.pathname === "/mentor_mentee_dev");

const poolSsl = isPrivateDockerHost
  ? false
  : {
    ca: fs.readFileSync(
      new URL("../../prod-ca-2021.crt", import.meta.url),
      "utf8"
    ),
    rejectUnauthorized: true,
  };

const hodPrisma =
  globalForPrisma.hodPrisma ??
  (() => {
    const isDevelopment = process.env.NODE_ENV === "development";

    const pool = new Pool({
      connectionString: url.toString(),
      ssl: poolSsl,
      max: isDevelopment ? 1 : 3,
      connectionTimeoutMillis: 20000,
      // Development only: the shared dev database allows 3 connections per
      // role, and sessions of a backend killed mid-request (e.g. a nodemon
      // restart) stay open behind the SSH tunnel. Release idle connections
      // quickly and let the server drop stuck or abandoned sessions.
      ...(isDevelopment
        ? {
            idleTimeoutMillis: 10000,
            options:
              "-c idle_in_transaction_session_timeout=30000 -c idle_session_timeout=60000",
          }
        : {}),
    });

    pool.on("error", (error) => {
      console.error("PostgreSQL pool error:", error.message);
    });

    return new PrismaClient({
      adapter: new PrismaPg(pool),
      log: ["error", "warn"],
    });
  })();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.hodPrisma = hodPrisma;
}

export default hodPrisma;
