<?php
declare(strict_types=1);

/**
 * GET /api/market/tradfi
 *
 * Returns a curated list of traditional-finance assets (stocks, commodities,
 * forex) with live prices, used by the dashboard market table when the user
 * has the "trades" feature enabled.
 *
 * Symbols are fetched in a single batch from Yahoo Finance's public quote
 * endpoint and cached on disk for 60 seconds.
 *
 * 200: { assets: [ { id, asset, ticker, category, icon, price, change, balance } ],
 *        cached_at, source }
 * 502: upstream unavailable AND no cached fallback
 */

$catalog = [
    // ------- Stocks (logos via Parqet — reliable, no API key needed) -------
    ['id' => 'stk-aapl',  'symbol' => 'AAPL',  'asset' => 'Apple',              'ticker' => 'AAPL',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/AAPL'],
    ['id' => 'stk-msft',  'symbol' => 'MSFT',  'asset' => 'Microsoft',          'ticker' => 'MSFT',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/MSFT'],
    ['id' => 'stk-nvda',  'symbol' => 'NVDA',  'asset' => 'NVIDIA',             'ticker' => 'NVDA',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/NVDA'],
    ['id' => 'stk-googl', 'symbol' => 'GOOGL', 'asset' => 'Alphabet',           'ticker' => 'GOOGL', 'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/GOOGL'],
    ['id' => 'stk-amzn',  'symbol' => 'AMZN',  'asset' => 'Amazon',             'ticker' => 'AMZN',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/AMZN'],
    ['id' => 'stk-tsla',  'symbol' => 'TSLA',  'asset' => 'Tesla',              'ticker' => 'TSLA',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/TSLA'],
    ['id' => 'stk-meta',  'symbol' => 'META',  'asset' => 'Meta',               'ticker' => 'META',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/META'],
    ['id' => 'stk-nflx',  'symbol' => 'NFLX',  'asset' => 'Netflix',            'ticker' => 'NFLX',  'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/NFLX'],
    ['id' => 'stk-jpm',   'symbol' => 'JPM',   'asset' => 'JPMorgan Chase',     'ticker' => 'JPM',   'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/JPM'],
    ['id' => 'stk-brkb',  'symbol' => 'BRK-B', 'asset' => 'Berkshire Hathaway', 'ticker' => 'BRK-B', 'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/BRK-B'],
    ['id' => 'stk-ko',    'symbol' => 'KO',    'asset' => 'Coca-Cola',          'ticker' => 'KO',    'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/KO'],
    ['id' => 'stk-nke',   'symbol' => 'NKE',   'asset' => 'Nike',               'ticker' => 'NKE',   'category' => 'stocks', 'icon' => 'https://assets.parqet.com/logos/symbol/NKE'],

    // ------- Commodities (Wikipedia Commons thumbnails) -------
    ['id' => 'com-gold',   'symbol' => 'GC=F', 'asset' => 'Gold',          'ticker' => 'XAU',  'category' => 'commodities', 'icon' => 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Gold-crystals.jpg/64px-Gold-crystals.jpg'],
    ['id' => 'com-silver', 'symbol' => 'SI=F', 'asset' => 'Silver',        'ticker' => 'XAG',  'category' => 'commodities', 'icon' => 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Silver_crystal.jpg/64px-Silver_crystal.jpg'],
    ['id' => 'com-oil',    'symbol' => 'CL=F', 'asset' => 'Crude Oil',     'ticker' => 'OIL',  'category' => 'commodities', 'icon' => 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Oil_well_alberta.jpg/64px-Oil_well_alberta.jpg'],
    ['id' => 'com-natgas', 'symbol' => 'NG=F', 'asset' => 'Natural Gas',   'ticker' => 'NG',   'category' => 'commodities', 'icon' => 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Gas_flame.jpg/64px-Gas_flame.jpg'],
    ['id' => 'com-copper', 'symbol' => 'HG=F', 'asset' => 'Copper',        'ticker' => 'HG',   'category' => 'commodities', 'icon' => 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Puresample_copper.jpg/64px-Puresample_copper.jpg'],

    // ------- Forex (base-currency country flags via flagcdn.com) -------
    ['id' => 'fx-eurusd', 'symbol' => 'EURUSD=X', 'asset' => 'Euro / US Dollar',          'ticker' => 'EUR/USD', 'category' => 'forex', 'icon' => 'https://flagcdn.com/w40/eu.png'],
    ['id' => 'fx-gbpusd', 'symbol' => 'GBPUSD=X', 'asset' => 'British Pound / US Dollar', 'ticker' => 'GBP/USD', 'category' => 'forex', 'icon' => 'https://flagcdn.com/w40/gb.png'],
    ['id' => 'fx-usdjpy', 'symbol' => 'JPY=X',    'asset' => 'US Dollar / Japanese Yen',  'ticker' => 'USD/JPY', 'category' => 'forex', 'icon' => 'https://flagcdn.com/w40/jp.png'],
    ['id' => 'fx-audusd', 'symbol' => 'AUDUSD=X', 'asset' => 'Australian Dollar / USD',   'ticker' => 'AUD/USD', 'category' => 'forex', 'icon' => 'https://flagcdn.com/w40/au.png'],
    ['id' => 'fx-usdcad', 'symbol' => 'CAD=X',    'asset' => 'US Dollar / Canadian Dollar','ticker' => 'USD/CAD', 'category' => 'forex', 'icon' => 'https://flagcdn.com/w40/ca.png'],
];

$cacheDir  = CIQ_STORAGE . '/cache';
$cacheFile = $cacheDir . '/tradfi_v1.json';
$cacheTtl  = 20; // seconds — balance freshness vs Yahoo rate limits

if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0775, true);
}

$serveCached = function () use ($cacheFile) {
    $cached = @file_get_contents($cacheFile);
    if ($cached !== false) {
        header('Content-Type: application/json');
        header('X-Cache: HIT');
        echo $cached;
        return true;
    }
    return false;
};

if (is_file($cacheFile) && (time() - filemtime($cacheFile)) < $cacheTtl) {
    if ($serveCached()) return;
}

// Yahoo's v7/quote endpoint now requires session cookies, so we batch the
// per-symbol v8/chart endpoint in parallel with curl_multi instead.
$mh = curl_multi_init();
$handles = [];
foreach ($catalog as $i => $entry) {
    $url = 'https://query1.finance.yahoo.com/v8/finance/chart/' . rawurlencode($entry['symbol'])
         . '?interval=1d&range=8d';
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 6,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_HTTPHEADER     => [
            'Accept: application/json',
            'User-Agent: Mozilla/5.0 (compatible; ChainIQ/1.0)',
        ],
    ]);
    curl_multi_add_handle($mh, $ch);
    $handles[$i] = $ch;
}

$running = null;
do {
    curl_multi_exec($mh, $running);
    if ($running) curl_multi_select($mh, 0.1);
} while ($running > 0);

$assets = [];
$gotAny = false;
foreach ($catalog as $i => $entry) {
    $ch    = $handles[$i];
    $body  = curl_multi_getcontent($ch);
    $code  = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_multi_remove_handle($mh, $ch);
    curl_close($ch);

    $price     = 0;
    $change    = 0;
    $sparkline = [];
    if ($body !== false && $code < 400) {
        $data   = json_decode($body, true);
        $result = $data['chart']['result'][0] ?? null;
        if ($result) {
            $meta  = $result['meta'] ?? [];
            $price = isset($meta['regularMarketPrice']) ? (float)$meta['regularMarketPrice'] : 0;
            $prev  = isset($meta['chartPreviousClose']) ? (float)$meta['chartPreviousClose'] : 0;
            if ($prev > 0 && $price > 0) {
                $change = (($price - $prev) / $prev) * 100;
                $gotAny = true;
            }
            // Extract daily closes for the 7-day sparkline.
            $closes = $result['indicators']['quote'][0]['close'] ?? [];
            $valid  = array_values(array_filter($closes, fn($v) => $v !== null && is_numeric($v)));
            // Keep last 7 data points; append current price as final point.
            $sparkline = array_slice($valid, -6);
            if ($price > 0) $sparkline[] = $price;
            $sparkline = array_values(array_map('floatval', $sparkline));
        }
    }

    $assets[] = [
        'id'        => $entry['id'],
        'asset'     => $entry['asset'],
        'ticker'    => $entry['ticker'],
        'category'  => $entry['category'],
        'icon'      => $entry['icon'],
        'price'     => $price,
        'change'    => $change,
        'balance'   => 0,
        'sparkline' => $sparkline,
    ];
}
curl_multi_close($mh);

if (!$gotAny && is_file($cacheFile)) {
    $cached = @file_get_contents($cacheFile);
    if ($cached !== false) {
        header('Content-Type: application/json');
        header('X-Cache: STALE');
        echo $cached;
        return;
    }
}

$out = [
    'assets'    => $assets,
    'source'    => 'yahoo',
    'cached_at' => gmdate('Y-m-d\TH:i:s\Z'),
];

@file_put_contents($cacheFile, json_encode($out));

header('Content-Type: application/json');
header('X-Cache: MISS');
echo json_encode($out);
