/**
 * Stable application boundary for the audited native OpenMLS provider.
 *
 * This package deliberately contains no home-grown group cryptography. Desktop
 * code can depend on these contracts while the implementation remains a
 * Rust/Tauri command backed by a maintained OpenMLS provider.
 */
export interface MlsKeyPackage {
  deviceId: string;
  cipherSuite: "MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519";
  encodedPackage: string;
}

export interface MlsCiphertext {
  conversationId: string;
  epoch: number;
  senderDeviceId: string;
  ciphertext: string;
}

export interface MlsProvider {
  publishKeyPackage(): Promise<MlsKeyPackage>;
  createConversation(memberKeyPackages: MlsKeyPackage[]): Promise<{ conversationId: string; encryptedWelcomeMessages: string[] }>;
  addMembers(conversationId: string, memberKeyPackages: MlsKeyPackage[]): Promise<string[]>;
  removeMembers(conversationId: string, deviceIds: string[]): Promise<void>;
  encrypt(conversationId: string, plaintext: Uint8Array): Promise<MlsCiphertext>;
  decrypt(message: MlsCiphertext): Promise<Uint8Array>;
}

export class NativeProviderUnavailableError extends Error {
  readonly code = "native_mls_provider_unavailable";

  constructor() {
    super("The audited native OpenMLS provider is not available in this runtime.");
  }
}

export function requireNativeMlsProvider(provider: MlsProvider | null): MlsProvider {
  if (!provider) throw new NativeProviderUnavailableError();
  return provider;
}
