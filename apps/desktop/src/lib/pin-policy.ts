export function validateNewVaultPin(value: string) {
  if (!/^\d{6,8}$/.test(value)) {
    return "Choose 6–8 digits so the vault is harder to guess.";
  }
  if (/^(\d)\1+$/.test(value)) {
    return "Avoid repeating one digit for the whole PIN.";
  }
  if (["01234567", "12345678", "87654321", "76543210"].some((sequence) => sequence.includes(value))) {
    return "Avoid an easy counting sequence.";
  }
  return "";
}

export function isSupportedVaultUnlockPin(value: string) {
  // Existing vaults created before the six-digit policy may still use 4–5
  // digits. Removing this compatibility would permanently lock local data.
  return /^\d{4,8}$/.test(value);
}
