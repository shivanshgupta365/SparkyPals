$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

if ([string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE)) {
  throw "WINDOWS_CERTIFICATE is required for a trusted Windows release."
}
if ([string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE_PASSWORD)) {
  throw "WINDOWS_CERTIFICATE_PASSWORD is required for a trusted Windows release."
}
if ([string]::IsNullOrWhiteSpace($env:RUNNER_TEMP)) {
  throw "RUNNER_TEMP is unavailable."
}
if ([string]::IsNullOrWhiteSpace($env:GITHUB_OUTPUT)) {
  throw "GITHUB_OUTPUT is unavailable."
}

$certificateDirectory = Join-Path $env:RUNNER_TEMP "sparkypals-signing"
$certificatePath = Join-Path $certificateDirectory "sparkypals-release.pfx"
New-Item -ItemType Directory -Path $certificateDirectory -Force | Out-Null

try {
  $normalizedCertificate = $env:WINDOWS_CERTIFICATE -replace "\s", ""
  $certificateBytes = [Convert]::FromBase64String($normalizedCertificate)
  [IO.File]::WriteAllBytes($certificatePath, $certificateBytes)

  $securePassword = ConvertTo-SecureString `
    -String $env:WINDOWS_CERTIFICATE_PASSWORD `
    -Force `
    -AsPlainText
  $certificates = @(Import-PfxCertificate `
    -FilePath $certificatePath `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -Password $securePassword `
    -Exportable:$false)
  $certificate = $certificates |
    Where-Object { $_.HasPrivateKey } |
    Select-Object -First 1

  if ($null -eq $certificate -or [string]::IsNullOrWhiteSpace($certificate.Thumbprint)) {
    throw "The PFX did not contain an importable certificate with a private key."
  }

  $resolvedThumbprint = $certificate.Thumbprint.ToUpperInvariant()
  if (
    -not [string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE_THUMBPRINT) -and
    $resolvedThumbprint -ne $env:WINDOWS_CERTIFICATE_THUMBPRINT.Trim().ToUpperInvariant()
  ) {
    throw "Imported Windows certificate thumbprint does not match WINDOWS_CERTIFICATE_THUMBPRINT."
  }

  "thumbprint=$resolvedThumbprint" | Out-File `
    -FilePath $env:GITHUB_OUTPUT `
    -Encoding utf8 `
    -Append
  Write-Host "Imported Windows release certificate with thumbprint ending in $($resolvedThumbprint.Substring($resolvedThumbprint.Length - 6))."
}
finally {
  if (Test-Path $certificatePath) {
    Remove-Item -Path $certificatePath -Force
  }
}
