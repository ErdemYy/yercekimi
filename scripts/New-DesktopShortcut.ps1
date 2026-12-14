[CmdletBinding()]
param([switch] $Launch)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$release = Join-Path $root 'Release'
$exe = (Resolve-Path -LiteralPath (Join-Path $release 'Yerçekimi.exe')).ProviderPath
$ico = (Resolve-Path -LiteralPath (Join-Path $release 'Yerçekimi.ico')).ProviderPath
$desktop = [Environment]::GetFolderPath([Environment+SpecialFolder]::DesktopDirectory)
if ([string]::IsNullOrWhiteSpace($desktop) -or -not (Test-Path -LiteralPath $desktop -PathType Container)) {
    throw 'Windows masaüstü klasörü erişilebilir değil.'
}
$linkPath = Join-Path $desktop 'Yerçekimi.lnk'
$shell = New-Object -ComObject WScript.Shell
if (Test-Path -LiteralPath $linkPath) {
    $existing = $shell.CreateShortcut($linkPath)
    if ($existing.TargetPath -and $existing.TargetPath -ne $exe) {
        throw "Aynı adı taşıyan başka bir kısayol var: $linkPath"
    }
}
$link = $shell.CreateShortcut($linkPath)
$link.TargetPath = $exe
$link.WorkingDirectory = $release
$link.IconLocation = "$ico,0"
$link.Description = 'Yerçekimi — Kendi evrenini oluştur.'
$link.WindowStyle = 1
$link.Save()
$verified = $shell.CreateShortcut($linkPath)
if ($verified.TargetPath -ne $exe -or $verified.WorkingDirectory -ne $release -or
    $verified.IconLocation -ne "$ico,0" -or -not (Test-Path -LiteralPath $linkPath -PathType Leaf)) {
    throw 'Masaüstü kısayolu doğrulanamadı.'
}
[PSCustomObject]@{
    Shortcut = $linkPath
    Target = $verified.TargetPath
    WorkingDirectory = $verified.WorkingDirectory
    Icon = $verified.IconLocation
    Description = $verified.Description
}
if ($Launch) { Start-Process -FilePath $linkPath -WindowStyle Normal }

