import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Marked } from "marked";
import {
  SUBCUTIS_DEFAULT_ITERATIONS,
  SUBCUTIS_IV_BYTES,
  SUBCUTIS_KEY_BITS,
  SUBCUTIS_MIN_ITERATIONS,
  SUBCUTIS_MAX_ITERATIONS,
  SUBCUTIS_SALT_BYTES,
  SUBCUTIS_TAG_BITS,
  buildEnvelopeAadBytes,
  encodeBase64,
  validateEnvelope,
  validateVaultPayload,
} from "../src/lib/subcutis-protocol.ts";
import { sanitizeSubcutisHtmlNode } from "./lib/subcutis-sanitize-node.mjs";

const ROOT = process.cwd();

function parseFrontmatter(rawText, filePath) {
  const normalized = rawText.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    throw new Error(`${filePath}: 缺少 YAML Frontmatter`);
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    throw new Error(`${filePath}: Frontmatter 未正确闭合`);
  }
  const header = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const meta = {};

  for (const line of header.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colon = trimmed.indexOf(":");
    if (colon === -1) continue;
    const key = trimmed.slice(0, colon).trim();
    let val = trimmed.slice(colon + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }

  if (!meta.title || !meta.date) {
    throw new Error(`${filePath}: 缺少必填字段 title 或 date`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) {
    throw new Error(`${filePath}: date 必须为 YYYY-MM-DD 格式`);
  }
  if (
    meta.temp !== undefined &&
    !["low", "fever", "tear"].includes(meta.temp)
  ) {
    throw new Error(`${filePath}: temp 只能为 low | fever | tear`);
  }

  return {
    title: meta.title,
    date: meta.date,
    temp: meta.temp,
    body,
  };
}

export function compilePrivateMarkdownDir(sourceDir) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`私密源目录不存在: ${sourceDir}`);
  }
  const allFiles = fs.readdirSync(sourceDir).sort();
  const mdFiles = allFiles.filter((f) => {
    if (f.endsWith(".mdx")) {
      throw new Error(`私密工作区禁止使用 MDX 文件: ${f}`);
    }
    return f.endsWith(".md");
  });

  if (mdFiles.length === 0) {
    throw new Error(`私密源目录中未找到 .md 文件: ${sourceDir}`);
  }

  const renderer = new Marked({ gfm: true, breaks: false });
  const entries = mdFiles.map((file) => {
    const fullPath = path.join(sourceDir, file);
    const raw = fs.readFileSync(fullPath, "utf8");
    const parsed = parseFrontmatter(raw, fullPath);
    const rawHtml = renderer.parse(parsed.body, { async: false });
    const safeHtml = sanitizeSubcutisHtmlNode(rawHtml);
    const id = file.replace(/\.md$/, "");
    return {
      id,
      title: parsed.title,
      date: parsed.date,
      ...(parsed.temp ? { temp: parsed.temp } : {}),
      html: safeHtml,
    };
  });

  entries.sort((a, b) => b.date.localeCompare(a.date));

  return validateVaultPayload({
    version: 1,
    generatedAt: new Date().toISOString().slice(0, 10),
    entries,
  });
}

export function encryptVaultPayload(
  vaultData,
  passphraseRaw,
  iterations = SUBCUTIS_DEFAULT_ITERATIONS,
) {
  if (
    !Number.isInteger(iterations) ||
    iterations < SUBCUTIS_MIN_ITERATIONS ||
    iterations > SUBCUTIS_MAX_ITERATIONS
  ) {
    throw new Error(`KDF 迭代次数无效: ${iterations}`);
  }
  if (!passphraseRaw || passphraseRaw.length === 0) {
    throw new Error("口令不能为空");
  }

  const validatedVault = validateVaultPayload(vaultData);
  const salt = crypto.randomBytes(SUBCUTIS_SALT_BYTES);
  const iv = crypto.randomBytes(SUBCUTIS_IV_BYTES);

  const envelopeDraft = {
    version: 1,
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations,
      salt: encodeBase64(salt),
    },
    cipher: {
      name: "AES-GCM",
      keyBits: SUBCUTIS_KEY_BITS,
      iv: encodeBase64(iv),
      tagBits: SUBCUTIS_TAG_BITS,
    },
    ciphertext: "",
  };

  const passBuf = Buffer.isBuffer(passphraseRaw)
    ? Buffer.from(passphraseRaw)
    : Buffer.from(passphraseRaw, "utf8");
  let derivedKey = null;

  try {
    derivedKey = crypto.pbkdf2Sync(passBuf, salt, iterations, 32, "sha256");
    const aad = buildEnvelopeAadBytes(envelopeDraft);
    const cipher = crypto.createCipheriv("aes-256-gcm", derivedKey, iv, {
      authTagLength: SUBCUTIS_TAG_BITS / 8,
    });
    cipher.setAAD(aad);
    const plainBytes = Buffer.from(JSON.stringify(validatedVault), "utf8");
    const encrypted = Buffer.concat([
      cipher.update(plainBytes),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    const combined = Buffer.concat([encrypted, tag]);
    envelopeDraft.ciphertext = encodeBase64(combined);
    plainBytes.fill(0);
  } finally {
    passBuf.fill(0);
    if (derivedKey) derivedKey.fill(0);
  }

  return validateEnvelope(envelopeDraft).envelope;
}

async function readHiddenFromTty(promptText) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    if (!stdin.isTTY) {
      reject(
        new Error("非交互终端请通过 --stdin-passphrase 从标准输入传入口令。"),
      );
      return;
    }

    stdout.write(promptText);
    const chunks = [];
    stdin.setRawMode(true);
    stdin.resume();

    const onData = (buf) => {
      for (const byte of buf) {
        if (byte === 3) {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          stdout.write("\n");
          reject(new Error("用户取消输入"));
          return;
        }
        if (byte === 10 || byte === 13) {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          stdout.write("\n");
          resolve(Buffer.concat(chunks));
          return;
        }
        if (byte === 127 || byte === 8) {
          if (chunks.length > 0) chunks.pop();
          continue;
        }
        chunks.push(Buffer.from([byte]));
      }
    };

    stdin.on("data", onData);
  });
}

async function readStdinBuffer() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  const full = Buffer.concat(chunks);
  // 仅剥离管道末尾可能携带的单个换行符，不 trim 空格
  if (full.length > 0 && full[full.length - 1] === 10) {
    const end =
      full.length > 1 && full[full.length - 2] === 13
        ? full.length - 2
        : full.length - 1;
    return full.subarray(0, end);
  }
  return full;
}

function parseCliArgs(argv) {
  const opts = {
    sourceDir:
      process.env.SUBCUTIS_SOURCE_DIR ||
      path.resolve(ROOT, "..", "private-workspace", "hidden"),
    outFile: path.join(ROOT, "public", "subcutis-vault.enc.json"),
    iterations: SUBCUTIS_DEFAULT_ITERATIONS,
    stdinPassphrase: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--source" && argv[i + 1]) {
      opts.sourceDir = path.resolve(argv[++i]);
    } else if (arg === "--out" && argv[i + 1]) {
      opts.outFile = path.resolve(argv[++i]);
    } else if (arg === "--iterations" && argv[i + 1]) {
      opts.iterations = Number(argv[++i]);
    } else if (arg === "--stdin-passphrase") {
      opts.stdinPassphrase = true;
    } else if (arg === "--passphrase" || arg.startsWith("--passphrase=")) {
      throw new Error(
        "安全策略禁止通过命令行参数传入口令，请改用交互无回显输入或 --stdin-passphrase",
      );
    }
  }
  return opts;
}

async function runCli() {
  const opts = parseCliArgs(process.argv.slice(2));
  const vaultData = compilePrivateMarkdownDir(opts.sourceDir);

  let passBuf = opts.stdinPassphrase
    ? await readStdinBuffer()
    : await readHiddenFromTty("Enter Subcutis passphrase (no echo): ");

  try {
    if (!opts.stdinPassphrase && process.stdin.isTTY) {
      const confirmBuf = await readHiddenFromTty("Confirm passphrase: ");
      const eq =
        passBuf.length === confirmBuf.length &&
        crypto.timingSafeEqual(passBuf, confirmBuf);
      confirmBuf.fill(0);
      if (!eq) {
        throw new Error("两次输入的口令不一致");
      }
    }

    const envelope = encryptVaultPayload(vaultData, passBuf, opts.iterations);
    fs.mkdirSync(path.dirname(opts.outFile), { recursive: true });
    fs.writeFileSync(
      opts.outFile,
      JSON.stringify(envelope, null, 2) + "\n",
      "utf8",
    );
    console.log(
      `已加密 ${vaultData.entries.length} 篇私密条目至 ${path.relative(ROOT, opts.outFile)} (PBKDF2 iterations=${opts.iterations})`,
    );
  } finally {
    passBuf.fill(0);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  runCli().catch((err) => {
    console.error(`[encrypt-subcutis] ${err.message}`);
    process.exit(1);
  });
}
