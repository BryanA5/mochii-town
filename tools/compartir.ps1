# Comparte el juego con testers por internet, desde esta PC, con un enlace https://....trycloudflare.com
#   powershell -ExecutionPolicy Bypass -File tools\compartir.ps1
# 1. compila el cliente (npm run build): el servidor del juego sirve client/dist
# 2. arranca el servidor del juego en el puerto 2567 si no está corriendo
# 3. abre un túnel gratis de Cloudflare (sin cuenta) y muestra el enlace
# La PC debe seguir encendida y esta ventana abierta; al cerrarla se corta el enlace.
# Cada vez que se abre el túnel el enlace es otro. A veces tarda 1-3 minutos en funcionar.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$cloudflared = 'D:\Personal\PROYECTOS\herramientas\cloudflared.exe'
Set-Location $root

Write-Host 'Compilando el juego...'
npm run build | Out-Null

$busy = Get-NetTCPConnection -LocalPort 2567 -State Listen -ErrorAction SilentlyContinue
if (-not $busy) {
  Write-Host 'Arrancando el servidor del juego...'
  Start-Process -FilePath 'npm' -ArgumentList 'run', 'start', '-w', 'server' -WorkingDirectory $root -WindowStyle Minimized
  Start-Sleep 3
} else { Write-Host 'El servidor del juego ya está corriendo (puerto 2567).' }

Write-Host 'Abriendo el túnel (busca la línea https://....trycloudflare.com)...'
& $cloudflared tunnel --no-autoupdate --protocol http2 --url http://localhost:2567
