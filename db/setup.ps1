#Requires -Version 5.1
<#
    Crea la base chinese_learn si falta y ejecuta los archivos SQL que elijas,
    verificando el resultado. Por defecto ejecuta todo: schema.sql,
    seed_hsk1.sql y seed_cards.sql (300 palabras y 300 tarjetas).

    Uso:
        powershell -ExecutionPolicy Bypass -File .\db\setup.ps1
        powershell -ExecutionPolicy Bypass -File .\db\setup.ps1 -Choose
        powershell -ExecutionPolicy Bypass -File .\db\setup.ps1 -Steps words,cards
        powershell -ExecutionPolicy Bypass -File .\db\setup.ps1 -Steps cards

    -Steps acepta una lista separada por comas: todo, schema, words, cards
    (alias: esquema, palabras, tarjetas; seed_hsk1 y seed_cards).
    -Choose muestra un menu numerado para elegir uno o varios archivos.

    El script pide la contrasena de postgres en la ventana de PowerShell.
    Es seguro volver a ejecutarlo: omite el esquema si ya existe y las semillas
    actualizan por clave unica en vez de duplicar.

    Opciones avanzadas: -UseEnvPassword usa PGPASSWORD en vez de preguntar;
    -SkipService no toca el servicio de Windows.
#>
[CmdletBinding()]
param(
    [string]$DbName = "chinese_learn",
    [string]$PgUser = "postgres",
    [string]$PgHost = "localhost",
    [int]$PgPort = 5432,
    [string]$Steps = "",
    [switch]$Choose,
    [switch]$UseEnvPassword,
    [switch]$SkipService
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot
$files = @{
    schema = Join-Path $scriptDir "schema.sql"
    words  = Join-Path $scriptDir "seed_hsk1.sql"
    cards  = Join-Path $scriptDir "seed_cards.sql"
}
$stepOrder = @("schema", "words", "cards")
$stepLabels = @{
    schema = "esquema (schema.sql)"
    words  = "palabras HSK 1 (seed_hsk1.sql)"
    cards  = "tarjetas de reconocimiento (seed_cards.sql)"
}
$aliases = @{
    "todo" = "todo"; "all" = "todo"; "todos" = "todo"
    "schema" = "schema"; "esquema" = "schema"; "ddl" = "schema"
    "words" = "words"; "palabras" = "words"; "seed" = "words"; "seed_hsk1" = "words"; "hsk1" = "words"
    "cards" = "cards"; "tarjetas" = "cards"; "card" = "cards"; "seed_cards" = "cards"
}

function Resolve-Selection {
    param([string]$Raw)
    $selected = New-Object 'System.Collections.Generic.HashSet[string]'
    $tokens = @($Raw -split '[,\s;]+' | Where-Object { $_ })
    if ($tokens.Count -eq 0) {
        return @($stepOrder)
    }
    foreach ($token in $tokens) {
        $key = $token.Trim().ToLowerInvariant()
        if (-not $aliases.ContainsKey($key)) {
            throw "Paso desconocido: '$token'. Usa todo, schema, words o cards (o -Choose para elegir de una lista)."
        }
        if ($aliases[$key] -eq "todo") {
            return @($stepOrder)
        }
        [void]$selected.Add($aliases[$key])
    }
    return @($stepOrder | Where-Object { $selected.Contains($_) })
}

function Read-SelectionFromMenu {
    Write-Host ""
    Write-Host "Que quieres ejecutar en la base ${DbName}?"
    Write-Host "  1) Todo: esquema + palabras + tarjetas"
    Write-Host "  2) Solo el esquema (schema.sql)"
    Write-Host "  3) Solo las palabras HSK 1 (seed_hsk1.sql)"
    Write-Host "  4) Solo las tarjetas de reconocimiento (seed_cards.sql)"
    Write-Host "  Puedes elegir varias separadas por coma, por ejemplo: 3,4"
    $answer = Read-Host "Seleccion [1]"
    if ([string]::IsNullOrWhiteSpace($answer)) {
        return @($stepOrder)
    }
    $menuMap = @{ "1" = "todo"; "2" = "schema"; "3" = "words"; "4" = "cards" }
    $mapped = @()
    foreach ($t in @($answer -split '[,\s]+' | Where-Object { $_ })) {
        if (-not $menuMap.ContainsKey($t.Trim())) {
            throw "Opcion invalida en el menu: '$t'. Usa 1, 2, 3 o 4."
        }
        $mapped += $menuMap[$t.Trim()]
    }
    return @(Resolve-Selection ($mapped -join ","))
}

# Elegir pasos antes de pedir la contrasena
if ($Choose) {
    $selected = @(Read-SelectionFromMenu)
} else {
    $selected = @(Resolve-Selection $Steps)
}
$doSchema = $selected -contains "schema"
$doWords = $selected -contains "words"
$doCards = $selected -contains "cards"

foreach ($step in $selected) {
    if (-not (Test-Path -LiteralPath $files[$step])) {
        throw "No existe el archivo: $($files[$step])"
    }
}
Write-Host "Pasos elegidos: $(($selected | ForEach-Object { $stepLabels[$_] }) -join '; ')"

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

function Invoke-SqlFile {
    param([string]$Path, [string]$Label)
    Write-Host "Ejecutando $Label..."
    & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -q -v ON_ERROR_STOP=1 -f $Path
    if ($LASTEXITCODE -ne 0) { throw "Fallo $Label." }
}

function Query-Scalar {
    param([string]$Sql)
    $out = & $psql -h $PgHost -p $PgPort -U $PgUser -d $DbName -tAc $Sql
    if ($LASTEXITCODE -ne 0) { throw "Fallo la consulta: $Sql" }
    return "$out".Trim()
}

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

    $hasWord = Query-Scalar "select to_regclass('public.word') is not null;"
    $schemaExists = ($hasWord -eq "t")

    if ($doSchema) {
        if (-not $schemaExists) {
            Invoke-SqlFile -Path $files.schema -Label "schema.sql"
            $schemaExists = $true
        } else {
            Write-Host "El esquema ya existe; omito schema.sql."
        }
    }

    if (($doWords -or $doCards) -and -not $schemaExists) {
        throw "La base $DbName no tiene el esquema. Ejecuta primero -Steps schema (o -Steps todo)."
    }

    if ($doWords) {
        Invoke-SqlFile -Path $files.words -Label "seed_hsk1.sql"
    }

    if ($doCards) {
        $wordsBefore = Query-Scalar "select count(*) from word;"
        if ($wordsBefore -eq "0") {
            throw "La tabla word esta vacia. Ejecuta antes las palabras: -Steps words (o -Steps todo)."
        }
        Invoke-SqlFile -Path $files.cards -Label "seed_cards.sql"
    }

    $count = Query-Scalar "select count(*) from word;"
    $cardCount = Query-Scalar "select count(*) from card;"
    $tables = Query-Scalar "select count(*) from information_schema.tables where table_schema = 'public';"

    Write-Host ""
    Write-Host "Listo."
    Write-Host "Palabras en word: $count"
    Write-Host "Tarjetas en card: $cardCount"
    Write-Host "Tablas y vistas en public: $tables"

    if ($doWords -and $count -ne "300") {
        throw "Se esperaban 300 palabras y hay $count."
    }
    if ($doCards -and $cardCount -ne $count) {
        throw "Debe haber una tarjeta por palabra: hay $cardCount tarjetas para $count palabras."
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
