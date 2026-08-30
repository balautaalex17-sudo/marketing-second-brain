param(
  [Parameter(Mandatory = $true)]
  [string]$DatabaseUrl,

  [Parameter(Mandatory = $true)]
  [string]$BusinessId,

  [Parameter(Mandatory = $true)]
  [string]$ExperimentId,

  [Parameter(Mandatory = $true)]
  [string]$ActorId
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$businessUuid = [guid]::Parse($BusinessId).ToString()
$experimentUuid = [guid]::Parse($ExperimentId).ToString()
$actorUuid = [guid]::Parse($ActorId).ToString()
$transitionUuid = [guid]::NewGuid().ToString()
$psql = Get-Command psql -ErrorAction Stop
$fixtureRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("experiment-ledger-lock-" + [guid]::NewGuid())
[void](New-Item -ItemType Directory -Path $fixtureRoot)

$sessionAPath = Join-Path $fixtureRoot "write-session.sql"
$sessionBPath = Join-Path $fixtureRoot "archive-session.sql"
$sessionAOut = Join-Path $fixtureRoot "write-session.out"
$sessionAErr = Join-Path $fixtureRoot "write-session.err"
$sessionBOut = Join-Path $fixtureRoot "archive-session.out"
$sessionBErr = Join-Path $fixtureRoot "archive-session.err"

@"
\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '$actorUuid', true);
select public.transition_experiment_ledger_experiment(
  '$transitionUuid',
  '$experimentUuid',
  'DRAFT',
  'READY_FOR_REVIEW',
  clock_timestamp(),
  'Two-session archive race harness.',
  '{}'::jsonb
);
\echo LEDGER_WRITE_LOCK_HELD
select pg_sleep(5);
rollback;
"@ | Set-Content -LiteralPath $sessionAPath -Encoding utf8

@"
\set ON_ERROR_STOP on
begin;
set local statement_timeout = '10s';
update public.businesses
set archived_at = clock_timestamp()
where id = '$businessUuid';
rollback;
"@ | Set-Content -LiteralPath $sessionBPath -Encoding utf8

try {
  $sessionA = Start-Process -FilePath $psql.Source `
    -ArgumentList @($DatabaseUrl, "-X", "-f", $sessionAPath) `
    -RedirectStandardOutput $sessionAOut `
    -RedirectStandardError $sessionAErr `
    -WindowStyle Hidden `
    -PassThru

  $deadline = [DateTime]::UtcNow.AddSeconds(10)
  do {
    Start-Sleep -Milliseconds 100
    if ($sessionA.HasExited) {
      throw "Write session exited before acquiring its row locks: $(Get-Content -Raw $sessionAErr)"
    }
    $writeOutput = if (Test-Path $sessionAOut) { Get-Content -Raw $sessionAOut } else { "" }
  } until ($writeOutput.Contains("LEDGER_WRITE_LOCK_HELD") -or [DateTime]::UtcNow -ge $deadline)

  if (-not $writeOutput.Contains("LEDGER_WRITE_LOCK_HELD")) {
    throw "Timed out waiting for the write session to acquire the business-first lock."
  }

  $archiveTimer = [System.Diagnostics.Stopwatch]::StartNew()
  $sessionB = Start-Process -FilePath $psql.Source `
    -ArgumentList @($DatabaseUrl, "-X", "-f", $sessionBPath) `
    -RedirectStandardOutput $sessionBOut `
    -RedirectStandardError $sessionBErr `
    -WindowStyle Hidden `
    -PassThru `
    -Wait
  $archiveTimer.Stop()
  $sessionA.WaitForExit()

  if ($sessionA.ExitCode -ne 0) {
    throw "Write session failed: $(Get-Content -Raw $sessionAErr)"
  }
  if ($sessionB.ExitCode -ne 0) {
    throw "Archive session failed: $(Get-Content -Raw $sessionBErr)"
  }
  if ($archiveTimer.Elapsed.TotalSeconds -lt 3.5) {
    throw "Archive UPDATE did not wait for the write transaction's business lock."
  }

  Write-Output "PASS: archive UPDATE waited $([math]::Round($archiveTimer.Elapsed.TotalSeconds, 2)) seconds for the write transaction."
}
finally {
  Get-ChildItem -LiteralPath $fixtureRoot -File -ErrorAction SilentlyContinue |
    Remove-Item -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $fixtureRoot -Force -ErrorAction SilentlyContinue
}
