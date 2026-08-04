import { unlockLocalVault, type VaultHandle } from "./local-vault";

let activeKey: CryptoKey | null = null;
let activeVault: VaultHandle | null = null;

function toBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function fromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export async function initializeLocalCrypto(passphrase: string) {
  const vault = await unlockLocalVault(passphrase);
  activeVault = vault;
  let encoded = await vault.getSecret("profile-master-key");
  if (!encoded) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    encoded = toBase64(raw);
    await vault.setSecret("profile-master-key", encoded);
  }
  activeKey = await crypto.subtle.importKey("raw", fromBase64(encoded), "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function getLocalSecret(key: string) {
  if (!activeVault) throw new Error("Local vault is locked");
  return activeVault.getSecret(key);
}

export async function setLocalSecret(key: string, value: string) {
  if (!activeVault) throw new Error("Local vault is locked");
  await activeVault.setSecret(key, value);
}

export function isLocalCryptoUnlocked() {
  return activeKey !== null;
}

export async function encryptLocalText(value: string) {
  if (!activeKey) {
    if ("__TAURI_INTERNALS__" in window) throw new Error("Local vault is locked");
    await initializeLocalCrypto("browser-preview-only");
  }
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce },
    activeKey!,
    new TextEncoder().encode(value),
  );
  return `v1.${toBase64(nonce)}.${toBase64(new Uint8Array(ciphertext))}`;
}

export async function decryptLocalText(value: string) {
  if (!activeKey) throw new Error("Local vault is locked");
  const [version, nonce, ciphertext] = value.split(".");
  if (version !== "v1" || !nonce || !ciphertext) throw new Error("Unsupported local ciphertext");
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(nonce) },
    activeKey,
    fromBase64(ciphertext),
  );
  return new TextDecoder().decode(plaintext);
}
