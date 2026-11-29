export const SUBCUTIS_PROTOCOL_VERSION = 1;
export const SUBCUTIS_DEFAULT_ITERATIONS = 600_000;
export const SUBCUTIS_MIN_ITERATIONS = 100_000;
export const SUBCUTIS_MAX_ITERATIONS = 5_000_000;
export const SUBCUTIS_SALT_BYTES = 16;
export const SUBCUTIS_IV_BYTES = 12;
export const SUBCUTIS_TAG_BITS = 128;
export const SUBCUTIS_KEY_BITS = 256;
export const SUBCUTIS_MAX_CIPHERTEXT_BYTES = 16 * 1024 * 1024;

export interface SubcutisEnvelope {
  version: 1;
  kdf: {
    name: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    salt: string;
  };
  cipher: {
    name: "AES-GCM";
    keyBits: 256;
    iv: string;
    tagBits: 128;
  };
  ciphertext: string;
}

export type SubcutisTemp = "low" | "fever" | "tear";

export interface SubcutisEntry {
  id: string;
  title: string;
  date: string;
  temp?: SubcutisTemp;
  html: string;
}

export interface SubcutisVaultData {
  version: 1;
  generatedAt: string;
  entries: SubcutisEntry[];
}

export function decodeBase64Strict(b64: string): Uint8Array {
  if (typeof b64 !== "string" || b64.length === 0 || b64.length % 4 !== 0) {
    throw new Error("无效的 Base64 编码长度");
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    throw new Error("包含非法 Base64 字符");
  }
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

/**
 * 规范化认证附加数据（AAD）：不依赖 JSON 键顺序，Node 与浏览器两端严格一致。
 */
export function buildEnvelopeAadBytes(envelope: SubcutisEnvelope): Uint8Array {
  const canonical =
    `bandiera-subcutis-v${envelope.version}` +
    `|kdf=${envelope.kdf.name}:${envelope.kdf.hash}:${envelope.kdf.iterations}:${envelope.kdf.salt}` +
    `|cipher=${envelope.cipher.name}:${envelope.cipher.keyBits}:${envelope.cipher.iv}:${envelope.cipher.tagBits}`;
  return new TextEncoder().encode(canonical);
}

export interface ValidatedEnvelope {
  envelope: SubcutisEnvelope;
  saltBytes: Uint8Array;
  ivBytes: Uint8Array;
  ciphertextBytes: Uint8Array;
}

export function validateEnvelope(raw: unknown): ValidatedEnvelope {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("密文封套结构无效");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== SUBCUTIS_PROTOCOL_VERSION) {
    throw new Error(`不支持的协议版本: ${String(obj.version)}`);
  }

  const kdf = obj.kdf as Record<string, unknown> | undefined;
  if (!kdf || typeof kdf !== "object") {
    throw new Error("缺少 KDF 参数");
  }
  if (kdf.name !== "PBKDF2" || kdf.hash !== "SHA-256") {
    throw new Error("不支持的 KDF 算法");
  }
  if (
    typeof kdf.iterations !== "number" ||
    !Number.isInteger(kdf.iterations) ||
    kdf.iterations < SUBCUTIS_MIN_ITERATIONS ||
    kdf.iterations > SUBCUTIS_MAX_ITERATIONS
  ) {
    throw new Error("KDF 迭代次数超出安全边界");
  }
  if (typeof kdf.salt !== "string") {
    throw new Error("缺少 salt");
  }
  const saltBytes = decodeBase64Strict(kdf.salt);
  if (saltBytes.byteLength !== SUBCUTIS_SALT_BYTES) {
    throw new Error("salt 长度不符合规范");
  }

  const cipher = obj.cipher as Record<string, unknown> | undefined;
  if (!cipher || typeof cipher !== "object") {
    throw new Error("缺少对称加密参数");
  }
  if (
    cipher.name !== "AES-GCM" ||
    cipher.keyBits !== SUBCUTIS_KEY_BITS ||
    cipher.tagBits !== SUBCUTIS_TAG_BITS
  ) {
    throw new Error("不支持的加密算法或密钥规格");
  }
  if (typeof cipher.iv !== "string") {
    throw new Error("缺少 IV");
  }
  const ivBytes = decodeBase64Strict(cipher.iv);
  if (ivBytes.byteLength !== SUBCUTIS_IV_BYTES) {
    throw new Error("IV 长度不符合规范");
  }

  if (typeof obj.ciphertext !== "string") {
    throw new Error("缺少密文数据");
  }
  const ciphertextBytes = decodeBase64Strict(obj.ciphertext);
  const tagBytes = SUBCUTIS_TAG_BITS / 8;
  if (
    ciphertextBytes.byteLength < tagBytes ||
    ciphertextBytes.byteLength > SUBCUTIS_MAX_CIPHERTEXT_BYTES
  ) {
    throw new Error("密文大小异常");
  }

  const envelope: SubcutisEnvelope = {
    version: 1,
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: kdf.iterations,
      salt: kdf.salt,
    },
    cipher: {
      name: "AES-GCM",
      keyBits: 256,
      iv: cipher.iv,
      tagBits: 128,
    },
    ciphertext: obj.ciphertext,
  };

  return { envelope, saltBytes, ivBytes, ciphertextBytes };
}

export function validateVaultPayload(raw: unknown): SubcutisVaultData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("解密载荷格式错误");
  }
  const obj = raw as Record<string, unknown>;
  if (
    obj.version !== 1 ||
    typeof obj.generatedAt !== "string" ||
    !Array.isArray(obj.entries)
  ) {
    throw new Error("解密载荷字段缺失");
  }

  const entries: SubcutisEntry[] = obj.entries.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`篇目 #${idx} 格式异常`);
    }
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id !== "string" ||
      !rec.id ||
      typeof rec.title !== "string" ||
      !rec.title ||
      typeof rec.date !== "string" ||
      !rec.date ||
      typeof rec.html !== "string"
    ) {
      throw new Error(`篇目 #${idx} 缺少必要字段`);
    }
    const temp = rec.temp;
    if (
      temp !== undefined &&
      temp !== "low" &&
      temp !== "fever" &&
      temp !== "tear"
    ) {
      throw new Error(`篇目 #${idx} temp 状态无效`);
    }
    return {
      id: rec.id,
      title: rec.title,
      date: rec.date,
      temp,
      html: rec.html,
    };
  });

  return {
    version: 1,
    generatedAt: obj.generatedAt,
    entries,
  };
}
