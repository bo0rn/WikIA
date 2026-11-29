[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http

$projectRoot = Split-Path -Parent $PSScriptRoot
$dataPath = Join-Path $projectRoot 'docs\noticias-brasileiras\data\noticias.json'
$feedSections = @(
    'ultimasnoticias',
    'geral',
    'educacao',
    'economia',
    'saude',
    'justica',
    'politica',
    'cultura',
    'meio-ambiente'
)
$feeds = @()

foreach ($section in $feedSections) {
    $feeds += [pscustomobject]@{
        Source = 'Agência Brasil / EBC'
        Url = "https://agenciabrasil.ebc.com.br/rss/$section/feed.xml"
        AllowedDomain = 'agenciabrasil.ebc.com.br'
        BlockedDomains = @()
        Encoding = $null
    }
}

$feeds += @(
    [pscustomobject]@{
        Source = 'G1'
        Url = 'https://g1.globo.com/rss/g1/'
        AllowedDomain = 'g1.globo.com'
        BlockedDomains = @()
        Encoding = $null
    },
    [pscustomobject]@{
        Source = 'G1'
        Url = 'https://g1.globo.com/rss/g1/tecnologia/'
        AllowedDomain = 'g1.globo.com'
        BlockedDomains = @()
        Encoding = $null
    },
    [pscustomobject]@{
        Source = 'UOL'
        Url = 'https://rss.uol.com.br/feed/noticias.xml'
        AllowedDomain = 'uol.com.br'
        BlockedDomains = @('folha.uol.com.br')
        Encoding = 'windows-1252'
    },
    [pscustomobject]@{
        Source = 'UOL'
        Url = 'https://rss.tecnologia.uol.com.br/ultnot/index.xml'
        AllowedDomain = 'uol.com.br'
        BlockedDomains = @('folha.uol.com.br')
        Encoding = 'windows-1252'
    },
    [pscustomobject]@{
        Source = 'Folha de S.Paulo'
        Url = 'https://feeds.folha.uol.com.br/emcimadahora/rss091.xml'
        AllowedDomain = 'folha.uol.com.br'
        BlockedDomains = @()
        Encoding = 'windows-1252'
    },
    [pscustomobject]@{
        Source = 'Folha de S.Paulo'
        Url = 'https://feeds.folha.uol.com.br/tec/rss091.xml'
        AllowedDomain = 'folha.uol.com.br'
        BlockedDomains = @()
        Encoding = 'windows-1252'
    }
)

$aiTerms = @(
    'inteligencia artificial',
    'ia generativa',
    'machine learning',
    'aprendizado de maquina',
    'deep learning',
    'rede neural',
    'redes neurais',
    'chatgpt',
    'gemini',
    'modelo de linguagem'
)
$now = [DateTimeOffset]::UtcNow
$cutoff = $now.AddDays(-365)
$articlesByUrl = @{}
$failedFeeds = [System.Collections.Generic.List[string]]::new()
$successfulFeedCount = 0

function Normalize-Headline {
    param([string]$Text)

    $normalized = $Text.Normalize([System.Text.NormalizationForm]::FormD) -replace '\p{Mn}', ''
    return $normalized.ToLowerInvariant()
}

function Get-NodeText {
    param(
        [System.Xml.XmlNode]$Node,
        [string]$LocalName
    )

    $child = $Node.SelectSingleNode("./*[local-name()='$LocalName']")
    if ($child) {
        return $child.InnerText.Trim()
    }
    return ''
}

function Convert-FeedDate {
    param([string]$Value)

    if ([string]::IsNullOrWhiteSpace($Value)) {
        return $null
    }

    $normalized = $Value.Trim() -replace '^(Seg|Ter|Qua|Qui|Sex|Sáb|Sab|Dom),?\s+', ''
    try {
        return [DateTimeOffset]::Parse(
            $normalized,
            [System.Globalization.CultureInfo]::InvariantCulture,
            [System.Globalization.DateTimeStyles]::AssumeUniversal
        ).ToUniversalTime()
    } catch {
        return $null
    }
}

function Test-IsAIRelated {
    param([string]$Title)

    $normalized = Normalize-Headline $Title
    foreach ($term in $aiTerms) {
        if ($normalized.Contains($term)) {
            return $true
        }
    }
    return $normalized -match '(^|[^a-z0-9])ia([^a-z0-9]|$)'
}

function Get-SafeArticleUrl {
    param(
        [string]$Value,
        [pscustomobject]$Feed
    )

    try {
        $uri = [System.Uri]$Value.Trim()
        if ($Feed.Source -eq 'Folha de S.Paulo' -and $uri.Host -eq 'redir.folha.com.br') {
            $marker = $Value.LastIndexOf('*')
            if ($marker -ge 0) {
                $uri = [System.Uri]$Value.Substring($marker + 1)
            }
        }

        $hostName = $uri.Host.ToLowerInvariant()
        $allowedHost = $hostName -eq $Feed.AllowedDomain -or
            $hostName.EndsWith(".$($Feed.AllowedDomain)")
        $blockedHost = $false
        foreach ($domain in $Feed.BlockedDomains) {
            if ($hostName -eq $domain -or $hostName.EndsWith(".$domain")) {
                $blockedHost = $true
                break
            }
        }

        if ($uri.Scheme -ne 'https' -or -not $allowedHost -or $blockedHost) {
            return ''
        }
        return $uri.AbsoluteUri
    } catch {
        return ''
    }
}

function Get-Signature {
    param([object[]]$Items)

    return (($Items | Sort-Object url | ForEach-Object {
        '{0}|{1}|{2}|{3}' -f $_.url, $_.title, $_.source, $_.publishedAt
    }) -join "`n")
}

if (Test-Path $dataPath) {
    $existingData = Get-Content -LiteralPath $dataPath -Raw | ConvertFrom-Json
    foreach ($item in $existingData.items) {
        $publishedAt = 0L
        try {
            $publishedAt = [long]$item.publishedAt
        } catch {
            continue
        }
        $published = [DateTimeOffset]::FromUnixTimeMilliseconds($publishedAt)
        if ($published -lt $cutoff -or $published -gt $now) {
            continue
        }

        $source = [string]$item.source
        $feed = $feeds | Where-Object { $_.Source -eq $source } | Select-Object -First 1
        if (-not $feed) {
            continue
        }
        $title = [string]$item.title
        $url = Get-SafeArticleUrl ([string]$item.url) $feed
        if ($title -and $url -and (Test-IsAIRelated $title)) {
            $articlesByUrl[$url] = [ordered]@{
                title = $title
                url = $url
                source = $source
                publishedAt = $publishedAt
            }
        }
    }
}

$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
$client = [System.Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(45)

try {
    foreach ($feed in $feeds) {
        $response = $null
        try {
            $response = $client.GetAsync($feed.Url).GetAwaiter().GetResult()
            if (-not $response.IsSuccessStatusCode) {
                throw "HTTP $([int]$response.StatusCode)"
            }

            $bytes = $response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
            if ($bytes.Length -gt 5000000) {
                throw 'RSS feed exceeded the 5 MB limit.'
            }

            $encodingName = $feed.Encoding
            if (-not $encodingName) {
                $encodingName = $response.Content.Headers.ContentType.CharSet
            }
            if ([string]::IsNullOrWhiteSpace($encodingName)) {
                $encodingName = 'utf-8'
            }
            $encodingName = $encodingName.Trim('"')
            $xmlText = [System.Text.Encoding]::GetEncoding($encodingName).GetString($bytes)

            $settings = [System.Xml.XmlReaderSettings]::new()
            $settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
            $settings.XmlResolver = $null
            $stringReader = [System.IO.StringReader]::new($xmlText)
            $xmlReader = [System.Xml.XmlReader]::Create($stringReader, $settings)
            $xml = [System.Xml.XmlDocument]::new()
            $xml.XmlResolver = $null
            $xml.Load($xmlReader)
            $xmlReader.Dispose()
            $stringReader.Dispose()
            $successfulFeedCount++

            foreach ($item in $xml.SelectNodes("//*[local-name()='item']")) {
                $title = Get-NodeText $item 'title'
                $url = Get-SafeArticleUrl (Get-NodeText $item 'link') $feed
                $dateText = Get-NodeText $item 'pubDate'
                if (-not $dateText) {
                    $dateText = Get-NodeText $item 'date'
                }
                $published = Convert-FeedDate $dateText

                if (-not $title -or -not $url -or -not $published) {
                    continue
                }
                if ($published -lt $cutoff -or $published -gt $now -or -not (Test-IsAIRelated $title)) {
                    continue
                }

                $articlesByUrl[$url] = [ordered]@{
                    title = $title
                    url = $url
                    source = $feed.Source
                    publishedAt = $published.ToUnixTimeMilliseconds()
                }
            }
        } catch {
            $failedFeeds.Add("$($feed.Source): $($feed.Url)")
            Write-Warning "Could not read RSS feed $($feed.Url): $($_.Exception.Message)"
        } finally {
            if ($response) {
                $response.Dispose()
            }
        }
    }
} finally {
    $client.Dispose()
}

if ($successfulFeedCount -eq 0) {
    throw 'All RSS feeds failed; keeping the existing news snapshot unchanged.'
}

$items = @($articlesByUrl.Values | Sort-Object -Property publishedAt -Descending)
$failedFeedNames = @($failedFeeds | Sort-Object -Unique)
$oldSignature = ''
$oldFailures = @()
if ($existingData) {
    $oldSignature = Get-Signature @($existingData.items)
    $oldFailures = @($existingData.failedFeeds | Sort-Object -Unique)
}
$newSignature = Get-Signature $items

if ($existingData -and $oldSignature -eq $newSignature -and
    (($oldFailures -join "`n") -eq ($failedFeedNames -join "`n"))) {
    Write-Host "No headline changes. Keeping the existing snapshot at $dataPath"
    exit 0
}

$snapshot = [ordered]@{
    updatedAt = $now.ToString('o')
    failedFeeds = $failedFeedNames
    items = $items
}
$json = ConvertTo-Json -InputObject $snapshot -Depth 6
[System.IO.Directory]::CreateDirectory((Split-Path -Parent $dataPath)) | Out-Null
[System.IO.File]::WriteAllText(
    $dataPath,
    "$json`n",
    [System.Text.UTF8Encoding]::new($false)
)
Write-Host "Wrote $($items.Count) headlines from $successfulFeedCount successful feeds."
