import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";

const usage = [
  "Node.js 24 · scripts/import-formal-benchmark.mjs",
  "validate --input <private-results.jsonl>",
  "import --target testing --input <private-results.jsonl> (disabled)",
  "readback --target testing --batch <batch-id> --environment-ref <uuid> (disabled)",
].join("\n");

const source = new URL("../src/", import.meta.url);

async function loadParser() {
  // Resolve only source aliases and extensionless TypeScript module imports.
  // This offline parser does not require a server-only loader override.
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (!context.parentURL?.startsWith(source.href)) return next(specifier, context);
      if (specifier.startsWith("@/"))
        return next(new URL(specifier.slice(2) + ".ts", source).href, context);
      if (/^\.{1,2}\//u.test(specifier) && !/\.[cm]?[jt]sx?$/u.test(specifier))
        return next(new URL(specifier + ".ts", context.parentURL).href, context);
      return next(specifier, context);
    },
  });
  try {
    return await import("../src/lib/validation/formal-benchmark-artifact.ts");
  } finally {
    hook.deregister();
  }
}

async function readArtifact(path, limit) {
  // Reject URL schemes, UNC/network paths, devices, directories and symlinks.
  if (/^[\\/]{2}|^[a-z][a-z0-9+.-]*:(?![\\/])/iu.test(path) ||
      /^[a-z][a-z0-9+.-]+:/iu.test(path)) throw new Error("INVALID_INPUT_FILE");
  const absolute = resolve(path);
  if (/^[\\/]{2}/u.test(absolute)) throw new Error("INVALID_INPUT_FILE");
  const parents = [];
  for (let part = dirname(absolute); part !== dirname(part); part = dirname(part)) parents.unshift(part);
  for (const parent of parents) {
    if (!(await lstat(parent)).isDirectory()) throw new Error("INVALID_INPUT_FILE");
  }
  const before = await lstat(absolute);
  if (!before.isFile() || before.size === 0 || before.size > limit) throw new Error("INVALID_INPUT_FILE");
  const file = await open(absolute, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0) | (constants.O_NOFOLLOW ?? 0));
  try {
    const opened = await file.stat();
    if (!opened.isFile() || opened.dev !== before.dev || opened.ino !== before.ino ||
        opened.size !== before.size) throw new Error("INVALID_INPUT_FILE");
    const bytes = await file.read({ buffer: Buffer.alloc(opened.size + 1), position: 0 });
    // Loop over short regular-file reads without allocating beyond the cap.
    let size = bytes.bytesRead;
    while (size < bytes.buffer.length) {
      const next = await file.read(bytes.buffer, size, bytes.buffer.length - size, size);
      if (next.bytesRead === 0) break;
      size += next.bytesRead;
    }
    const after = await file.stat();
    if (size !== opened.size || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs ||
        after.ctimeMs !== opened.ctimeMs) throw new Error("INVALID_INPUT_FILE");
    return bytes.buffer.subarray(0, size);
  } finally {
    await file.close();
  }
}

async function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return 0;
  }

  // Live entrypoints remain inert even if invoked with Testing credentials or
  // a flag. Phase 6E.3C will review a dedicated Testing application adapter.
  if (args[0] === "import" || args[0] === "readback") {
    console.error(args[1] === "--target" && args[2] === "testing" ? "ACTIVATION_DISABLED" : "TESTING_TARGET_REQUIRED");
    return 2;
  }

  const [command, flag, path] = args;
  if (args.length !== 3 || command !== "validate" || flag !== "--input" || !path) {
    console.error(usage);
    return 2;
  }

  let parser;
  try {
    parser = await loadParser();
  } catch {
    console.error("PARSER_UNAVAILABLE");
    return 2;
  }

  let bytes;
  try {
    bytes = await readArtifact(path, parser.formalArtifactLimits.bytes);
  } catch {
    console.error("INVALID_INPUT_FILE");
    return 2;
  }

  try {
    const { history } = parser.parseFormalBenchmarkArtifact(bytes);
    console.log(JSON.stringify({
      outcome: "VALIDATED_OFFLINE",
      evidence: history.evidence,
      identity: history.identity,
      artifactSha256: createHash("sha256").update(bytes).digest("hex"),
      status: history.status,
      counts: history.counts,
      bytes: bytes.length,
    }));
    return 0;
  } catch (error) {
    console.error(error instanceof parser.FormalArtifactError ? error.code : "INVALID_ARTIFACT");
    return 2;
  }
}

process.exitCode = await main(process.argv.slice(2));
