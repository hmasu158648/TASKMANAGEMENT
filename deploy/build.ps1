# PC で、バックエンド(jar)と画面(dist)をビルドして、deploy/out/ にまとめる。
# 実行: PowerShell で、リポジトリの直下から  .\deploy\build.ps1
# (EC2 はメモリ 1GB で、ビルドには足りないため、ビルドは PC で行う)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$out  = Join-Path $PSScriptRoot 'out'

# 前回の成果物を消して、作り直す(deploy/out は、この場所だけを対象にする)
if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Path $out | Out-Null

Write-Host '== バックエンドをビルド(bootJar) =='
Push-Location (Join-Path $root 'backend')
try {
    .\gradlew.bat bootJar
    if ($LASTEXITCODE -ne 0) { throw 'bootJar に失敗しました' }
} finally { Pop-Location }

# build/libs には、実行できる jar と、*-plain.jar(部品だけ。使わない)ができる。plain ではない方を選ぶ
$jar = Get-ChildItem (Join-Path $root 'backend\build\libs') -Filter '*.jar' |
    Where-Object { $_.Name -notlike '*-plain.jar' } | Select-Object -First 1
if (-not $jar) { throw 'jar が見つかりません' }
Copy-Item $jar.FullName (Join-Path $out 'app.jar')

Write-Host '== 画面をビルド(npm run build) =='
Push-Location (Join-Path $root 'frontend')
try {
    # 部品(node_modules)が無いときだけ導入する(動いている開発サーバーを、壊さないため)
    if (-not (Test-Path 'node_modules')) {
        npm ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci に失敗しました' }
    }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'npm run build に失敗しました' }
} finally { Pop-Location }
Copy-Item -Recurse (Join-Path $root 'frontend\dist') (Join-Path $out 'frontend')

# EC2 で実行するスクリプトも、一緒にまとめる
Copy-Item (Join-Path $PSScriptRoot 'remote-install.sh') $out
Copy-Item (Join-Path $PSScriptRoot 'remote-setup.sh') $out

Write-Host ''
Write-Host "完了: $out"
Get-ChildItem $out | Select-Object Name, Length | Format-Table -AutoSize
