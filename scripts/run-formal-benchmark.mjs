import { execFileSync } from "node:child_process";
import { open } from "node:fs/promises";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const usage = "node --experimental-transform-types scripts/run-formal-benchmark.mjs --input <private-bundle.json> --output <new-private-results.jsonl>";
const maxInputBytes = 16 * 1024 * 1024;
const source = new URL("../src/", import.meta.url);

async function loadRunner() {
  // Node's TS loader does not apply the app's tsconfig aliases or extension lookup.
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (!context.parentURL?.startsWith(source.href)) return next(specifier, context);
      if (specifier.startsWith("@/"))
        return next(new URL(`${specifier.slice(2)}.ts`, source).href, context);
      if (/^\.{1,2}\//u.test(specifier) && !/\.[cm]?[jt]sx?$/u.test(specifier))
        return next(new URL(`${specifier}.ts`, context.parentURL).href, context);
      return next(specifier, context);
    },
  });
  try {
    return await import("../src/application/optimization/formal-benchmark-runner.ts");
  } finally {
    hook.deregister();
  }
}

function readGitState() {
  const runGit = (...args) => execFileSync("git", ["--no-optional-locks", ...args], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 5_000,
  }).trim();
  try {
    return { commit: runGit("rev-parse", "HEAD"), dirty: runGit("status", "--porcelain=v1") !== "" };
  } catch {
    return undefined;
  }
}

async function readBundle(path) {
  const file = await open(path, "r");
  try {
    const stats = await file.stat();
    if (!stats.isFile() || stats.size > maxInputBytes) throw new Error("INVALID_INPUT_FILE");
    const contents = await file.readFile();
    if (contents.byteLength > maxInputBytes) throw new Error("INVALID_INPUT_FILE");
    return JSON.parse(contents.toString("utf8"));
  } finally {
    await file.close();
  }
}

async function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return 0;
  }
  const [inputFlag, inputPath, outputFlag, outputPath] = args;
  if (args.length !== 4 || inputFlag !== "--input" || outputFlag !== "--output" || !inputPath || !outputPath) {
    console.error(usage);
    return 2;
  }

  let raw;
  try {
    raw = await readBundle(inputPath);
  } catch {
    console.error("INVALID_INPUT_FILE");
    return 2;
  }

  let prepared;
  try {
    const { prepareFormalBenchmark } = await loadRunner();
    prepared = prepareFormalBenchmark(raw);
  } catch (error) {
    const publicCodes = ["INVALID_PLAN", "SNAPSHOT_MISMATCH", "PROVIDER_MISMATCH"];
    console.error(publicCodes.includes(error?.code) ? error.code : "RUNNER_LOAD_FAILED");
    return 2;
  }

  const git = readGitState();
  let output;
  try {
    output = await open(outputPath, "wx", 0o600);
  } catch {
    console.error("OUTPUT_NOT_CREATED");
    return 2;
  }

  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  try {
    const summary = await prepared.run({
      git,
      signal: controller.signal,
      async write(record) {
        await output.writeFile(`${JSON.stringify(record)}\n`, "utf8");
        await output.sync();
      },
    });
    await output.close();
    console.log(JSON.stringify({ status: summary.status, counts: summary.counts }));
    if (summary.status === "interrupted") return 130;
    return summary.counts.failed === 0 ? 0 : 1;
  } catch {
    await output.close().catch(() => {});
    console.error("OUTPUT_INCOMPLETE");
    return 1;
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}

process.exitCode = await main(process.argv.slice(2));
