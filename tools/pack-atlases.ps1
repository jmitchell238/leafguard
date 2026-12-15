Add-Type -Path "$PSScriptRoot\PackAtlases.cs" -ReferencedAssemblies System.Drawing
$repo = Split-Path $PSScriptRoot -Parent
[PackAtlases]::PackAll($repo)
