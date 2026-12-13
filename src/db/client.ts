import "server-only";
import { connect, type Config } from "@tidbcloud/serverless";
import { drizzle } from "drizzle-orm/tidb-serverless";
import { z } from "zod";
import { parseDatabaseConfig } from "@/config/db-env";
import * as schema from "./schema";

type DatabaseFetch = NonNullable<Config["fetch"]>;

// Validate the HTTP wire result before the driver's lossy row/int conversion.
const wireResult = z
  .object({
    types: z
      .array(z.object({ name: z.string().min(1), type: z.string().min(1) }))
      .nullish(),
    rows: z.array(z.array(z.string().nullable())).nullish(),
  })
  .refine(({ types, rows }) => {
    const fields = types ?? [];
    return (
      new Set(fields.map((field) => field.name)).size === fields.length &&
      (rows ?? []).every(
        (row) =>
          row.length === fields.length &&
          row.every(
            (value, index) =>
              value === null ||
              !["INT", "UNSIGNED INT"].includes(fields[index].type) ||
              /^-?\d+$/u.test(value),
          ),
      )
    );
  });

export class DatabaseTransportError extends Error {
  constructor() {
    super("Database operation unavailable.");
    this.name = "DatabaseTransportError";
  }
}

export function createDatabase(
  rawUrl: unknown,
  transport: DatabaseFetch = fetch,
  operationSignal?: AbortSignal,
) {
  const config = parseDatabaseConfig(rawUrl);
  const boundedFetch: DatabaseFetch = async (input, init) => {
    // The same fresh signal remains attached while the driver reads the body.
    const timeout = AbortSignal.timeout(5000);
    const signal = operationSignal ? AbortSignal.any([operationSignal, timeout]) : timeout;
    try {
      operationSignal?.throwIfAborted();
      // The installed driver sends a JSON query and defaults missing SELECT
      // metadata to empty arrays before Drizzle can validate the result.
      const { query } = JSON.parse(init?.body ?? "{}");
      const selectsRows = typeof query === "string" && /^\s*select\b/i.test(query);
      const response = await transport(input, {
        ...init,
        signal,
      } as RequestInit & NonNullable<Parameters<DatabaseFetch>[1]>);
      const read = async <T>(operation: () => Promise<T>) => {
        try {
          const result = await operation();
          operationSignal?.throwIfAborted();
          return result;
        } catch {
          throw new DatabaseTransportError();
        }
      };
      return {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        json: () =>
          read(async () => {
            const payload: unknown = await response.json();
            if (response.ok) {
              const result = wireResult.safeParse(payload);
              if (
                !result.success ||
                (selectsRows &&
                  (!result.data.types?.length ||
                    result.data.rows === undefined))
              )
                throw new DatabaseTransportError();
            }
            return payload;
          }),
        text: () => read(() => response.text()),
      };
    } catch {
      throw new DatabaseTransportError();
    }
  };
  const connection = connect({
    url: config.url,
    fetch: boundedFetch,
    debug: false,
  });
  return drizzle(connection, { schema, logger: false });
}

export function getDatabase(operationSignal?: AbortSignal) {
  return createDatabase(process.env.DATABASE_URL, fetch, operationSignal);
}
