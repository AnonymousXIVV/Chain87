<?php
declare(strict_types=1);

/**
 * GET /api/market/crypto?ids=bitcoin,ethereum,solana,...
 *
 * Server-side proxy for live crypto prices via CryptoCompare (free tier,
 * no API key required for basic price data). Results are cached for 3s
 * to stay well within rate limits.
 *
 * Accepts CoinGecko-style coin IDs (bitcoin, ethereum, binancecoin, …)
 * and maps them to tickers internally so the frontend contract is unchanged.
 *
 * 200: { coins: [ { id, symbol, name, current_price,
 *                   price_change_percentage_24h } ], cached_at, source }
 * 400: missing/invalid ids
 * 502: upstream failure with no cached fallback
 */

// Map CoinGecko IDs → uppercase ticker symbols for CryptoCompare.
const COINGECKO_TO_TICKER = [
    'bitcoin'          => 'BTC',
    'ethereum'         => 'ETH',
    'binancecoin'      => 'BNB',
    'solana'           => 'SOL',
    'ripple'           => 'XRP',
    'cardano'          => 'ADA',
    'dogecoin'         => 'DOGE',
    'avalanche-2'      => 'AVAX',
    'polkadot'         => 'DOT',
    'chainlink'        => 'LINK',
    'matic-network'    => 'MATIC',
    'litecoin'         => 'LTC',
    'tether'           => 'USDT',
    'usd-coin'         => 'USDC',
    'uniswap'          => 'UNI',
    'cosmos'           => 'ATOM',
    'tron'             => 'TRX',
    'shiba-inu'        => 'SHIB',
    'the-open-network' => 'TON',
    'bitcoin-cash'     => 'BCH',
];

$ids = trim((string)($_GET['ids'] ?? ''));
if ($ids === '') {
    ciq_error('bad_request', 'ids query param is required (comma-separated CoinGecko ids)', 400);
}
if (!preg_match('/^[a-z0-9,\-]{1,512}$/', $ids)) {
    ciq_error('bad_request', 'ids contains invalid characters', 400);
}

$idList     = array_values(array_unique(array_filter(array_map('trim', explode(',', $ids)))));
sort($idList);
$normalised = implode(',', $idList);

// Build ticker list — skip unknowns gracefully.
$tickerMap = []; // ticker => coingecko_id
foreach ($idList as $cgId) {
    $ticker = COINGECKO_TO_TICKER[$cgId] ?? null;
    if ($ticker !== null) {
        $tickerMap[$ticker] = $cgId;
    }
}

$cacheDir  = CIQ_STORAGE . '/cache';
$cacheKey  = substr(sha1($normalised), 0, 16);
$cacheFile = $cacheDir . '/crypto_' . $cacheKey . '.json';
$cacheTtl   = 3; // seconds — allows ~20 client polls/min to refresh UI
$forceFresh = ($_GET['fresh'] ?? '') === '1';

if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0775, true);
}

if (!$forceFresh && is_file($cacheFile) && (time() - filemtime($cacheFile)) < $cacheTtl) {
    $cached = @file_get_contents($cacheFile);
    if ($cached !== false) {
        header('Content-Type: application/json');
        header('X-Cache: HIT');
        echo $cached;
        return;
    }
}

if (empty($tickerMap)) {
    // No recognised tickers — return empty coins list (don't error).
    $out = ['coins' => [], 'source' => 'cryptocompare', 'cached_at' => gmdate('Y-m-d\TH:i:s\Z')];
    header('Content-Type: application/json');
    echo json_encode($out);
    return;
}

$fsyms = implode(',', array_keys($tickerMap));
$url   = 'https://min-api.cryptocompare.com/data/pricemultifull?fsyms='
       . rawurlencode($fsyms) . '&tsyms=USD';

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT        => 8,
    CURLOPT_CONNECTTIMEOUT => 4,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_HTTPHEADER     => [
        'Accept: application/json',
        'User-Agent: ChainIQ/1.0 (+server)',
    ],
]);
$raw  = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($raw === false || $code >= 400) {
    if (is_file($cacheFile)) {
        $stale = @file_get_contents($cacheFile);
        if ($stale !== false) {
            header('Content-Type: application/json');
            header('X-Cache: STALE');
            echo $stale;
            return;
        }
    }
    ciq_error('bad_gateway', 'CryptoCompare upstream unavailable', 502);
}

$payload = json_decode($raw, true);
if (!isset($payload['RAW']) || !is_array($payload['RAW'])) {
    if (is_file($cacheFile)) {
        $stale = @file_get_contents($cacheFile);
        if ($stale !== false) {
            header('Content-Type: application/json');
            header('X-Cache: STALE');
            echo $stale;
            return;
        }
    }
    ciq_error('bad_gateway', 'CryptoCompare returned malformed payload', 502);
}

$coins = [];
foreach ($payload['RAW'] as $ticker => $currencies) {
    $usd    = $currencies['USD'] ?? null;
    if (!$usd) continue;
    $cgId   = $tickerMap[$ticker] ?? strtolower($ticker);
    $coins[] = [
        'id'                          => $cgId,
        'symbol'                      => $ticker,
        'name'                        => $usd['FROMSYMBOL'] ?? $ticker,
        'current_price'               => isset($usd['PRICE'])         ? (float)$usd['PRICE']         : null,
        'price_change_percentage_24h' => isset($usd['CHANGEPCT24HOUR']) ? (float)$usd['CHANGEPCT24HOUR'] : null,
        'market_cap'                  => isset($usd['MKTCAP'])        ? (float)$usd['MKTCAP']        : null,
        'total_volume'                => isset($usd['TOTALVOLUME24HTO']) ? (float)$usd['TOTALVOLUME24HTO'] : null,
        'image'                       => null,
    ];
}

$out = [
    'coins'     => $coins,
    'source'    => 'cryptocompare',
    'cached_at' => gmdate('Y-m-d\TH:i:s\Z'),
];

@file_put_contents($cacheFile, json_encode($out));

header('Content-Type: application/json');
header('X-Cache: MISS');
echo json_encode($out);
