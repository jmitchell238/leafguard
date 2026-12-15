param(
  [Parameter(Mandatory = $true)]
  [string] $Source
)

Add-Type -Path "$PSScriptRoot\CutPaint.cs" -ReferencedAssemblies System.Drawing
$out = Join-Path (Split-Path $PSScriptRoot -Parent) 'public\assets\paint'
New-Item -ItemType Directory -Force -Path $out | Out-Null
[CutPaint]::Cut((Join-Path $Source 'grass.jpg'), (Join-Path $out 'grass.png'), 512, $false)
$knock = @(
  'dirt','tree','pond','rock','treehouse','squirrel','porcupine','bear','penguin','bee',
  'berry','blueberry','lime','lemon','bubblegum','shadow','clay','blimp',
  'acorn','quill','honey','snow','confetti','clap'
)
foreach ($name in $knock) {
  $max = 512
  if ($name -in @('acorn','quill','honey','snow','confetti','clap','dirt')) { $max = 256 }
  if ($name -eq 'pond') { $max = 720 }
  $from = Join-Path $Source "$name.jpg"
  if (-not (Test-Path $from)) { throw "missing $from" }
  [CutPaint]::Cut($from, (Join-Path $out "$name.png"), $max, $true)
  Write-Output "cut $name"
}
