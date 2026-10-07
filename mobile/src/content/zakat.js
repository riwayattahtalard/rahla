// Zakat on wealth (zakāt al-māl): pure arithmetic, unit-tested. The app
// states the assumptions on screen; it is an estimate, not a fatwa.
//
// - 2.5% of the net zakatable wealth, owed when it reaches the nisab and has
//   been held for a full lunar year (ḥawl).
// - Nisab: 85 g of gold or 595 g of silver, at the price the user enters
//   (scholars differ on which to use: silver gives the lower threshold).
// - Net wealth = cash + gold & silver + investments + trade goods + money
//   owed to you (that you expect back) − debts due now.

export const RATE = 0.025;
export const NISAB_GRAMS = { gold: 85, silver: 595 };
export const ASSET_KEYS = ['cash', 'gold', 'silver', 'investments', 'business', 'receivables'];

/**
 * What the user typed → a number: "1 234,50", "1.234,50", "1,234.50" and
 * "1234.5" all read 1234.5; anything unreadable (or negative) → 0.
 */
export function parseAmount(text) {
  let s = String(text ?? '').replace(/[\s\u00a0\u202f']/g, '');
  if (!s) return 0;
  const comma = s.lastIndexOf(',');
  const dot = s.lastIndexOf('.');
  if (comma !== -1 && dot !== -1) {
    // Both: the last one separates the decimals.
    s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (comma !== -1) {
    // "1,234,567" groups thousands; "12,5" has decimals.
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if ((s.match(/\./g) || []).length > 1) {
    s = s.replace(/\./g, ''); // "1.234.567"
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * { assets: { cash, gold, … } (amounts), debts, goldPrice, silverPrice (per
 * gram), basis: 'gold' | 'silver' } →
 * { total, net, nisab (null without a price), reached, due }.
 */
export function computeZakat({ assets = {}, debts = 0, goldPrice = 0, silverPrice = 0, basis = 'gold' }) {
  const total = ASSET_KEYS.reduce((sum, k) => sum + (Number(assets[k]) || 0), 0);
  const net = Math.max(0, total - (Number(debts) || 0));
  const price = basis === 'silver' ? silverPrice : goldPrice;
  const nisab = price > 0 ? NISAB_GRAMS[basis] * price : null;
  const reached = nisab !== null && net > 0 && net >= nisab;
  return { total, net, nisab, reached, due: reached ? round2(net * RATE) : 0 };
}

const round2 = (n) => Math.round(n * 100) / 100;
