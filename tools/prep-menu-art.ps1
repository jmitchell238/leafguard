param([string]$Source)
Add-Type -Path @("$PSScriptRoot\CutPaint.cs", "$PSScriptRoot\PrepMenuArt.cs") -ReferencedAssemblies System.Drawing
$repo = Split-Path $PSScriptRoot -Parent
if (-not $Source) { $Source = Join-Path $repo "art\ui" }
[PrepMenuArt]::Run($repo, $Source)
python "$PSScriptRoot\optimize-menu-art.py"
