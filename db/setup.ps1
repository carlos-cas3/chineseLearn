#Requires -Version 5.1
<#
    Crea la base chinese_learn si falta, ejecuta schema.sql y seed_hsk1.sql,
    y verifica que word tenga 300 filas.

    Uso:
        powershell -ExecutionPolicy Bypass -File .\db\setup.ps1

    El script pide la contrasena de postgres en la ventana de PowerShell.
    Es seguro volver a ejecutarlo: omite el esquema si ya existe y la semilla
    actualiza por (hanzi, pinyin_toned) en vez de duplicar.

    Opciones avanzadas: -UseEnvPassword usa PGPASSWORD en vez de preguntar;
    -SkipService no toca el servicio de Windows.
#>
[CmdletBinding()]
param(
    [string]$DbName = "chinese_learn",
    [string]$PgUser = "postgres",
    [string]$PgHost = "localhost",
    [int]$PgPort = 5432,
    [switch]$UseEnvPassword,
    [switch]$SkipService
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
$schema = Join-Path $scriptDir "schema.sql"
$seed = Join-Path $scriptDir "seed_hsk1.sql"

foreach ($file in @($schema, $seed)) {
    if (-not (Test-Path -LiteralPath $file)) {
        throw "No existe el archivo: $file"
    }
}

# Localizar psql
$psql = $null
$cmd = Get-Command psql -ErrorAction SilentlyContinue
if ($cmd) {
    $psql = $cmd.Source
} else {
    $found = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
             Sort-Object FullName -Descending | Select-Object -First 1
    if ($found) { $psql = $found.FullName }
}
if (-not $psql) {
    throw "No encontre psql. Agrega C:\Program Files\PostgreSQL\17\bin al PATH."
}
$binDir = Split-Path -Parent $psql
$createdb = Join-Path $binDir "createdb.exe"

# Arrancar el servicio si esta detenido
if (-not $SkipService) {
    $svc = Get-Service -Name "postgresql-x64-*" -ErrorAction SilentlyContinue |
           Where-Object { $_.Status -eq "Running" } | Select-Object -First 1
    if (-not $svc) {
        $svc = Get-Service -Name "postgresql-x64-*" -ErrorAction SilentlyContinue |
               Sort-Object Name -Descending | Select-Object -First 1
        if ($svc) {
            Write-Host "El servicio $($svc.Name) esta detenido. Intentando iniciarlo..."
            try {
                Start-Service -Name $svc.Name
                Start-Sleep -Seconds 2
            } catch {
                throw "No pude iniciar el servicio. Arrancalo en Services o ejecuta este script como administrador."
            }
        }
    }
}

# Pedir la contrasena
$oldPgPassword = $env:PGPASSWORD
if ($UseEnvPassword) {
    if (-not $env:PGPASSWORD) {
        throw "UseEnvPassword requiere que PGPASSWORD este definida."
    }
    $ptr = [IntPtr]::Zero
} else {
    $secure = Read-Host "Contrasena de $PgUser" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
}
$env:PGCLIENTENCODING = "UTF8"

try {
    Write-Host "Probando conexion con $PgHost`:$PgPort..."
    & $psql -h $PgHost -p $PgPort -U $PgUser -d postgres -tAc "select 1;" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "No pude conectar. Revisa usuario, puerto y contrasena." }

    $exists = & $psql -h $PgHost -p $PgPort -U $PgUser -d postgres -tAc "select 1 from pg_database where datname = '$DbName';"
    if ($LASTEXITCODE -ne 0) { throw "No pude consultar pg_database." }

    if ("$exists".Trim() -ne "1") {
        if (Test-Path -LiteralPath $createdb) {
            & $createdb -h $PgHost -p $PgPort -U $PgUser $DbName
        } else {
            & $psql -h $PgHost -p $PgPort -U $PgUser -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE `"$DbName`";"
        }
        if ($LASTEXITCODE -ne 0) { throw "No pude crear la base $DbName." }
        Write-Host "Base $DbName creada."
    } else {
        Write-Host "Base $DbName ya existe."
    }

    $hasWord = & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -tAc "select to_regclass('public.word') is not null;"
    if ($LASTEXITCODE -ne 0) { throw "No pude consultar el esquema." }

    if ("$hasWord".Trim() -ne "t") {
        Write-Host "Ejecutando schema.sql..."
        & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -v ON_ERROR_STOP=1 -f $schema
        if ($LASTEXITCODE -ne 0) { throw "Fallo schema.sql." }
    } else {
        Write-Host "El esquema ya existe; omito schema.sql."
    }

    Write-Host "Ejecutando seed_hsk1.sql..."
    & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -v ON_ERROR_STOP=1 -f $seed
    if ($LASTEXITCODE -ne 0) { throw "Fallo seed_hsk1.sql." }

    $count = & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -tAc "select count(*) from word;"
    $tables = & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -tAc "select count(*) from information_schema.tables where table_schema = 'public';"

    Write-Host ""
    Write-Host "Listo."
    Write-Host "Palabras en word: $("$count".Trim())"
    Write-Host "Tablas y vistas en public: $("$tables".Trim())"

    if ("$count".Trim() -ne "300") {
        throw "Se esperaban 300 palabras y hay $("$count".Trim())."
    }
} finally {
    if ($null -eq $oldPgPassword) {
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    } else {
        $env:PGPASSWORD = $oldPgPassword
    }
    if ($ptr -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}
