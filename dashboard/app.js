// Token Radar dashboard: renders window.RADAR with no network and no fetch.
// Board, detail drawer, Live tokens view and the methodology numbers all
// come from the same data.js the program wrote, so the page and the board
// can never disagree. ?slug=<slug> opens a detail, ?category=<name> filters,
// ?view=live opens the Live tokens view: the three screenshots use these.

const D = window.RADAR;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

/** $313.60M, $2.75B, $48,200. */
function money(n) {
  if (n === null || n === undefined) return '—';
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${Math.round(n).toLocaleString('en-US')}`;
  return `$${n}`;
}
function pct(n) {
  if (n === null || n === undefined) return '—';
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
}
function age(n) {
  if (n === null || n === undefined) return '—';
  if (n >= 365) return `${(n / 365).toFixed(1)}y`;
  return `${n}d`;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function verdictBadge(v) {
  return `<span class="badge ${v.toLowerCase()}">${v}</span>`;
}

/* ---- header ---- */
$('asof').textContent = D.as_of;
$('srccount').textContent = `${D.snapshot_size} protocols in the snapshot`;
const topRow = D.rows[0];
$('topverdict').innerHTML = topRow
  ? `Top of the board<br><b>${esc(topRow.name)}</b> — ${money(topRow.implied_value_usd)} implied<br>Verdict ${verdictBadge(topRow.verdict)} · ${D.board_size} rows · ${D.watchlist_size}/${D.watchlist_size} watchlist`
  : 'No rows.';

/* ---- KPIs ---- */
const counts = { FARM: 0, THIN: 0, SKIP: 0 };
for (const r of D.rows) counts[r.verdict]++;
$('kpis').innerHTML = [
  ['Rows ranked', String(D.board_size), `${D.watchlist_size} watchlist + ${D.early_size} early`],
  ['Watchlist covered', `${D.watchlist_size}/${D.watchlist_size}`, 'every slug on the house list'],
  ['Top implied value', money(topRow ? topRow.implied_value_usd : 0), topRow ? esc(topRow.name) : ''],
  ['Global median multiple', `${D.calibration.global_median}×`, `${D.calibration.global_n} positive comparables`],
  ['Pool multiple', `${D.calibration.pool_multiple}×`, `Risk Curators + Onchain Capital Allocator, n=${D.calibration.pool_n}`],
  ['Verdicts', `${counts.FARM} FARM`, `${counts.THIN} THIN · ${counts.SKIP} SKIP`],
].map(([k, v, s]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');

/* ---- methodology numbers, filled from the same run ---- */
const fill = {
  global_n: String(D.calibration.global_n),
  global_median: D.calibration.global_median.toFixed(4),
  pool_n: String(D.calibration.pool_n),
  pool_median: D.calibration.pool_median.toFixed(4),
  pool_multiple: D.calibration.pool_multiple.toFixed(4),
  pool_loo_lo: D.calibration.pool_loo_lo.toFixed(4),
  pool_loo_hi: D.calibration.pool_loo_hi.toFixed(4),
  tie_usdd_gauntlet: D.sensitivity.usdd_gauntlet_tie.toFixed(4),
  tie_steakhouse_usdd: D.sensitivity.steakhouse_usdd_tie.toFixed(4),
  top_gap: D.sensitivity.top_gap_pct.toFixed(1),
};
document.querySelectorAll('[data-fill]').forEach((el) => {
  const v = fill[el.getAttribute('data-fill')];
  if (v !== undefined) el.textContent = v;
});

/* ---- filters ---- */
const cats = [...new Set(D.rows.map((r) => r.category).filter(Boolean))].sort();
const chains = [...new Set(D.rows.flatMap((r) => r.chains))].sort();
for (const c of cats) $('cat').insertAdjacentHTML('beforeend', `<option>${esc(c)}</option>`);
for (const c of chains) $('chain').insertAdjacentHTML('beforeend', `<option>${esc(c)}</option>`);

const vparam = params.get('view');
let view = vparam === 'live' ? 'live' : vparam === 'watchlist' ? 'watchlist' : 'board';
function currentRows() {
  const q = $('q').value.trim().toLowerCase();
  const cat = $('cat').value;
  const chain = $('chain').value;
  const verdict = $('verdict').value;
  const wl = $('wlonly').checked;
  let rows = D.rows.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.slug.includes(q)) &&
    (!cat || r.category === cat) &&
    (!chain || r.chains.includes(chain)) &&
    (!verdict || r.verdict === verdict) &&
    (!wl || r.on_watchlist),
  );
  const sort = $('sort').value;
  const by = {
    rank: (a, b) => a.rank - b.rank,
    value: (a, b) => b.implied_value_usd - a.implied_value_usd,
    tvl: (a, b) => b.tvl_usd - a.tvl_usd,
    growth: (a, b) => (b.change_7d ?? 0) - (a.change_7d ?? 0),
    age: (a, b) => (b.age_days ?? -1) - (a.age_days ?? -1),
  }[sort];
  return rows.sort(by);
}

function rowHtml(r) {
  const flag = r.on_watchlist ? '<span class="wl">watchlist</span>' : '<span class="flag">⚠ Extended — not on watchlist</span>';
  return `<tr data-slug="${esc(r.slug)}"${r.on_watchlist ? '' : ' class="ext"'}>
    <td>${r.rank}</td>
    <td><span class="name">${esc(r.name)}</span>${flag}<br><span class="sub">${esc(r.slug)}</span></td>
    <td>${verdictBadge(r.verdict)}</td>
    <td>${esc(r.category ?? '—')}</td>
    <td>${r.chains.slice(0, 3).map(esc).join(', ')}${r.chains.length > 3 ? ` +${r.chains.length - 3}` : ''}</td>
    <td class="num">${money(r.tvl_usd)}</td>
    <td class="num">${pct(r.change_7d)}</td>
    <td class="num">${age(r.age_days)}</td>
    <td class="num"><b>${money(r.implied_value_usd)}</b></td>
    <td class="num">${money(r.scenario_lo_usd)} – ${money(r.scenario_hi_usd)}</td>
  </tr>`;
}

function render() {
  const live = view === 'live';
  const wl = view === 'watchlist';
  $('board').hidden = live;
  $('livetable').hidden = !live;
  $('view-board').classList.toggle('on', view === 'board');
  $('view-watchlist').classList.toggle('on', wl);
  $('view-live').classList.toggle('on', live);
  if (live) {
    $('liverows').innerHTML = D.live.map((p) => `<tr>
      <td><span class="name">${esc(p.name)}</span><br><span class="sub">${esc(p.slug)}</span></td>
      <td>${esc(p.category ?? '—')}</td><td>${p.chains.slice(0, 3).map(esc).join(', ')}</td>
      <td class="num">${money(p.tvl_usd)}</td><td class="num">${money(p.mcap_usd)}</td><td class="num">${pct(p.change_7d)}</td>
    </tr>`).join('');
    $('count').textContent = `${D.live.length} live-token protocols, by market cap.`;
    return;
  }
  const rows = currentRows().filter((r) => !wl || r.on_watchlist);
  $('rows').innerHTML = rows.map(rowHtml).join('');
  $('count').textContent = wl
    ? `${rows.length} of ${D.watchlist_size} watchlist rows shown, in rank order.`
    : `${rows.length} of ${D.board_size} rows shown.`;
}

/* ---- detail drawer ---- */
function multipleNote(r) {
  if (r.multiple_source === 'category') return `Own category: ${r.multiple_n} comparables, raw median ${r.multiple_median}×, shrunk to ${r.category_multiple}×.`;
  if (r.multiple_source === 'pool') return `Comparable pool: ${r.multiple_n} comparables, raw median ${r.multiple_median}×, shrunk to ${r.category_multiple}×.`;
  return `Global fallback: its category has ${r.multiple_n} comparable${r.multiple_n === 1 ? '' : 's'}, so the global median ${r.category_multiple}× stands in.`;
}
function openDetail(slug) {
  const r = D.rows.find((x) => x.slug === slug);
  if (!r) return;
  const d = $('detail');
  d.innerHTML = `<button class="close" id="closex">Close ×</button>
    <h2>${esc(r.name)}</h2>
    <p class="meta">#${r.rank} · ${esc(r.category ?? 'uncategorised')} · ${r.chains.map(esc).join(', ') || 'no chain listed'} · ${r.on_watchlist ? 'on the house watchlist' : 'not on the house watchlist — the snapshot does not carry the exclusion reason'}</p>
    <p>Verdict ${verdictBadge(r.verdict)} · Implied value <b>${money(r.implied_value_usd)}</b> · Scenario range ${money(r.scenario_lo_usd)} – ${money(r.scenario_hi_usd)}</p>
    <h3>How the value is built</h3>
    <table class="math">
      <tr><td>TVL</td><td>${money(r.tvl_usd)}</td></tr>
      <tr><td>Category multiple</td><td>${r.category_multiple}×</td></tr>
      <tr><td>Growth ×${r.growth_multiplier}</td><td>${pct(r.change_7d)} weekly</td></tr>
      <tr><td>Maturity ×${r.maturity_multiplier}</td><td>${r.age_days === null ? 'listing date unknown (365d assumed)' : `${r.age_days} days listed`}</td></tr>
      <tr class="total"><td>Implied circulating market cap</td><td>${money(r.implied_value_usd)}</td></tr>
      <tr><td>Scenario range (leave-one-out)</td><td>${money(r.scenario_lo_usd)} – ${money(r.scenario_hi_usd)}</td></tr>
    </table>
    <p class="note">${multipleNote(r)} The scenario range re-runs the multiple with each comparable left out in turn: a min–max across those scenarios, not a confidence interval.</p>
    <h3>Farm verdict — seven checks</h3>
    <ul class="checks">${r.verdict_checks.map((c) => `<li><span class="${c.pass ? 'ok' : 'no'}">${c.pass ? '✓' : '✗'}</span> ${esc(c.label)}<span class="why">${esc(c.detail)}</span></li>`).join('')}</ul>
    <h3>Farm plan — seven steps</h3>
    <ol class="steps">${r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <h3>Snapshot record</h3>
    <dl class="raw">
      <dt>Slug</dt><dd>${esc(r.slug)}</dd>
      <dt>Listed</dt><dd>${r.listed_at ? `${r.listed_at} (listing date)` : 'not on record'}</dd>
      <dt>Token</dt><dd>none on record (no market cap, no CoinGecko id, no symbol) — that is what the snapshot carries, not proof it has none</dd>
      <dt>TVL / weekly change</dt><dd>${money(r.tvl_usd)} / ${pct(r.change_7d)}</dd>
    </dl>`;
  d.hidden = false;
  $('closex').addEventListener('click', () => { d.hidden = true; });
  d.scrollTop = 0;
}
$('rows').addEventListener('click', (e) => {
  const tr = e.target.closest('tr[data-slug]');
  if (tr) openDetail(tr.getAttribute('data-slug'));
});

/* ---- controls ---- */
for (const id of ['q', 'cat', 'chain', 'verdict', 'wlonly', 'sort']) {
  $(id).addEventListener('input', render);
}
$('view-board').addEventListener('click', () => { view = 'board'; render(); });
$('view-watchlist').addEventListener('click', () => { view = 'watchlist'; render(); });
$('view-live').addEventListener('click', () => { view = 'live'; render(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('detail').hidden = true; });

/* ---- deep links for the screenshots ---- */
if (params.get('category')) $('cat').value = params.get('category');
render();
if (params.get('slug')) openDetail(params.get('slug'));
