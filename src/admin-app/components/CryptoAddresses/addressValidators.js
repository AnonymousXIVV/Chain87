// Lightweight per-asset deposit address validators used by the admin
// Crypto Address Book. They are intentionally permissive at the edges
// (we accept any matching prefix + length range) — the goal is to catch
// obvious typos before the entry hits the database, not to perform full
// chain-level verification.
//
// Each validator returns:
//   { ok: true,  reason: null }                       // looks valid
//   { ok: false, reason: 'human-readable reason' }    // probably wrong
//
// For tickers we don't have a rule for, we accept anything length 20+.

const BASE58_RE  = /^[1-9A-HJ-NP-Za-km-z]+$/;
const HEX40_RE   = /^0x[a-fA-F0-9]{40}$/;

function ok()                 { return { ok: true,  reason: null }; }
function bad(reason)          { return { ok: false, reason }; }

const RULES = {
  BTC: (a) => {
    if (/^bc1[a-z0-9]{8,87}$/.test(a))           return ok();          // bech32
    if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(a)) return ok();      // legacy / P2SH
    return bad('Not a valid BTC address (expect bc1…, 1…, or 3…).');
  },

  ETH:   (a) => HEX40_RE.test(a) ? ok() : bad('Not a valid ETH address (expect 0x + 40 hex chars).'),
  USDT:  (a) => HEX40_RE.test(a) ? ok() : bad('USDT address (ERC-20) must be 0x + 40 hex chars.'),
  USDC:  (a) => HEX40_RE.test(a) ? ok() : bad('USDC address (ERC-20) must be 0x + 40 hex chars.'),
  MATIC: (a) => HEX40_RE.test(a) ? ok() : bad('MATIC address must be 0x + 40 hex chars.'),
  UNI:   (a) => HEX40_RE.test(a) ? ok() : bad('UNI address must be 0x + 40 hex chars.'),
  LINK:  (a) => HEX40_RE.test(a) ? ok() : bad('LINK address must be 0x + 40 hex chars.'),
  SHIB:  (a) => HEX40_RE.test(a) ? ok() : bad('SHIB address must be 0x + 40 hex chars.'),

  AVAX: (a) => {
    if (HEX40_RE.test(a))                            return ok();      // C-Chain
    if (/^X-avax1[a-z0-9]{38,}$/.test(a))            return ok();      // X-Chain
    return bad('AVAX address: 0x… (C-Chain) or X-avax1… (X-Chain).');
  },

  BNB: (a) => {
    if (/^bnb1[a-z0-9]{38}$/.test(a))                return ok();      // BEP-2
    if (HEX40_RE.test(a))                            return ok();      // BEP-20
    return bad('BNB address: bnb1… (BEP-2) or 0x… (BEP-20).');
  },

  SOL: (a) => (a.length >= 32 && a.length <= 44 && BASE58_RE.test(a))
    ? ok()
    : bad('Not a valid SOL address (32–44 base58 chars).'),

  XRP: (a) => /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(a)
    ? ok()
    : bad('Not a valid XRP address (expect r…).'),

  ADA: (a) => (/^addr1[a-z0-9]{50,98}$/.test(a) || /^DdzFF[a-zA-Z0-9]{50,}$/.test(a))
    ? ok()
    : bad('Not a valid ADA address (expect addr1… or DdzFF…).'),

  DOGE: (a) => /^D[5-9A-HJ-NP-U][1-9A-HJ-NP-Za-km-z]{32}$/.test(a)
    ? ok()
    : bad('Not a valid DOGE address (expect D…).'),

  LTC: (a) => {
    if (/^ltc1[a-z0-9]{8,87}$/.test(a))              return ok();
    if (/^[LM3][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(a)) return ok();
    return bad('Not a valid LTC address (expect ltc1…, L…, or M…).');
  },

  BCH: (a) => {
    if (/^(bitcoincash:)?[qp][a-z0-9]{41}$/.test(a)) return ok();
    if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(a)) return ok();      // legacy
    return bad('Not a valid BCH address (cashaddr or legacy).');
  },

  DOT: (a) => (a.length >= 46 && a.length <= 48 && BASE58_RE.test(a))
    ? ok()
    : bad('Not a valid DOT address (~47 base58 chars).'),

  XLM: (a) => /^G[A-Z2-7]{55}$/.test(a)
    ? ok()
    : bad('Not a valid XLM address (expect G + 55 base32 chars).'),

  TRX: (a) => /^T[a-zA-Z0-9]{33}$/.test(a)
    ? ok()
    : bad('Not a valid TRX address (expect T + 33 chars).'),
};

/**
 * Validate `address` against the rules for `ticker`. Empty input returns
 * `ok: true` so optional fields don't show a red error before the user has
 * even typed anything — call sites that require non-empty input check that
 * separately.
 */
export function validateAddress(ticker, address) {
  const trimmed = (address || '').trim();
  if (trimmed === '') return ok();

  const rule = RULES[(ticker || '').toUpperCase()];
  if (rule) return rule(trimmed);

  // Unknown ticker — accept anything that looks address-shaped.
  return trimmed.length >= 20
    ? ok()
    : bad('Address looks too short to be valid.');
}

export function isAddressValid(ticker, address) {
  return validateAddress(ticker, address).ok;
}
