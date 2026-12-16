$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$folder = Join-Path $PSScriptRoot '..\..\.work\vocals'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$voice.SelectVoice('Microsoft David Desktop')
$i = 0
try {
    foreach ($line in (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'verse.txt'))) {
        foreach ($part in $line.Split('|')) {
            $voice.Rate = 1
            $voice.SetOutputToWaveFile((Join-Path $folder "$i.wav"))
            $voice.Speak($part)
            $voice.SetOutputToNull()
            $i++
        }
    }
} finally { $voice.Dispose() }
Write-Output "Synthesized $i phrases"
