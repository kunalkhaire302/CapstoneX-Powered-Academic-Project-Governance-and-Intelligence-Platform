param([ValidateSet('demo','staging')][string]$Mode='demo')
$ErrorActionPreference='Stop'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Compose is required.' }
function Get-LoopbackPort {
    $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
    $listener.Start()
    try { return $listener.LocalEndpoint.Port } finally { $listener.Stop() }
}
function New-Secret { return [Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N') }
$instance=[Guid]::NewGuid().ToString('N').Substring(0,12)
$project="capstonex-$Mode-$instance"
$env:WORKSPACE_DB="${Mode}_$instance"
$env:WORKSPACE_DB_PASSWORD=New-Secret
$env:WORKSPACE_ACCESS_SECRET=New-Secret
$env:WORKSPACE_REFRESH_SECRET=New-Secret
$env:WORKSPACE_METRICS_TOKEN=New-Secret
$env:WORKSPACE_LOGIN_PASSWORD=New-Secret
$env:WORKSPACE_WEB_PORT=Get-LoopbackPort
do { $env:WORKSPACE_API_PORT=Get-LoopbackPort } while ($env:WORKSPACE_API_PORT -eq $env:WORKSPACE_WEB_PORT)
$compose=@('compose','-p',$project,'-f',(Join-Path $PSScriptRoot 'compose.workspace.yml'))
if($Mode -eq 'demo'){ $compose+=@('--profile','demo') }
& docker @compose up --build -d
if($LASTEXITCODE -ne 0){throw 'Workspace startup failed.'}
if($Mode -eq 'demo'){
    $container= & docker @compose ps -aq provision
    if(!$container -or (& docker wait $container) -ne '0'){throw 'Demo provisioning failed.'}
}
Write-Host "Workspace $project at http://localhost:$env:WORKSPACE_WEB_PORT"
if($Mode -eq 'demo'){Write-Host "Accounts: admin@example.org, mentor@example.org, student@example.org"; Write-Host "Workspace sign-in password: $env:WORKSPACE_LOGIN_PASSWORD"}
Write-Host "Stop the workspace containers from PowerShell with: docker ps -q --filter label=com.docker.compose.project=$project | ForEach-Object { docker stop `$_ }"
