param()

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$script:ProjectRoot = Split-Path -Parent $PSScriptRoot

function Invoke-CheckedCommand {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments
  )

  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$Command terminó con código $LASTEXITCODE."
  }
}

function New-RandomHex {
  param([int]$ByteCount = 32)

  $bytes = [byte[]]::new($ByteCount)
  $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $generator.GetBytes($bytes)
    return ([BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
  } finally {
    $generator.Dispose()
  }
}

function Write-EnvironmentFile {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][System.Collections.IDictionary]$Values,
    [switch]$FromExample,
    [switch]$Empty
  )

  $lines = [System.Collections.Generic.List[string]]::new()
  $sourcePath = if ($Empty) {
    ''
  } elseif ((Test-Path $Path) -and -not $FromExample) {
    $Path
  } elseif (Test-Path (Join-Path $script:ProjectRoot '.env.example')) {
    Join-Path $script:ProjectRoot '.env.example'
  } else {
    ''
  }
  if ($sourcePath) {
    $lines.AddRange([string[]](Get-Content -Path $sourcePath))
  }

  foreach ($key in $Values.Keys) {
    $found = $false
    for ($index = 0; $index -lt $lines.Count; $index++) {
      if ($lines[$index] -match "^\s*$([regex]::Escape([string]$key))\s*=") {
        $lines[$index] = "$key=$($Values[$key])"
        $found = $true
      }
    }
    if (-not $found) {
      $lines.Add("$key=$($Values[$key])")
    }
  }

  if ((Test-Path $Path) -and -not $FromExample) {
    $backupPath = "$Path.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    Copy-Item -Path $Path -Destination $backupPath
    Write-Host "Configuración anterior respaldada en $backupPath"
  }

  [System.IO.File]::WriteAllLines($Path, $lines, [System.Text.UTF8Encoding]::new($false))
}

function Get-EnvironmentValue {
  param([string]$Path, [string]$Name)

  if (-not (Test-Path $Path)) {
    return ''
  }

  $match = Get-Content -Path $Path |
    Where-Object { $_ -match "^\s*$([regex]::Escape($Name))\s*=" } |
    Select-Object -Last 1
  if (-not $match) {
    return ''
  }

  $value = ($match -split '=', 2)[1].Trim()
  if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  return $value
}

function Invoke-PsqlInput {
  param([string]$Database, [string]$Sql)

  $Sql | & $script:PsqlCommand --no-psqlrc --set=ON_ERROR_STOP=1 -U postgres -h 127.0.0.1 -p 5432 -d $Database
  if ($LASTEXITCODE -ne 0) {
    throw "PostgreSQL rechazó una operación en la base '$Database'."
  }
}

function Get-PsqlValue {
  param([string]$Database, [string]$Sql)

  $result = & $script:PsqlCommand --no-psqlrc --set=ON_ERROR_STOP=1 -tAc $Sql -U postgres -h 127.0.0.1 -p 5432 -d $Database
  if ($LASTEXITCODE -ne 0) {
    throw "No se pudo consultar PostgreSQL en la base '$Database'."
  }
  return ($result | Out-String).Trim()
}

function Find-PsqlCommand {
  $command = Get-Command psql -ErrorAction SilentlyContinue
  if ($command) {
    return $command.Source
  }

  $programFilesRoots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}) |
    Where-Object { $_ } |
    ForEach-Object { Join-Path $_ 'PostgreSQL' }

  foreach ($root in $programFilesRoots) {
    if (-not (Test-Path $root)) {
      continue
    }

    $installations = Get-ChildItem -Path $root -Directory -ErrorAction SilentlyContinue |
      Sort-Object { [int]($_.Name -replace '\D', '') } -Descending
    foreach ($installation in $installations) {
      $candidate = Join-Path $installation.FullName 'bin\psql.exe'
      if (Test-Path $candidate) {
        return $candidate
      }
    }
  }

  return ''
}

function Install-WithDocker {
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'No se encontró Docker. Instala e inicia Docker Desktop y vuelve a ejecutar el comando.'
  }
  Invoke-CheckedCommand 'docker' @('compose', 'version')
  Invoke-CheckedCommand 'docker' @('info')

  $envPath = Join-Path $script:ProjectRoot '.env.docker'
  $newCredentials = -not (Test-Path $envPath)
  if ($newCredentials) {
    $seedMode = if ($env:SERVICMS_SEED_MODE) { $env:SERVICMS_SEED_MODE.Trim().ToLowerInvariant() } else { 'blank' }
    if ($seedMode -notin @('blank', 'demo')) {
      throw 'SERVICMS_SEED_MODE debe ser blank o demo.'
    }

    $dbPassword = New-RandomHex
    $adminPassword = New-RandomHex 20
    $jwtSecret = New-RandomHex
    $postgresPassword = New-RandomHex
    $values = [ordered]@{
      POSTGRES_DB = 'cms_db'
      POSTGRES_USER = 'postgres'
      POSTGRES_PASSWORD = $postgresPassword
      APP_DB_USER = 'cms_user'
      APP_DB_PASSWORD = $dbPassword
      DATABASE_URL = "postgresql://cms_user:$dbPassword@db:5432/cms_db"
      NODE_ENV = 'production'
      HOST = '0.0.0.0'
      PORT = '4000'
      APP_URL = 'http://localhost:4000'
      CORS_ORIGINS = 'http://localhost:4000'
      JWT_SECRET = $jwtSecret
      COOKIE_SECURE = 'false'
      COOKIE_SAME_SITE = 'lax'
      MEDIA_ROOT = '/app/server/storage/media'
      ADMIN_NAME = 'Administrador'
      ADMIN_EMAIL = 'admin@example.com'
      ADMIN_PASSWORD = $adminPassword
      SITE_NAME = 'ServiCMS'
      SITE_TAGLINE = 'Contenido administrable, diseño sin límites'
      SERVICMS_SEED_MODE = $seedMode
    }
    Write-EnvironmentFile -Path $envPath -Values $values -Empty
  }

  Push-Location $script:ProjectRoot
  try {
    Invoke-CheckedCommand 'docker' @('compose', '--env-file', '.env.docker', 'up', '--build', '-d')
  } catch {
    & docker compose --env-file .env.docker logs setup --tail 80
    throw
  } finally {
    Pop-Location
  }

  Write-Host ''
  Write-Host 'ServiCMS quedó disponible en http://localhost:4000'
  if ($newCredentials) {
    Write-Host 'Correo administrador: admin@example.com'
    Write-Host "Contraseña inicial: $adminPassword"
    Write-Host 'Guarda esta contraseña; el instalador no la mostrará otra vez.'
  } else {
    Write-Host 'La configuración existente se conservó en .env.docker.'
  }
}

function Install-WithLocalPostgres {
  if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'Este método requiere Node.js 20+ y npm instalados.'
  }
  $script:PsqlCommand = Find-PsqlCommand
  if (-not $script:PsqlCommand) {
    throw 'No se encontró psql. Si tienes Docker Desktop, vuelve a ejecutar el instalador y elige 1. Para esta opción instala PostgreSQL 14+ y vuelve a abrir VS Code.'
  }

  $pgAdminPassword = Read-Host 'Contraseña del usuario administrador PostgreSQL "postgres"'
  if ([string]::IsNullOrWhiteSpace($pgAdminPassword)) {
    throw 'La contraseña del administrador de PostgreSQL no puede estar vacía.'
  }

  $previousPgPassword = $env:PGPASSWORD
  $env:PGPASSWORD = $pgAdminPassword
  try {
    $roleExists = Get-PsqlValue -Database 'postgres' -Sql "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cms_user');"
    $escapedPassword = (New-RandomHex) -replace "'", "''"
    if ($roleExists -eq 't') {
      Invoke-PsqlInput -Database 'postgres' -Sql "ALTER ROLE cms_user WITH LOGIN PASSWORD '$escapedPassword';"
    } else {
      Invoke-PsqlInput -Database 'postgres' -Sql "CREATE ROLE cms_user LOGIN PASSWORD '$escapedPassword';"
    }

    $databaseExists = Get-PsqlValue -Database 'postgres' -Sql "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'cms_db');"
    if ($databaseExists -eq 't') {
      Invoke-PsqlInput -Database 'postgres' -Sql 'ALTER DATABASE cms_db OWNER TO cms_user;'
    } else {
      Invoke-PsqlInput -Database 'postgres' -Sql 'CREATE DATABASE cms_db OWNER cms_user;'
    }
    Invoke-PsqlInput -Database 'cms_db' -Sql 'CREATE EXTENSION IF NOT EXISTS pgcrypto;'
  } finally {
    $env:PGPASSWORD = $previousPgPassword
  }

  $envPath = Join-Path $script:ProjectRoot '.env'
  $oldAdminPassword = Get-EnvironmentValue -Path $envPath -Name 'ADMIN_PASSWORD'
  $adminPassword = $oldAdminPassword
  $generatedAdminPassword = $false
  if ([System.Text.Encoding]::UTF8.GetByteCount($adminPassword) -lt 16 -or [System.Text.Encoding]::UTF8.GetByteCount($adminPassword) -gt 72) {
    $adminPassword = New-RandomHex 20
    $generatedAdminPassword = $true
  }

  $jwtSecret = Get-EnvironmentValue -Path $envPath -Name 'JWT_SECRET'
  $generatedJwtSecret = $jwtSecret.Length -lt 32 -or $jwtSecret -like 'CAMBIA*'
  if ($generatedJwtSecret) {
    $jwtSecret = New-RandomHex
  }

  $values = [ordered]@{
    NODE_ENV = 'production'
    HOST = '127.0.0.1'
    PORT = '4000'
    APP_URL = 'http://localhost:4000'
    CORS_ORIGINS = 'http://localhost:4000'
    DATABASE_URL = "postgresql://cms_user:$escapedPassword@127.0.0.1:5432/cms_db"
    COOKIE_SECURE = 'false'
    COOKIE_SAME_SITE = 'lax'
    TRUST_PROXY = 'false'
    PG_SSL = 'false'
    SMTP_HOST = ''
    SMTP_USER = ''
    SMTP_PASS = ''
    MAIL_TO = ''
    ADMIN_EMAIL = $(if ((Get-EnvironmentValue -Path $envPath -Name 'ADMIN_EMAIL')) { Get-EnvironmentValue -Path $envPath -Name 'ADMIN_EMAIL' } else { 'admin@example.com' })
  }
  if ($generatedJwtSecret) {
    $values.JWT_SECRET = $jwtSecret
  }
  if ($generatedAdminPassword) {
    $values.ADMIN_PASSWORD = $adminPassword
  }
  Write-EnvironmentFile -Path $envPath -Values $values

  Push-Location $script:ProjectRoot
  try {
    Invoke-CheckedCommand 'npm' @('run', 'install:all')
    Invoke-CheckedCommand 'npm' @('run', 'setup')
    Invoke-CheckedCommand 'npm' @('run', 'build')
    Write-Host ''
    Write-Host 'ServiCMS quedó instalado. Abre http://localhost:4000'
    Write-Host "Correo administrador: $($values.ADMIN_EMAIL)"
    if ($generatedAdminPassword) {
      Write-Host "Contraseña inicial: $adminPassword"
      Write-Host 'Guarda esta contraseña; el instalador no la mostrará otra vez.'
    } else {
      Write-Host 'La contraseña de administrador ya estaba configurada en .env.'
    }
    Write-Host ''
    Write-Host 'El servidor seguirá ejecutándose en esta ventana. Presiona Ctrl+C para detenerlo.'
    Invoke-CheckedCommand 'npm' @('run', 'start')
  } finally {
    Pop-Location
  }
}

try {
  Push-Location $script:ProjectRoot
  Write-Host 'Instalador de ServiCMS'
  Write-Host '1. Docker (incluye PostgreSQL; recomendado para empezar)'
  Write-Host '2. PostgreSQL instalado en esta computadora'
  $choice = Read-Host 'Elige 1 o 2'
  switch ($choice) {
    '1' { Install-WithDocker }
    '2' { Install-WithLocalPostgres }
    default { throw 'Opción no válida. Ejecuta de nuevo el instalador e indica 1 o 2.' }
  }
} catch {
  Write-Error $_
  exit 1
} finally {
  Pop-Location
}
