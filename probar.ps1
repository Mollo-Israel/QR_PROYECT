# Atajo opcional para Windows. Ejecuta el mismo Compose con la IP de la red local.
param([string]$Ip = $env:LAN_IP)

$ErrorActionPreference = 'Stop'
$previousIp = $env:LAN_IP
Push-Location -LiteralPath $PSScriptRoot
try {
    if (-not $Ip) {
        $addresses = @(Get-NetIPConfiguration | Where-Object {
            $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up'
        } | ForEach-Object { $_.IPv4Address.IPAddress } | Sort-Object -Unique)
        if ($addresses.Count -ne 1) {
            throw "No hay una unica IPv4 activa ($($addresses -join ', ')). Usa .\probar.ps1 -Ip TU_IP_WIFI"
        }
        $Ip = $addresses[0]
    }
    if ($Ip -notmatch '^\d{1,3}(\.\d{1,3}){3}$' -or -not ($Ip -as [ipaddress])) {
        throw 'Indica la IPv4 de la PC, sin protocolo ni puerto.'
    }
    $env:LAN_IP = $Ip
    docker compose up -d --build --wait
    if ($LASTEXITCODE -ne 0) { throw 'Fallo el arranque. Revisa docker compose logs --tail 50' }
    $web = (docker compose port frontend 8080).Split(':')[-1]
    $mobileBind = docker compose port frontend 8443
    $mobile = $mobileBind.Split(':')[-1]
    Write-Output "PC       http://localhost:$web/"
    if ($mobileBind.StartsWith('127.0.0.1:')) {
        Write-Output 'MOBILE_BIND limita HTTPS a la PC.'
        return
    }
    Write-Output "Celular  https://${Ip}:$mobile/ (misma red Wi-Fi)"
    Write-Output 'Para confiar en el certificado local consulta el README.'
} finally {
    $env:LAN_IP = $previousIp
    Pop-Location
}
