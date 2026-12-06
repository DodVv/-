# 一条命令编译鸿蒙端：找 DevEco → 设 DEVECO_SDK_HOME → ohpm install → hvigorw assembleHap
#
# 用法：npm run build:harmony        （等价于 pwsh -File scripts/build-harmony.ps1）
# 可选：$env:DEVECO_HOME 显式指定 DevEco Studio 安装目录（含 tools/、sdk/）
#
# 产物：harmony-app/entry/build/default/outputs/default/entry-default-unsigned.hap
# 注意：未配置 signingConfigs，产出的是 unsigned HAP，可直接装到模拟器；真机需要 DevEco 自动签名。

$ErrorActionPreference = 'Stop'

function Find-DevEco {
    if ($env:DEVECO_HOME -and (Test-Path (Join-Path $env:DEVECO_HOME 'tools\hvigor\bin\hvigorw.bat'))) {
        return (Resolve-Path $env:DEVECO_HOME).Path
    }
    # 从 PATH 里的 ohpm 反推（ohpm 在 <DevEco>\tools\ohpm\bin\ohpm.bat）
    $ohpm = Get-Command ohpm -ErrorAction SilentlyContinue
    if ($ohpm) {
        $root = Resolve-Path (Join-Path (Split-Path (Split-Path (Split-Path $ohpm.Source -Parent) -Parent) -Parent) '.') -ErrorAction SilentlyContinue
        if ($root -and (Test-Path (Join-Path $root 'tools\hvigor\bin\hvigorw.bat'))) { return $root.Path }
    }
    $candidates = @(
        'D:\huawei\DevEco Studio',
        'C:\Program Files\Huawei\DevEco Studio',
        (Join-Path $env:LOCALAPPDATA 'Huawei\DevEco Studio')
    )
    foreach ($c in $candidates) {
        if (Test-Path (Join-Path $c 'tools\hvigor\bin\hvigorw.bat')) { return $c }
    }
    return $null
}

$devEco = Find-DevEco
if (-not $devEco) {
    Write-Host '[build:harmony] 找不到 DevEco Studio 安装目录。' -ForegroundColor Red
    Write-Host '  设一个 $env:DEVECO_HOME 指过去即可，例如：'
    Write-Host '  $env:DEVECO_HOME = "D:\huawei\DevEco Studio"'
    exit 1
}

$hvigorw = Join-Path $devEco 'tools\hvigor\bin\hvigorw.bat'
$ohpm    = Join-Path $devEco 'tools\ohpm\bin\ohpm.bat'
$env:DEVECO_SDK_HOME = Join-Path $devEco 'sdk'

$appRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..\harmony-app')
Write-Host "[build:harmony] DevEco   : $devEco"
Write-Host "[build:harmony] SDK home : $env:DEVECO_SDK_HOME"
Write-Host "[build:harmony] 工程     : $appRoot"

Push-Location $appRoot
try {
    Write-Host '[build:harmony] ohpm install ...'
    & $ohpm install
    if ($LASTEXITCODE -ne 0) { throw "ohpm install 失败（exit $LASTEXITCODE）" }

    Write-Host '[build:harmony] hvigorw assembleHap ...'
    & $hvigorw --mode module -p module=entry@default assembleHap --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "hvigorw assembleHap 失败（exit $LASTEXITCODE）" }
}
finally {
    Pop-Location
}

$hap = Get-ChildItem (Join-Path $appRoot 'entry\build') -Recurse -Filter '*.hap' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $hap) { Write-Host '[build:harmony] 构建报告成功，但没找到 .hap' -ForegroundColor Red; exit 1 }

Write-Host ''
Write-Host ("[build:harmony] 产物: {0} ({1:N0} KB)" -f $hap.FullName, ($hap.Length / 1KB)) -ForegroundColor Green
