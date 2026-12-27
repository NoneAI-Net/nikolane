# Nikolane: helper for one sign-in to Tesla, for Windows.
# After the sign-in Tesla opens an address that begins with tesla://, which no browser can show. For a few minutes this
# script takes such addresses and hands them to the page of your Nikolane. It sees no password and no token, needs no
# administrator, installs nothing that stays, and removes everything it made when it ends.
& {
  $ErrorActionPreference = 'Stop'
  $classes = 'HKCU:\Software\Classes'; $key = "$classes\tesla"; $kept = "$classes\tesla-before-nikolane"
  $dir = Join-Path $env:LOCALAPPDATA 'Nikolane Sign-in'; $back = Join-Path $dir 'return.ps1'; $done = Join-Path $dir 'done'
  function Clear-Helper {
    if ((Test-Path $key) -and (Get-ItemProperty $key).Nikolane) { Remove-Item $key -Recurse -Force }
    if ((Test-Path $kept) -and -not (Test-Path $key)) { Rename-Item $kept 'tesla' }
    if (Test-Path -LiteralPath $dir) { Remove-Item -LiteralPath $dir -Recurse -Force }
  }
  Clear-Helper
  try {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    Set-Content -LiteralPath $back -Encoding ASCII -Value @'
param([string]$address)
if ($address -match '^tesla://auth/callback\?[\w.~%&=+:/?-]+$') {
  Start-Process ('@NIKOLANE@/#tesla/' + $address)
  New-Item -ItemType File -Force -Path (Join-Path $PSScriptRoot 'done') | Out-Null
}
'@
    if (Test-Path $key) { Rename-Item $key 'tesla-before-nikolane' }
    $run = 'powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $back + '" "%1"'
    New-Item -Path "$key\shell\open\command" -Force -Value $run | Out-Null
    Set-ItemProperty -Path $key -Name 'Nikolane' -Value '1'
    Set-ItemProperty -Path $key -Name 'URL Protocol' -Value ''
    Set-ItemProperty -Path "$key\shell\open" -Name 'FriendlyAppName' -Value 'Nikolane Sign-in'
    Write-Host '@OPEN@'
    Start-Process '@TESLA@'
    Write-Host '@WAIT@'
    $end = (Get-Date).AddSeconds(@SECONDS@)
    while (-not (Test-Path -LiteralPath $done) -and (Get-Date) -lt $end) { Start-Sleep -Milliseconds 500 }
    if (Test-Path -LiteralPath $done) { Start-Sleep -Seconds 1; Write-Host '@DONE@' } else { Write-Host '@LATE@' }
  } finally { Clear-Helper }
}
