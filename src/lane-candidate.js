// Asks Tirion for one small module and decides whether it may go further. The text is never edited.
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ESLint, Linter } from "eslint";

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MAX_CHARS = 3000;
const ban = (selector, message) => ({ selector, message });
const reach = "/^(constructor|prototype|__proto__|__defineGetter__|__lookupGetter__)$/";
const powers = "/^(eval|Function|globalThis|Reflect|Proxy|Object|Symbol|WebAssembly|Atomics|SharedArrayBuffer|Promise|FinalizationRegistry|WeakRef)$/";
const PURE = {
  languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { Math: "readonly", Number: "readonly", String: "readonly", RangeError: "readonly", TypeError: "readonly" } },
  rules: {
    "no-undef": ["error", { typeof: true }],
    "no-restricted-syntax": ["error",
      ban("Program > :not(ExportNamedDeclaration, FunctionDeclaration, VariableDeclaration[kind='const'])", "only constants and functions at the top level"),
      ban("ExportNamedDeclaration[source]", "no imports"),
      ban("ImportExpression, MetaProperty, ThisExpression, AwaitExpression, ClassDeclaration, ClassExpression", "plain functions only"),
      ban("MemberExpression[computed=true][property.type!='Literal']", "no computed property names"),
      ban("Property[computed=true]", "no computed property names"),
      ban(`Identifier[name=${reach}], Literal[value=${reach}]`, "no access to constructors or prototypes"),
      ban(`Identifier[name=${powers}]`, "only plain values, Math, Number and String are allowed")]
  }
};

/** Tirion's reply is the module itself, or one fenced block that holds it. Nothing inside is changed. */
export function moduleFrom(reply) {
  const blocks = [...reply.matchAll(/^```\w*\r?\n([\s\S]*?)^```/gm)];
  if (blocks.length > 1) return "";
  return blocks.length === 1 ? blocks[0][1] : `${reply.trim()}\n`;
}

/** Returns what is wrong with the module before any of it runs, or an empty string. */
export async function staticProblem(source, item) {
  if (!source.trim() || source.length > MAX_CHARS) return `The module must be between 1 and ${MAX_CHARS} characters, in one code block.`;
  if (/eslint/i.test(source)) return "The module must not mention the linter.";
  const exported = source.match(/^export\b.*$/gm) ?? [];
  if (exported.length !== 1 || !exported[0].startsWith(`export function ${item.name}(`)) return `The module must have exactly one export: export function ${item.name}(`;
  const pure = new Linter().verify(source, PURE, { allowInlineConfig: false });
  const [style] = pure.length ? [] : await new ESLint({ cwd: ROOT }).lintText(source, { filePath: join(ROOT, "src", item.file) });
  return [...pure, ...(style?.messages ?? [])].slice(0, 5).map(({ line, message }) => `Line ${line}: ${message}`).join("\n");
}

/** Runs the prewritten test on the module in a restricted child process. Returns its failure, or an empty string. */
export async function testProblem(source, item, stateDir, signal) {
  mkdirSync(stateDir, { recursive: true });
  const box = realpathSync.native(mkdtempSync(join(stateDir, "try-")));
  try {
    for (const name of ["src", "test"]) mkdirSync(join(box, name));
    writeFileSync(join(box, "package.json"), '{"type":"module"}');
    writeFileSync(join(box, "src", basename(item.file)), source);
    const file = join(box, "test", `${item.id}.test.js`);
    writeFileSync(file, item.test);
    await run(process.execPath, ["--permission", `--allow-fs-read=${box}`, file], { cwd: box, env: {}, timeout: 15000, windowsHide: true, signal });
    return "";
  } catch (error) {
    if (signal?.aborted) throw error;
    const lines = `${error.stdout ?? ""}\n${error.stderr ?? ""}`.split(/\r?\n/).filter((line) => /Error|error:|expected|actual|^\s*[+-] /i.test(line));
    return `The test failed.\n${lines.slice(0, 12).join("\n") || "It did not finish."}`.slice(0, 900);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
}

/** Calls the Tirion CLI in an empty folder, with every tool request refused. */
export async function askTirion(prompt, { signal }) {
  const cli = process.env.TIRION_BIN;
  if (!cli || !isAbsolute(cli)) throw new Error("Set absolute TIRION_BIN");
  const cwd = mkdtempSync(join(tmpdir(), "second-opinion-"));
  const args = ["--cd", cwd, "--access", "manual", "--prompt-permission-mode", "fail-on-ask", "--timeout", "90", "--prompt", prompt];
  try {
    return (await run(cli, args, { cwd, signal, windowsHide: true, timeout: 100_000, maxBuffer: 512_000 })).stdout;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const promptFor = (item, problem, previous) => [
  `Write the complete JavaScript ES module src/${item.file}. Reply with one code block and nothing else. Use no tools.`,
  `It must contain exactly one export, written as: export function ${item.name}(`,
  "No imports, no console, no comments about linting, no nested ternary operators. Use only plain JavaScript, Math and Number.",
  `Specification: ${item.spec}`,
  ...(problem ? ["Your previous module was rejected:", previous.slice(0, MAX_CHARS), "Reason:", problem, "Write the whole corrected module."] : [])
].join("\n");

/** Gives Tirion up to three attempts. Returns its accepted text and the attempt number, or throws. */
export async function writeModule(item, { ask = askTirion, stateDir, signal, record, attempts = 3 }) {
  let problem = "";
  let source = "";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const reply = await ask(promptFor(item, problem, source), { signal });
    source = moduleFrom(reply);
    problem = await staticProblem(source, item) || await testProblem(source, item, stateDir, signal);
    record(attempt, reply, problem);
    if (!problem) return { source, attempt };
  }
  throw new Error(`HOLD · Tirion had ${attempts} attempts and none passed. Last reason: ${problem}`);
}

export const readSpec = (dir, id) => JSON.parse(readFileSync(join(dir, `${id}.json`), "utf8"));
export const readItem = (dir, id) => ({ ...readSpec(dir, id), test: readFileSync(join(dir, `${id}.test.js`), "utf8") });
