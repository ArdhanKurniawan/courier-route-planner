// @vitest-environment node

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, symlink, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { artifact } from "../fixtures/formal-benchmark-artifact";

const path = fileURLToPath(new URL("../../scripts/import-formal-benchmark.mjs", import.meta.url));

function run(...args: string[]) {
  const result = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--experimental-transform-types", path, ...args], {
    encoding: "utf8",
    env: { NODE_ENV: "test", APP_ENV: "testing", DATABASE_URL: "mysql://offline@example.invalid/fixture" },
    timeout: 15_000,
  });
  if (result.error) throw result.error;
  return result;
}

describe("formal operator CLI", () => {
  let fixtures: string;
  beforeEach(async () => {
    fixtures = await mkdtemp(join(tmpdir(), "formal-cli-test-"));
  });
  afterEach(async () => {
    await rm(fixtures, { recursive: true });
  });

  it("validates a local JSONL file and prints only bounded preliminary evidence", async () => {
    const records = await artifact();
    const input = join(fixtures, "private.jsonl");
    const bytes = Buffer.from(records.map((record) => JSON.stringify(record)).join("\r\n") + "\r\n");
    await writeFile(input, bytes);
    const result = run("validate", "--input", input);
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      outcome: "VALIDATED_OFFLINE", evidence: "preliminary",
      identity: { batchId: records[0].batchId, environmentRef: records[0].environmentRef },
      artifactSha256: createHash("sha256").update(bytes).digest("hex"),
      status: "complete", counts: { planned: 3, actual: 3, failed: 0, incomplete: 0, succeeded: 3 },
      bytes: bytes.length,
    });
    expect(result.stderr).toBe("");
  });

  it.each(["import", "readback"])("blocks %s without resolving a local file or database", (command) => {
    const result = run(command, "--target", "testing", "--input", "unspecified.jsonl");
    expect(result.status).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr.trim()).toBe("ACTIVATION_DISABLED");
    expect(run(command, "--target", "production").stderr.trim()).toBe("TESTING_TARGET_REQUIRED");
  });

  it("rejects oversized files, directories, UNC paths and URLs", async () => {
    const file = join(fixtures, "oversized.jsonl");
    await writeFile(file, "");
    await truncate(file, 12 * 1024 * 1024 + 1);
    for (const value of [file, fixtures, "https://example.invalid/fixture.jsonl", "\\\\example.invalid\\fixture.jsonl"]) {
      const result = run("validate", "--input", value);
      expect(result.status).toBe(2);
      expect(result.stderr.trim()).toBe("INVALID_INPUT_FILE");
    }
  });

  it("sanitizes invalid content and reports a fixed error code", async () => {
    const input = join(fixtures, "private.jsonl");
    await writeFile(input, '{"secret":"never print"}\n');
    const result = run("validate", "--input", input);
    expect(result.status).toBe(2);
    expect(result.stderr.trim()).toBe("INVALID_ARTIFACT");
    expect(result.stdout).toBe("");
  });

  it("rejects a file reached via a linked parent directory", async () => {
    const actual = join(fixtures, "actual");
    const linked = join(fixtures, "linked");
    await mkdir(actual);
    await writeFile(join(actual, "private.jsonl"), '{"fixture":"invalid but readable"}\n');
    await symlink(actual, linked, process.platform === "win32" ? "junction" : "dir");
    const result = run("validate", "--input", join(linked, "private.jsonl"));
    expect(result.status).toBe(2);
    expect(result.stderr.trim()).toBe("INVALID_INPUT_FILE");
  });
});
