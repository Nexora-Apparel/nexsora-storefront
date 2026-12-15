# Read-only check of the Production runtime's Neon endpoint identity.
# The token is entered as a SecureString and is never written to disk or command history.
$ErrorActionPreference = "Stop"
$uri = "https://nexsora-storefront-git-main-nexora-apparel.vercel.app/api/internal/production-db-identity"
$secureToken = Read-Host -AsSecureString -Prompt "Enter NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN from Vercel Production"
$pointer = [IntPtr]::Zero
$token = $null
$headers = $null

try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $headers = @{ Authorization = "Bearer $token" }
    $result = Invoke-RestMethod -Method Get -Uri $uri -Headers $headers -TimeoutSec 25
    $result | ConvertTo-Json -Depth 4
}
catch {
    Write-Error "Production database identity check failed. Verify the token and current Production deployment URL. Do not change DATABASE_URL or migrate any branch based on an unverified result."
    exit 1
}
finally {
    if ($pointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
    if ($headers) { $headers.Clear() }
    $token = $null
    $secureToken = $null
}
