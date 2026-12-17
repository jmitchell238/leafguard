Add-Type -Path "$PSScriptRoot\PackAtlases.cs" -ReferencedAssemblies System.Drawing
$repo = Split-Path $PSScriptRoot -Parent
# Optional atlas names limit what is repacked, e.g.: tools\pack-atlases.ps1 kit_autumn kit_pond kit_snow
[PackAtlases]::PackAll($repo, [string[]]$args)
