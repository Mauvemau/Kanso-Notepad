# Regenerate the compact reference from KANJIDIC2. Only readings and English meanings are retained.
$ErrorActionPreference = 'Stop'
$sourceUrl = 'https://www.edrdg.org/kanjidic/kanjidic2.xml.gz'
$downloadPath = Join-Path ([IO.Path]::GetTempPath()) 'kanso-kanjidic2.xml.gz'
Invoke-WebRequest -Uri $sourceUrl -OutFile $downloadPath
$compressed = [IO.File]::ReadAllBytes($downloadPath)
$memory = [IO.MemoryStream]::new([byte[]]$compressed)
$gzip = [IO.Compression.GzipStream]::new($memory, [IO.Compression.CompressionMode]::Decompress)
$reader = [IO.StreamReader]::new($gzip)
$xml = $reader.ReadToEnd()
$reader.Dispose()
# The reference uses no entities. Strip the inline schema before parsing the data.
$xml = [regex]::Replace($xml, '<!DOCTYPE[\s\S]*?\]>', '')
$document = [Xml.XmlDocument]::new()
$document.XmlResolver = $null
$document.LoadXml($xml)
$entries = foreach ($item in $document.kanjidic2.character) {
    $readings = $item.SelectNodes('./reading_meaning/rmgroup/reading')
    @{
        character = [string]$item.literal
        on = @($readings | Where-Object r_type -EQ 'ja_on' | ForEach-Object InnerText)
        kun = @($readings | Where-Object r_type -EQ 'ja_kun' | ForEach-Object InnerText)
        names = @($item.SelectNodes('./reading_meaning/nanori') | ForEach-Object InnerText)
        meanings = @($item.SelectNodes('./reading_meaning/rmgroup/meaning[not(@m_lang)]') | ForEach-Object InnerText)
        frequency = $(if ($item.misc.freq) { [int]$item.misc.freq } else { 99999 })
    }
}
$payload = @{
    source = $sourceUrl
    copyright = 'KANJIDIC2 © Electronic Dictionary Research and Development Group'
    license = 'https://creativecommons.org/licenses/by-sa/4.0/'
    date = [string]$document.kanjidic2.header.date_of_creation
    sourceSha256 = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([byte[]]$compressed)).ToLowerInvariant()
    entries = @($entries | Sort-Object frequency, character)
}
$destination = Join-Path $PSScriptRoot '../public/dictionary/kanjidic.json'
$payload | ConvertTo-Json -Depth 8 -Compress | Set-Content -LiteralPath $destination -Encoding utf8
Write-Output "Wrote $($entries.Count) kanji."
