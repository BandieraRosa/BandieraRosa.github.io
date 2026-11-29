import { sanitizeSubcutisHtml } from "../../lib/subcutis-markdown";
import {
  SUBCUTIS_TAG_BITS,
  buildEnvelopeAadBytes,
  validateEnvelope,
  validateVaultPayload,
  type SubcutisVaultData,
} from "../../lib/subcutis-protocol";

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

export async function decryptSubcutisEnvelope(
  rawEnvelope: unknown,
  passphrase: string,
): Promise<SubcutisVaultData> {
  if (!globalThis.isSecureContext || !globalThis.crypto?.subtle) {
    throw new Error("INSECURE_CONTEXT");
  }

  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new Error("EMPTY_PASSPHRASE");
  }

  const { envelope, saltBytes, ivBytes, ciphertextBytes } =
    validateEnvelope(rawEnvelope);
  const aadBytes = buildEnvelopeAadBytes(envelope);

  const subtle = globalThis.crypto.subtle;
  const passBytes = new TextEncoder().encode(passphrase);

  let baseKey: CryptoKey | null = null;
  let aesKey: CryptoKey | null = null;
  let plainBytes: Uint8Array | null = null;

  try {
    baseKey = await subtle.importKey(
      "raw",
      toArrayBuffer(passBytes),
      { name: "PBKDF2" },
      false,
      ["deriveKey"],
    );
    passBytes.fill(0);

    aesKey = await subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: toArrayBuffer(saltBytes),
        iterations: envelope.kdf.iterations,
        hash: "SHA-256",
      },
      baseKey,
      { name: "AES-GCM", length: envelope.cipher.keyBits },
      false,
      ["decrypt"],
    );

    const decryptedBuf = await subtle.decrypt(
      {
        name: "AES-GCM",
        iv: toArrayBuffer(ivBytes),
        additionalData: toArrayBuffer(aadBytes),
        tagLength: SUBCUTIS_TAG_BITS,
      },
      aesKey,
      toArrayBuffer(ciphertextBytes),
    );

    plainBytes = new Uint8Array(decryptedBuf);
    const jsonText = new TextDecoder("utf-8", { fatal: true }).decode(
      plainBytes,
    );
    const parsed = validateVaultPayload(JSON.parse(jsonText));

    // 客户端渲染前再次通过白名单净化 HTML
    return {
      ...parsed,
      entries: parsed.entries.map((entry) => ({
        ...entry,
        html: sanitizeSubcutisHtml(entry.html),
      })),
    };
  } finally {
    passBytes.fill(0);
    if (plainBytes) {
      plainBytes.fill(0);
    }
    baseKey = null;
    aesKey = null;
  }
}
