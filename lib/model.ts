// Token Radar, model radar-3: a sealed snapshot in, a ranked board out.
//
// The board ranks every protocol that passes the watchlist's own test on the
// ten fields the snapshot carries: it records no token, it is not a wrapped,
// staked or bridged product of a token that already trades, it is not a
// versioned pool and it is not an exchange. The watchlist is the floor, never
// the ceiling: the board also ranks the protocols the house list leaves out,
// and says so on each row. The snapshot does not carry parentProtocol, so the
// house's own reason for leaving a protocol out cannot be reproduced here.
//
// Implied value follows only from the snapshot's own figures:
//
//   implied = tvl_usd x categoryMultiple x growthMultiple x maturityMultiple
//
//   categoryMultiple  the category's multiple of TVL, calibrated on the
//                     snapshot's own token-bearing protocols and shrunk
//                     toward the global median (see calibrate()).
//   growthMultiple    1 + 0.25 x clamp(change_7d, -30, 30) / 100:
//                     a week of +30% is worth 1.075x a flat one; a week of
//                     -30% is worth 0.925x. Missing growth counts as 0%.
//   maturityMultiple  0.8 + 0.2 x min(age_days, 1095) / 1095:
//                     the longer a protocol has run with no token, the more
//                     credible its launch; an unknown listing date counts
//                     365 days. listed_at is the day DefiLlama began
//                     tracking the protocol: its listing date, not a launch.
//
// Nothing is hardcoded by protocol name. The same function scores every row.
// Live-token protocols (a market cap, a CoinGecko id or a symbol on record)
// are never ranked: the dashboard shows them apart, at the market's own
// value, under Live tokens.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** How a row's category multiple was fixed, and from how many comparables. */
export type MultipleSource = 'category' | 'pool' | 'global';

/** The calibration the snapshot yields on this run: every number in it is computed here. */
export interface Calibration {
  /** Median mcap/TVL over the positive-mcap comparables (128 on this snapshot). */
  globalMedian: number;
  /** How many positive-mcap comparables the global median rests on. */
  globalN: number;
  /** The leave-one-out range of the global median (min, max). */
  globalLoo: [number, number];
  /** The comparable pool's shrunk multiple, shared by its categories. */
  poolMultiple: number;
  /** The pool's raw median before shrinkage. */
  poolMedian: number;
  /** How many positive comparables the pool holds. */
  poolN: number;
  /** The leave-one-out range of the pool's shrunk multiple (min, max). */
  poolLoo: [number, number];
  /** Per category: its positive comparables' median, count, shrunk multiple and LOO range. */
  byCategory: Map<string, { median: number; n: number; shrunk: number; loo: [number, number] }>;
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  shrinkStrength: number;
  growthWeight: number;
  growthFloor: number;
  growthCap: number;
  maturityFloor: number;
  maturityRange: number;
  maturityDays: number;
  unknownAgeDays: number;
}

export const MODEL: ModelConstants = {
  shrinkStrength: 6,
  growthWeight: 0.25,
  growthFloor: -30,
  growthCap: 30,
  maturityFloor: 0.8,
  maturityRange: 0.2,
  maturityDays: 1095,
  unknownAgeDays: 365,
};

/** The model's version label: the dashboard names it and the README quotes it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the Live tokens view carries, by market cap. */
export const LIVE_ROWS = 24;

/** The categories whose positive comparables form the shared comparable pool. */
export const POOL_CATEGORIES: readonly string[] = ['Onchain Capital Allocator', 'Yield Aggregator'];

/** The categories that take the pool's multiple instead of their own. */
export const POOL_APPLIES_TO: readonly string[] = ['Risk Curators', 'Onchain Capital Allocator'];

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One of the seven checks behind a row's farm verdict. */
export interface VerdictCheck {
  label: string;
  pass: boolean;
  detail: string;
}

/** A row's farm verdict: FARM it, THIN it out, or SKIP it. */
export type Verdict = 'FARM' | 'THIN' | 'SKIP';

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  on_watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    category_multiple: number;
    multiple_source: MultipleSource;
    multiple_n: number;
    multiple_median: number | null;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
    scenario_lo_usd: number;
    scenario_hi_usd: number;
  };
  verdict: Verdict;
  verdict_checks: VerdictCheck[];
  farm_steps: string[];
}

/** The dashboard's compact view of one row, farm plan and verdict included. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  on_watchlist: boolean;
  category_multiple: number;
  multiple_source: MultipleSource;
  multiple_n: number;
  multiple_median: number | null;
  growth_multiplier: number;
  maturity_multiplier: number;
  scenario_lo_usd: number;
  scenario_hi_usd: number;
  verdict: Verdict;
  verdict_checks: VerdictCheck[];
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard renders, from the snapshot. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  snapshot_size: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  calibration: {
    global_median: number;
    global_n: number;
    global_loo_lo: number;
    global_loo_hi: number;
    pool_multiple: number;
    pool_median: number;
    pool_n: number;
    pool_loo_lo: number;
    pool_loo_hi: number;
  };
  /** Rank sensitivity, recomputed on every run: the Risk Curators multiple at which two rows tie, and the top gap. */
  sensitivity: {
    usdd_gauntlet_tie: number;
    steakhouse_usdd_tie: number;
    top_gap_pct: number;
  };
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list, or null when it is empty. */
function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  return n % 2 === 1 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/**
 * Calibrate the multiples from the snapshot's own token-bearing protocols.
 *
 * Only positive market caps count as comparables: a zero or negative market
 * cap is missing or broken data, not a valuation, and mixing it in drags the
 * medians down. A category's multiple is its own positive median shrunk
 * toward the global median: B = n/(n+6) x m + 6/(n+6) x G, so a category
 * with 3 comparables keeps a third of its own voice, one with 6 keeps half,
 * one with 12 keeps two thirds. A category with fewer than 3 comparables
 * and no declared pool falls back to the global median. The two thin
 * categories that price vaults and risk (Risk Curators, Onchain Capital
 * Allocator) share one declared comparable pool, Onchain Capital Allocator
 * plus Yield Aggregator, because neither has enough comparables of its own
 * and their business is the same job: allocating deposited funds under a
 * risk constraint.
 */
export function calibrate(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const positives = snapshot.protocols.filter(
    (p) => typeof p.mcap_usd === 'number' && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
  const globalRatios = positives.map((p) => p.mcap_usd! / p.tvl_usd);
  const globalMedian = median(globalRatios)!;
  const globalN = globalRatios.length;
  const globalLoo = looRange(globalRatios, (rest) => median(rest)!);

  const byCategory = new Map<string, { median: number; n: number; shrunk: number; loo: [number, number] }>();
  const ratiosByCategory = new Map<string, number[]>();
  for (const p of positives) {
    const key = p.category ?? '';
    const list = ratiosByCategory.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    ratiosByCategory.set(key, list);
  }
  for (const [key, ratios] of ratiosByCategory) {
    const m = median(ratios)!;
    const shrunk = shrink(ratios.length, m, globalMedian, model.shrinkStrength);
    const loo = looRange(ratios, (rest) => shrink(rest.length, median(rest)!, globalMedian, model.shrinkStrength));
    byCategory.set(key, { median: m, n: ratios.length, shrunk, loo });
  }

  const poolRatios = positives
    .filter((p) => p.category !== null && (POOL_CATEGORIES as readonly string[]).includes(p.category))
    .map((p) => p.mcap_usd! / p.tvl_usd);
  const poolMedian = median(poolRatios)!;
  const poolMultiple = shrink(poolRatios.length, poolMedian, globalMedian, model.shrinkStrength);
  const poolLoo = looRange(poolRatios, (rest) => shrink(rest.length, median(rest)!, globalMedian, model.shrinkStrength));

  return { globalMedian, globalN, globalLoo, poolMultiple, poolMedian, poolN: poolRatios.length, poolLoo, byCategory };
}

/** Shrink a category median toward the global median with strength `k`. */
function shrink(n: number, m: number, g: number, k: number): number {
  return (n / (n + k)) * m + (k / (n + k)) * g;
}

/**
 * A leave-one-out range: run `fn` once per sample removed and take the
 * min and max. One sample only ever moves a median a little, so the range
 * is narrow where the calibration is solid and wide where it is not.
 */
function looRange(ratios: number[], fn: (rest: number[]) => number): [number, number] {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < ratios.length; i++) {
    const rest = ratios.filter((_, j) => j !== i);
    if (rest.length === 0) continue;
    const v = fn(rest);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

/** A row's category multiple under the calibration, and how it was fixed. */
export function categoryMultiple(
  category: string | null,
  calib: Calibration,
): { multiple: number; source: MultipleSource; n: number; median: number | null; loo: [number, number] } {
  if (category !== null && (POOL_APPLIES_TO as readonly string[]).includes(category)) {
    return { multiple: calib.poolMultiple, source: 'pool', n: calib.poolN, median: calib.poolMedian, loo: calib.poolLoo };
  }
  const entry = category === null ? undefined : calib.byCategory.get(category);
  if (entry !== undefined && entry.n >= 3) {
    return { multiple: entry.shrunk, source: 'category', n: entry.n, median: entry.median, loo: entry.loo };
  }
  return { multiple: calib.globalMedian, source: 'global', n: entry?.n ?? 0, median: entry?.median ?? null, loo: calib.globalLoo };
}

/** The multipliers and the implied value one protocol gets, with its scenario range. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  calib: Calibration,
  model: ModelConstants = MODEL,
): {
  implied: number;
  multiple: number;
  source: MultipleSource;
  multipleN: number;
  multipleMedian: number | null;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  age: number | null;
  scenarioLo: number;
  scenarioHi: number;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const cm = categoryMultiple(protocol.category, calib);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growthCap, Math.max(model.growthFloor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growthWeight;
  const ageForModel = age ?? model.unknownAgeDays;
  const maturityMult =
    model.maturityFloor + (Math.min(Math.max(ageForModel, 0), model.maturityDays) / model.maturityDays) * model.maturityRange;
  const base = protocol.tvl_usd * growthMult * maturityMult;
  const implied = Math.max(1, Math.round(base * cm.multiple));
  const scenarioLo = Math.max(1, Math.round(base * cm.loo[0]));
  const scenarioHi = Math.max(1, Math.round(base * cm.loo[1]));
  return {
    implied,
    multiple: cm.multiple,
    source: cm.source,
    multipleN: cm.n,
    multipleMedian: cm.median,
    growthPct,
    growthMult,
    maturityMult,
    age,
    scenarioLo,
    scenarioHi,
  };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whole words that mark a wrapped, staked or bridged product of a token that already trades. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Exchange names a protocol name must not begin with. */
const EXCHANGE_PREFIX = /^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)\b/i;

/** Categories that are a product of a token that already trades, not a launch of their own. */
const PRODUCT_CATEGORIES = new Set(['bridge', 'canonical bridge', 'liquid staking', 'liquid restaking', 'restaked btc', 'cex']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, not an exchange,
 * not a versioned pool, and not a wrapped, staked or bridged product of a
 * token that already trades. This is the watchlist's own test, applied to
 * every protocol instead of only the ones above the floor.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category.toLowerCase())) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIX.test(p.name)) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** The second chain a protocol names, or null. */
function secondChainOf(p: SnapshotProtocol): string | null {
  return p.chains.length > 1 ? p.chains[1]! : null;
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's main action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('basis trading') || c.includes('leveraged farm')) return `Put $${capital} into ${name}'s strategy vault on ${chain} and leave it through one full funding cycle.`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Lend $${capital} of USDC on ${name} (${chain}) and leave the deposit earning, without borrowing against it.`;
  if (c.includes('dex')) return `Add $${capital} of liquidity to ${name}'s largest pool on ${chain} as a balanced pair and keep the LP tokens.`;
  if (c.includes('yield aggregator')) return `Put $${capital} into a ${name} vault on ${chain} that spreads it across its strategies and hold the vault shares.`;
  if (c.includes('yield') || c.includes('farm')) return `Deposit $${capital} of USDC into ${name}'s best vault on ${chain} and let the position compound.`;
  if (c.includes('derivative') || c.includes('perpetual')) return `Post $${capital} of USDC as margin on ${name} (${chain}) and open one small hedged trade, then close it inside the week.`;
  if (c.includes('prediction')) return `Fund the wallet with $${capital} and take one small position in a ${name} market on ${chain}.`;
  if (c.includes('rwa')) return `Mint or buy $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it in the farming wallet.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and hold the vault shares for the whole period.`;
  if (c.includes('liquidity manager')) return `Put $${capital} into a ${name} managed liquidity position on ${chain} and let it rebalance for you.`;
  if (c.includes('staking pool')) return `Stake $${capital} of the chain asset through ${name} on ${chain} and keep the staking receipt.`;
  if (c.includes('stable')) return `Mint or hold $${capital} of the stable asset ${name} issues on ${chain}.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy live for the whole period.`;
  if (c.includes('bridge') || c.includes('chain')) return `Bridge $${capital} to ${chain} through ${name} and use the bridged funds once in an app on that chain.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The second action: a mirror on the second chain, or a second product on the first. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const second = secondChainOf(p);
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (second !== null) {
    return `Mirror the position on ${second}: move half the capital there so the wallet is active on two chains ${name} runs on.`;
  }
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow $${Math.max(25, Math.round(capital / 4))} against the deposit and repay it within the same week, so the wallet shows borrowing as well as lending.`;
  if (c.includes('dex')) return `Swap a small amount through the same pool once, so the wallet holds swap history as well as the LP position on ${chain}.`;
  if (c.includes('derivative') || c.includes('perpetual')) return `Place one limit order on ${name} (${chain}) and let it fill, or cancel it after a day, so the wallet shows order activity too.`;
  return `Use ${name}'s app a second way on ${chain} — vote, claim, or stake a small amount — so the wallet shows more than one kind of action.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, TVL,
 * age), never from a hand-written list of names. These are templates, not
 * verified points programs: the snapshot carries no points, eligibility or
 * odds, so no step claims any of them.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  return [
    {
      text: `Open a fresh wallet for this farm only, fund it from an exchange, and keep its seed phrase offline, never in a screenshot or a chat.`,
      cost: 'about $2 of gas for the first transfer',
      time: '10 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: secondActionFor(p, capital, chain),
      cost: `about $${Math.max(2, Math.round(gas / 2))} of gas`,
      time: '10 minutes',
    },
    {
      text: `Do one qualifying action every week for the next ${hold} days — a deposit, a swap, a vote or a claim on ${chain} — so the wallet shows repeat use, not one deposit.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot of the protocol.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Open ${p.name}'s own points or rewards page and confirm the wallet is tracked; claim only from the link the protocol itself publishes, and never pay anyone to claim for you.`,
      cost: 'no fee to check',
      time: '10 minutes',
    },
    {
      text: `Keep a farm log of the wallet, the dates and every transaction hash, then unwind in two steps: withdraw half, wait a day, and withdraw the rest, leaving a little behind for gas.`,
      cost: 'about $4 of gas to unwind',
      time: '5 minutes to log, 2 days to unwind',
    },
  ];
}

/**
 * A row's farm verdict, from seven checks on the snapshot's own fields.
 * The checks double as rug-pull flags: a wild weekly move, a short track
 * record, a single chain and an uncalibrated value are all reasons to put
 * less capital in, not more. FARM at 6-7 passes, THIN at 4-5, SKIP at 0-3.
 * The verdict is a read of the record, never a promise of a token.
 */
export function verdictFor(
  p: SnapshotProtocol,
  v: { implied: number; source: MultipleSource; age: number | null },
  onWatchlist: boolean,
): { verdict: Verdict; checks: VerdictCheck[] } {
  const checks: VerdictCheck[] = [
    {
      label: 'Size at watchlist scale',
      pass: p.tvl_usd >= 50_000_000,
      detail: p.tvl_usd >= 50_000_000 ? `TVL $${(p.tvl_usd / 1e6).toFixed(1)}M is at or above the $50M floor.` : `TVL $${(p.tvl_usd / 1e6).toFixed(1)}M is below the $50M floor.`,
    },
    {
      label: 'Value calibrated, not guessed',
      pass: v.source !== 'global',
      detail:
        v.source === 'category'
          ? 'Its own category has enough comparables for a shrunk multiple.'
          : v.source === 'pool'
            ? 'Its multiple comes from the declared comparable pool.'
            : 'No category calibration: the global median stands in, so the value is the least certain kind.',
    },
    {
      label: 'A year or more of track record',
      pass: v.age !== null && v.age >= 365,
      detail: v.age === null ? 'No listing date on record, so no track record can be shown.' : `Listed ${v.age} days before the snapshot.`,
    },
    {
      label: 'No wild weekly move',
      pass: p.change_7d === null || (p.change_7d >= -30 && p.change_7d <= 30),
      detail:
        p.change_7d === null
          ? 'No weekly change on record; the model assumes 0%.'
          : p.change_7d >= -30 && p.change_7d <= 30
            ? `Weekly change ${p.change_7d.toFixed(2)}% sits inside the model's +-30% band.`
            : `Weekly change ${p.change_7d.toFixed(2)}% is outside the +-30% band: the reading is noisy, not a trend.`,
    },
    {
      label: 'More than one chain',
      pass: p.chains.length >= 2,
      detail: p.chains.length >= 2 ? `Live on ${p.chains.length} chains.` : 'Live on a single chain.',
    },
    {
      label: 'Material launch scale',
      pass: v.implied >= 50_000_000,
      detail: v.implied >= 50_000_000 ? `Implied value $${(v.implied / 1e6).toFixed(1)}M clears $50M.` : `Implied value $${(v.implied / 1e6).toFixed(1)}M is below $50M.`,
    },
    {
      label: 'On the house watchlist',
      pass: onWatchlist,
      detail: onWatchlist ? 'The house screen passed it.' : 'The house list leaves it out; the snapshot does not carry the reason.',
    },
  ];
  const passes = checks.filter((c) => c.pass).length;
  const verdict: Verdict = passes >= 6 ? 'FARM' : passes >= 4 ? 'THIN' : 'SKIP';
  return { verdict, checks };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, calib: Calibration, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const watchlist = new Set(snapshot.watchlist);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug on it is ranked.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // Every other genuine pre-token candidate, at any size: the floor is never
  // the whole board, and a large protocol the list leaves out can outrank
  // most of the list. No top-N cut.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, calib, model);
    const { verdict, checks } = verdictFor(p, v, watchlist.has(p.slug));
    return { p, v, verdict, checks };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    on_watchlist: watchlist.has(s.p.slug),
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      category_multiple: round4(s.v.multiple),
      multiple_source: s.v.source,
      multiple_n: s.v.multipleN,
      multiple_median: s.v.multipleMedian === null ? null : round4(s.v.multipleMedian),
      growth_pct: round4(s.v.growthPct),
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      age_days: s.v.age,
      scenario_lo_usd: s.v.scenarioLo,
      scenario_hi_usd: s.v.scenarioHi,
    },
    verdict: s.verdict,
    verdict_checks: s.checks,
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live tokens view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, farm plan and verdict included. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    on_watchlist: row.on_watchlist,
    category_multiple: row.model.category_multiple,
    multiple_source: row.model.multiple_source,
    multiple_n: row.model.multiple_n,
    multiple_median: row.model.multiple_median,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    scenario_lo_usd: row.model.scenario_lo_usd,
    scenario_hi_usd: row.model.scenario_hi_usd,
    verdict: row.verdict,
    verdict_checks: row.verdict_checks,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const calib = calibrate(snapshot, model);
  const board = buildBoard(snapshot, calib, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  // Rank sensitivity: a Risk Curators row's implied value is TVL x B x growth
  // x maturity, so the B at which it ties a fixed row is that row's implied
  // value divided by the Risk Curators row's TVL x growth x maturity.
  const bySlugBoard = new Map(board.map((r) => [r.slug, r]));
  const usdd = bySlugBoard.get('usdd');
  const gauntlet = bySlugBoard.get('gauntlet');
  const steakhouse = bySlugBoard.get('steakhouse-financial');
  const tie = (rc: BoardRow | undefined, fixed: BoardRow | undefined): number => {
    if (rc === undefined || fixed === undefined) return 0;
    return fixed.implied_value_usd / (rc.tvl_usd * rc.model.growth_multiplier * rc.model.maturity_multiplier);
  };
  const sensitivity = {
    usdd_gauntlet_tie: round4(tie(gauntlet, usdd)),
    steakhouse_usdd_tie: round4(tie(steakhouse, usdd)),
    top_gap_pct: board.length >= 2 ? round4((board[0]!.implied_value_usd / board[1]!.implied_value_usd - 1) * 100) : 0,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    snapshot_size: snapshot.protocols.length,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    calibration: {
      global_median: round4(calib.globalMedian),
      global_n: calib.globalN,
      global_loo_lo: round4(calib.globalLoo[0]),
      global_loo_hi: round4(calib.globalLoo[1]),
      pool_multiple: round4(calib.poolMultiple),
      pool_median: round4(calib.poolMedian),
      pool_n: calib.poolN,
      pool_loo_lo: round4(calib.poolLoo[0]),
      pool_loo_hi: round4(calib.poolLoo[1]),
    },
    sensitivity,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  if (board.length < 100) return `the board holds ${board.length} rows, under the gate's 100`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
