[CmdletBinding()]
param([Parameter(Mandatory)] [string] $Output)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class YercekimiCapture {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int command);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out RECT rect, int size);
}
'@
$null = [YercekimiCapture]::SetProcessDPIAware()
$expected = Join-Path (Join-Path (Split-Path -Parent $PSScriptRoot) 'Release') 'Yerçekimi.exe'
$process = Get-Process -Name 'Yerçekimi','yercekimi' -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne 0 -and $_.Path -eq $expected } | Select-Object -First 1
if (-not $process) { throw 'Release penceresi bulunamadı.' }
$hwnd = $process.MainWindowHandle
$null = [YercekimiCapture]::ShowWindowAsync($hwnd, 9)
$null = [YercekimiCapture]::SetForegroundWindow($hwnd)
Start-Sleep -Milliseconds 600
if ([YercekimiCapture]::GetForegroundWindow() -ne $hwnd) { throw 'Release penceresi ön plana alınamadı.' }
$rect = New-Object YercekimiCapture+RECT
$result = [YercekimiCapture]::DwmGetWindowAttribute($hwnd,9,[ref]$rect,16)
if ($result -ne 0) { throw "Pencere çerçevesi okunamadı ($result)." }
$bitmap = [Drawing.Bitmap]::new(($rect.Right-$rect.Left),($rect.Bottom-$rect.Top))
$graphics = [Drawing.Graphics]::FromImage($bitmap)
try {
    $graphics.CopyFromScreen($rect.Left,$rect.Top,0,0,$bitmap.Size)
    $bitmap.Save($Output,[Drawing.Imaging.ImageFormat]::Png)
} finally {
    $graphics.Dispose()
    $bitmap.Dispose()
}
[PSCustomObject]@{ Output = $Output; Window = $process.MainWindowTitle; ProcessId = $process.Id; Executable = $process.Path }

