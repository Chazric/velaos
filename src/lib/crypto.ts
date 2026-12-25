import crypto from "crypto";

/**
 * Defense-in-depth cryptographic primitives for VelaOS:
 * - ECDSA P-256 (prime256v1) manifest & audit signing
 * - 128-bit cryptographic anti-replay nonces
 * - Timing-safe SHA-256 / HMAC verification
 */
let cachedKeyPair: { privateKey: crypto.KeyObject; publicKey: crypto.KeyObject; publicKeyPem: string; keyFingerprint: string } | null = null;

export function getSigningKeyPair() {
  if (cachedKeyPair) return cachedKeyPair;

  const envPriv = process.env.VELAOS_ECDSA_PRIVATE_KEY_PEM;
  if (envPriv) {
    const privateKey = crypto.createPrivateKey(envPriv);
    const publicKey = crypto.createPublicKey(privateKey);
    const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }).toString();
    const keyFingerprint = crypto.createHash("sha256").update(publicKeyPem).digest("hex");
    cachedKeyPair = { privateKey, publicKey, publicKeyPem, keyFingerprint };
    return cachedKeyPair;
  }

  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const keyFingerprint = crypto.createHash("sha256").update(publicKeyPem).digest("hex");
  cachedKeyPair = { privateKey, publicKey, publicKeyPem, keyFingerprint };
  return cachedKeyPair;
}

export function generateNonceHex(bytes = 16): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function signPayloadEcdsa(canonicalPayload: string): {
  algorithm: "ECDSA-P256-SHA256";
  signatureB64: string;
  keyFingerprint: string;
  publicKeyPem: string;
} {
  const { privateKey, publicKeyPem, keyFingerprint } = getSigningKeyPair();
  const sign = crypto.createSign("SHA256");
  sign.update(canonicalPayload);
  sign.end();
  return {
    algorithm: "ECDSA-P256-SHA256",
    signatureB64: sign.sign(privateKey, "base64"),
    keyFingerprint,
    publicKeyPem,
  };
}

export function verifyPayloadEcdsa(canonicalPayload: string, signatureB64: string, publicKeyPem: string): boolean {
  try {
    const verify = crypto.createVerify("SHA256");
    verify.update(canonicalPayload);
    verify.end();
    return verify.verify(publicKeyPem, signatureB64, "base64");
  } catch {
    return false;
  }
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
