export interface VaultHandle {
  setSecret(key: string, value: string): Promise<void>;
  getSecret(key: string): Promise<string | null>;
}

export async function unlockLocalVault(passphrase: string): Promise<VaultHandle> {
  if (!("__TAURI_INTERNALS__" in window)) {
    return {
      async setSecret(key, value) {
        localStorage.setItem(`sparkypals.preview-vault.${key}`, value);
      },
      async getSecret(key) {
        const persistent = localStorage.getItem(`sparkypals.preview-vault.${key}`);
        if (persistent) return persistent;
        const legacy = sessionStorage.getItem(`sparkypals.vault.${key}`);
        if (legacy) localStorage.setItem(`sparkypals.preview-vault.${key}`, legacy);
        return legacy;
      },
    };
  }

  const [{ appDataDir }, { Stronghold }] = await Promise.all([
    import("@tauri-apps/api/path"),
    import("@tauri-apps/plugin-stronghold"),
  ]);
  const stronghold = await Stronghold.load(`${await appDataDir()}/sparkypals-vault.hold`, passphrase);
  let client;
  try {
    client = await stronghold.loadClient("child-profile");
  } catch {
    client = await stronghold.createClient("child-profile");
  }
  const store = client.getStore();

  return {
    async setSecret(key, value) {
      await store.insert(key, Array.from(new TextEncoder().encode(value)));
      await stronghold.save();
    },
    async getSecret(key) {
      const value = await store.get(key);
      return value ? new TextDecoder().decode(new Uint8Array(value)) : null;
    },
  };
}
