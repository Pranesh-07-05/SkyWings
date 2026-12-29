// ==================== HELPERS ====================
const charts = {};
function destroyChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }
const fmt = n => '₹' + n.toLocaleString('en-IN');
const fmtL = n => '₹' + (n/1e5).toFixed(1) + ' L';
const fmtCr = n => '₹' + (n/1e7).toFixed(2) + ' Cr';

// Aggregate helpers
function sumBy(arr, key) { return arr.reduce((s, r) => s + r[key], 0); }
function avgBy(arr, key) { return arr.length ? sumBy(arr, key) / arr.length : 0; }
function groupBy(arr, key) {
  const m = {};
  arr.forEach(r => { const k = r[key]; if (!m[k]) m[k] = []; m[k].push(r); });
  return m;
}

// Chart.js global defaults for the dark theme
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(148, 163, 184, 0.08)';
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";

// ==================== COMPUTE KPIs ====================
const TOTAL_REV = sumBy(BOOKINGS, 'revenue');
const TOTAL_BOOKINGS = BOOKINGS.length;
const TOTAL_DESTINATIONS = new Set(BOOKINGS.map(b => b.destination)).size;
const AVG_RATING = avgBy(BOOKINGS, 'rating');

// ==================== NAVIGATION ====================
let currentScene = 1;
const totalScenes = 5;
const PAGE_TITLES = {
  dashboard: 'BI Suite — Home', q1: 'Q1 — Package Revenue Report',
  q2: 'Q2 — Top Destinations', q3: 'Q3 — Monthly Revenue Trends',
  q4: 'Q4 — Exploration: Age Group Analysis', q5: 'Q5 — Executive Dashboard',
  q6: 'Q6 — Annual Business Review Story',
};

function toggleSidebar(forceState) {
  const sb = document.getElementById('sidebar');
  const bd = document.getElementById('sidebarBackdrop');
  if (!sb) return;
  const open = typeof forceState === 'boolean' ? forceState : !sb.classList.contains('open');
  sb.classList.toggle('open', open);
  if (bd) bd.classList.toggle('open', open);
}

function showPage(id, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  if (el) el.classList.add('active');
  document.getElementById('page-title').textContent = PAGE_TITLES[id] || id;
  toggleSidebar(false);

  // Smooth scroll to top
  document.querySelector('.pages-container').scrollTo({ top: 0, behavior: 'smooth' });

  if (id === 'q1') initQ1();
  if (id === 'q2') initQ2();
  if (id === 'q3') initQ3('bar');
  if (id === 'q4') { initQ4Bar(); initQ4Heatmap(); initQ4Findings(); }
  if (id === 'q5') initDashboard();
  if (id === 'q6') { initStoryCharts(); buildDots(); }
}

// ==================== Q1 — Package Revenue Report ====================
function filterQ1() {
  const city = document.getElementById('cityPrompt').value;
  const filtered = city === 'all' ? BOOKINGS : BOOKINGS.filter(b => b.branchCity === city);
  const grouped = {};
  filtered.forEach(r => {
    const key = r.package + '|' + r.branchCity;
    if (!grouped[key]) grouped[key] = { package: r.package, city: r.branchCity, bookings: 0, revenue: 0 };
    grouped[key].bookings++; grouped[key].revenue += r.revenue;
  });
  const tbody = document.getElementById('q1-tbody');
  tbody.innerHTML = '';
  let totalB = 0, totalR = 0;
  Object.values(grouped).sort((a,b) => a.package.localeCompare(b.package) || a.city.localeCompare(b.city)).forEach((row, idx) => {
    const avg = Math.round(row.revenue / row.bookings);
    const tr = document.createElement('tr');
    tr.style.animationDelay = (idx * 30) + 'ms';
    tr.className = 'animate-row';
    tr.innerHTML = `<td><strong>${row.package}</strong></td><td>${row.city}</td><td>${row.bookings}</td><td>${fmtL(row.revenue)}</td><td>${fmt(avg)}</td>`;
    tbody.appendChild(tr);
    totalB += row.bookings; totalR += row.revenue;
  });
  document.getElementById('q1-total-bookings').innerHTML = `<strong>${totalB.toLocaleString()}</strong>`;
  document.getElementById('q1-total-revenue').innerHTML = `<strong>${fmtL(totalR)}</strong>`;
}
function initQ1() { filterQ1(); }

// ==================== Q2 — Top 10 Destinations ====================
function initQ2() {
  const destMap = groupBy(BOOKINGS, 'destination');
  const destArr = Object.entries(destMap).map(([name, rows]) => ({
    name, revenue: sumBy(rows, 'revenue'), bookings: rows.length, rating: +(avgBy(rows, 'rating').toFixed(1))
  })).sort((a,b) => b.revenue - a.revenue).slice(0, 10);

  const tbody = document.getElementById('q2-tbody');
  tbody.innerHTML = '';
  destArr.forEach((d, i) => {
    let cls = '', status = '';
    if (d.revenue > 500000) { cls = 'cond-green'; status = '🟢 High'; }
    else if (d.revenue >= 200000) { cls = 'cond-amber'; status = '🟡 Moderate'; }
    else { cls = 'cond-red'; status = '🔴 Attention'; }
    const tr = document.createElement('tr');
    tr.className = 'animate-row';
    tr.style.animationDelay = (i * 50) + 'ms';
    tr.innerHTML = `<td>${i+1}</td><td><strong>${d.name}</strong></td><td class="${cls}">${fmtL(d.revenue)}</td><td>${d.bookings}</td><td>⭐ ${d.rating}</td><td class="${cls}">${status}</td>`;
    tbody.appendChild(tr);
  });
}

// ==================== Q3 — Monthly Revenue Trends ====================
let currentChartType = 'bar';

function getMonthlyRevenue() {
  const monthly = new Array(12).fill(0);
  BOOKINGS.forEach(b => { const m = new Date(b.bookingDate).getMonth(); monthly[m] += b.revenue; });
  return monthly;
}

// Gradient helper for charts
function createGradient(ctx, color1, color2, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height || 300);
  grad.addColorStop(0, color1);
  grad.addColorStop(1, color2);
  return grad;
}

function initQ3(type) {
  destroyChart('q3');
  const canvas = document.getElementById('q3-chart');
  const ctx = canvas.getContext('2d');
  const monthlyRev = getMonthlyRevenue();
  const data = monthlyRev.map(v => +(v/1e5).toFixed(1));

  const commonOpts = {
    responsive: true, maintainAspectRatio: false,
    animation: { duration: 800, easing: 'easeOutQuart' },
    plugins: {
      legend: { labels: { color: '#94a3b8', font: { family: "'Inter', sans-serif", size: 12 } } },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        titleColor: '#f8fafc',
        bodyColor: '#94a3b8',
        borderColor: 'rgba(59, 130, 246, 0.3)',
        borderWidth: 1,
        cornerRadius: 10,
        padding: 12,
        callbacks: { label: ctx => '₹' + ctx.parsed.y + ' L' }
      }
    },
  };

  if (type === 'pie') {
    charts['q3'] = new Chart(ctx, { type: 'doughnut',
      data: { labels: MONTHS, datasets: [{ data, backgroundColor: MONTHS.map((_,i) => `hsl(${200 + i*12},75%,55%)`), borderWidth: 2, borderColor: '#0f172a', hoverOffset: 12 }] },
      options: { ...commonOpts, cutout: '58%' } });
  } else {
    const bgColors = type === 'bar'
      ? MONTHS.map((_,i) => `hsla(${210+i*4},80%,60%,0.8)`)
      : createGradient(ctx, 'rgba(59, 130, 246, 0.2)', 'rgba(59, 130, 246, 0.01)', 380);

    charts['q3'] = new Chart(ctx, { type,
      data: { labels: MONTHS, datasets: [{ label: 'Monthly Revenue (₹ Lakhs)', data,
        backgroundColor: bgColors,
        borderColor: '#3b82f6', borderWidth: 2.5, fill: type==='line', tension: 0.4,
        pointBackgroundColor: '#3b82f6', pointBorderColor: '#0f172a', pointBorderWidth: 2, pointRadius: 5, pointHoverRadius: 8,
        borderRadius: type==='bar' ? 8 : 0 }] },
      options: { ...commonOpts, scales: {
        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.06)' } },
        y: { ticks: { color: '#94a3b8', callback: v => '₹'+v+'L' }, grid: { color: 'rgba(148,163,184,0.06)' } } } } });
  }
  currentChartType = type;

  // Update summary strip
  const monthlyArr = getMonthlyRevenue();
  const peakIdx = monthlyArr.indexOf(Math.max(...monthlyArr));
  const lowIdx = monthlyArr.indexOf(Math.min(...monthlyArr.filter(v => v > 0)) || Math.min(...monthlyArr));
  const totalRev = monthlyArr.reduce((a,b)=>a+b,0);
  const avgBookingVal = Math.round(totalRev / BOOKINGS.length);
  const els = document.querySelectorAll('#page-q3 .summary-value');
  if (els.length >= 4) {
    els[0].textContent = fmtL(totalRev);
    els[1].textContent = fmt(avgBookingVal);
    els[2].textContent = MONTHS[peakIdx];
    els[3].textContent = MONTHS[lowIdx];
  }
}

function setChartType(type) {
  document.querySelectorAll('#page-q3 .btn-chart').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-' + type).classList.add('active');
  initQ3(type);
}

// ==================== Q4 — Exploration ====================
let currentSeason = 'both';

function initQ4Bar() {
  destroyChart('q4-bar');
  const ctx = document.getElementById('q4-bar-chart').getContext('2d');
  const datasets = [];
  if (currentSeason !== 'offpeak') {
    const peakData = AGE_GROUPS.map(ag => sumBy(BOOKINGS.filter(b => b.ageGroup === ag && b.season === 'Peak'), 'revenue') / 1e5);
    datasets.push({ label: '🌟 Peak Season', data: peakData, backgroundColor: 'rgba(59, 130, 246, 0.8)', borderRadius: 6, hoverBackgroundColor: 'rgba(59, 130, 246, 1)' });
  }
  if (currentSeason !== 'peak') {
    const offData = AGE_GROUPS.map(ag => sumBy(BOOKINGS.filter(b => b.ageGroup === ag && b.season === 'Off-Peak'), 'revenue') / 1e5);
    datasets.push({ label: '🌙 Off-Peak', data: offData, backgroundColor: 'rgba(20, 184, 166, 0.7)', borderRadius: 6, hoverBackgroundColor: 'rgba(20, 184, 166, 1)' });
  }
  charts['q4-bar'] = new Chart(ctx, { type: 'bar', data: { labels: AGE_GROUPS, datasets },
    options: { responsive: true, maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: { labels: { color: '#94a3b8', padding: 16 } },
        tooltip: { backgroundColor: 'rgba(15, 23, 42, 0.95)', borderColor: 'rgba(59, 130, 246, 0.3)', borderWidth: 1, cornerRadius: 10, padding: 12 }
      },
      scales: { x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.06)' } },
        y: { ticks: { color: '#94a3b8', callback: v => '₹'+v+'L' }, grid: { color: 'rgba(148,163,184,0.06)' } } } } });
}

function initQ4Heatmap() {
  destroyChart('q4-heat');
  const ctx = document.getElementById('q4-heatmap').getContext('2d');
  const pkgTypes = PACKAGE_TYPES;
  const colors = ['rgba(139, 92, 246, 0.8)', 'rgba(59, 130, 246, 0.8)', 'rgba(249, 115, 22, 0.8)'];
  const hoverColors = ['rgba(139, 92, 246, 1)', 'rgba(59, 130, 246, 1)', 'rgba(249, 115, 22, 1)'];
  const datasets = pkgTypes.map((pkg, pi) => {
    const data = AGE_GROUPS.map(ag => {
      const total = BOOKINGS.filter(b => b.ageGroup === ag).length;
      const pkgCount = BOOKINGS.filter(b => b.ageGroup === ag && b.package === pkg).length;
      return total ? Math.round(pkgCount / total * 100) : 0;
    });
    return { label: pkg, data, backgroundColor: colors[pi % 3], hoverBackgroundColor: hoverColors[pi % 3], borderRadius: 4 };
  });
  charts['q4-heat'] = new Chart(ctx, { type: 'bar', data: { labels: AGE_GROUPS, datasets },
    options: { responsive: true, maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: { labels: { color: '#94a3b8', font: { size: 11 }, padding: 14 } },
        tooltip: { backgroundColor: 'rgba(15, 23, 42, 0.95)', borderColor: 'rgba(59, 130, 246, 0.3)', borderWidth: 1, cornerRadius: 10, padding: 12, callbacks: { label: c => c.dataset.label + ': ' + c.parsed.y + '%' } }
      },
      scales: { x: { stacked: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.06)' } },
        y: { stacked: true, ticks: { color: '#94a3b8', callback: v => v+'%' }, grid: { color: 'rgba(148,163,184,0.06)' }, max: 100 } } } });
}

function initQ4Findings() {
  const ageRevs = AGE_GROUPS.map(ag => ({ ag, rev: sumBy(BOOKINGS.filter(b => b.ageGroup === ag), 'revenue') }));
  const topAge = ageRevs.sort((a,b) => b.rev - a.rev)[0];
  const peakLeader = AGE_GROUPS.map(ag => ({ ag, rev: sumBy(BOOKINGS.filter(b => b.ageGroup === ag && b.season === 'Peak'), 'revenue') })).sort((a,b) => b.rev - a.rev)[0];
  const offPeakLeader = AGE_GROUPS.map(ag => ({ ag, rev: sumBy(BOOKINGS.filter(b => b.ageGroup === ag && b.season === 'Off-Peak'), 'revenue') })).sort((a,b) => b.rev - a.rev)[0];
  const peakTotal = sumBy(BOOKINGS.filter(b => b.season === 'Peak'), 'revenue');
  const offPeakTotal = sumBy(BOOKINGS.filter(b => b.season === 'Off-Peak'), 'revenue');
  const dropPct = peakTotal ? Math.round((1 - offPeakTotal / peakTotal) * 100) : 0;
  const topAgeBookings = BOOKINGS.filter(b => b.ageGroup === topAge.ag);
  const pkgCounts = groupBy(topAgeBookings, 'package');
  const prefPkg = Object.entries(pkgCounts).sort((a,b) => b[1].length - a[1].length)[0];
  const seniorBookings = BOOKINGS.filter(b => b.ageGroup === '60+');
  const seniorHotelPct = seniorBookings.length ? Math.round(seniorBookings.filter(b => b.package === 'Hotel').length / seniorBookings.length * 100) : 0;

  document.getElementById('q4-findings').innerHTML = `
    <div class="finding-card highlight"><div class="finding-title">🏆 Top Revenue Age Group</div><div class="finding-val">${topAge.ag}</div><div class="finding-sub">Highest across all seasons</div></div>
    <div class="finding-card"><div class="finding-title">🌟 Peak Season Leader</div><div class="finding-val">${fmtL(peakLeader.rev)}</div><div class="finding-sub">${peakLeader.ag} age group</div></div>
    <div class="finding-card"><div class="finding-title">🌙 Off-Peak Leader</div><div class="finding-val">${fmtL(offPeakLeader.rev)}</div><div class="finding-sub">${offPeakLeader.ag} age group</div></div>
    <div class="finding-card"><div class="finding-title">📦 Preferred Package</div><div class="finding-val">${prefPkg ? prefPkg[0] : 'N/A'}</div><div class="finding-sub">${topAge.ag} segment</div></div>
    <div class="finding-card"><div class="finding-title">📉 Off-Peak Drop</div><div class="finding-val">~${dropPct}%</div><div class="finding-sub">Revenue decline vs Peak</div></div>
    <div class="finding-card"><div class="finding-title">🏨 Hotel Preference</div><div class="finding-val">60+ Group</div><div class="finding-sub">${seniorHotelPct}% hotel package preference</div></div>`;
}

function setSeasonFilter(s) {
  currentSeason = s;
  document.querySelectorAll('#page-q4 .btn-chart').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-' + s).classList.add('active');
  initQ4Bar();
}

// ==================== Q5 — Executive Dashboard ====================
function updateDashboard() {
  const city = document.getElementById('q5-city').value;
  const filtered = city === 'all' ? BOOKINGS : BOOKINGS.filter(b => b.branchCity === city);
  const rev = sumBy(filtered, 'revenue');
  document.getElementById('d-total-revenue').textContent = fmtL(rev);
  document.getElementById('d-revenue-sub').textContent = city === 'all' ? 'Across all cities · 2024' : city + ' Branch · 2024';

  const tooltipStyle = {
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    titleColor: '#f8fafc',
    bodyColor: '#94a3b8',
    borderColor: 'rgba(59, 130, 246, 0.3)',
    borderWidth: 1,
    cornerRadius: 10,
    padding: 12,
  };

  // Bar — Revenue by destination
  destroyChart('d-bar');
  const destMap = groupBy(filtered, 'destination');
  const destArr = Object.entries(destMap).map(([n, rows]) => ({ name: n, rev: sumBy(rows, 'revenue') })).sort((a,b) => b.rev - a.rev).slice(0, 10);
  charts['d-bar'] = new Chart(document.getElementById('d-bar-chart').getContext('2d'), { type: 'bar',
    data: { labels: destArr.map(d => d.name), datasets: [{ label: 'Revenue (₹ L)', data: destArr.map(d => +(d.rev/1e5).toFixed(1)),
      backgroundColor: destArr.map((_,i) => `hsla(${210+i*8},75%,62%,0.85)`), borderRadius: 8, hoverBackgroundColor: destArr.map((_,i) => `hsla(${210+i*8},75%,65%,1)`) }] },
    options: { responsive: true, maintainAspectRatio: false,
      animation: { duration: 600 },
      plugins: { legend: { display: false }, tooltip: tooltipStyle },
      scales: { x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
        y: { ticks: { color: '#94a3b8', callback: v => '₹'+v+'L' }, grid: { color: 'rgba(148,163,184,0.06)' } } } } });

  // Line — Monthly Booking Trends
  destroyChart('d-line');
  const monthly = new Array(12).fill(0);
  filtered.forEach(b => { monthly[new Date(b.bookingDate).getMonth()]++; });
  const lineCtx = document.getElementById('d-line-chart').getContext('2d');
  const lineBg = createGradient(lineCtx, 'rgba(59, 130, 246, 0.18)', 'rgba(59, 130, 246, 0.01)', 200);
  charts['d-line'] = new Chart(lineCtx, { type: 'line',
    data: { labels: MONTHS, datasets: [{ label: 'Bookings', data: monthly,
      borderColor: '#3b82f6', backgroundColor: lineBg, fill: true, tension: 0.4, pointRadius: 4, pointBorderWidth: 2, pointBackgroundColor: '#3b82f6', pointBorderColor: '#0f172a', pointHoverRadius: 7, borderWidth: 2.5 }] },
    options: { responsive: true, maintainAspectRatio: false,
      animation: { duration: 600 },
      plugins: { legend: { display: false }, tooltip: tooltipStyle },
      scales: { x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.06)' } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.06)' } } } } });

  // Pie — Package Type Split
  destroyChart('d-pie');
  const pkgMap = groupBy(filtered, 'package');
  const pkgLabels = Object.keys(pkgMap).sort();
  const pkgData = pkgLabels.map(p => pkgMap[p].length);
  charts['d-pie'] = new Chart(document.getElementById('d-pie-chart').getContext('2d'), { type: 'doughnut',
    data: { labels: pkgLabels, datasets: [{ data: pkgData,
      backgroundColor: ['rgba(59, 130, 246, 0.85)', 'rgba(139, 92, 246, 0.85)', 'rgba(249, 115, 22, 0.85)'],
      hoverBackgroundColor: ['rgba(59, 130, 246, 1)', 'rgba(139, 92, 246, 1)', 'rgba(249, 115, 22, 1)'],
      borderWidth: 3, borderColor: '#0f172a', hoverOffset: 10 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '58%',
      animation: { duration: 600 },
      plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16, font: { size: 11, family: "'Inter', sans-serif" }, usePointStyle: true, pointStyle: 'circle' } }, tooltip: tooltipStyle } } });
}
function initDashboard() { updateDashboard(); }

// ==================== Q6 — Story ====================
function initStoryCharts() {
  const tooltipStyle = {
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    titleColor: '#f8fafc',
    bodyColor: '#94a3b8',
    borderColor: 'rgba(59, 130, 246, 0.3)',
    borderWidth: 1,
    cornerRadius: 10,
    padding: 12,
  };

  // Scene 2 — Top Destinations
  destroyChart('s2');
  setTimeout(() => {
    const el = document.getElementById('s2-chart');
    if (!el) return;
    const destMap = groupBy(BOOKINGS, 'destination');
    const destArr = Object.entries(destMap).map(([n,rows]) => ({ name:n, rev: sumBy(rows,'revenue') })).sort((a,b) => b.rev - a.rev).slice(0,10);
    charts['s2'] = new Chart(el.getContext('2d'), { type: 'bar',
      data: { labels: destArr.map(d => d.name), datasets: [{ label: 'Revenue (₹ L)', data: destArr.map(d => +(d.rev/1e5).toFixed(1)),
        backgroundColor: destArr.map(d => d.rev > 500000 ? 'rgba(74,222,128,0.8)' : d.rev >= 200000 ? 'rgba(251,191,36,0.8)' : 'rgba(248,113,113,0.8)'), borderRadius: 8 }] },
      options: { responsive: true, maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { display: false }, tooltip: tooltipStyle },
        scales: { x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
          y: { ticks: { color: '#94a3b8', callback: v => '₹'+v+'L' }, grid: { color: 'rgba(148,163,184,0.06)' } } } } });
  }, 100);

  // Scene 3 — Peak vs Off-Peak by month
  destroyChart('s3');
  setTimeout(() => {
    const el = document.getElementById('s3-chart');
    if (!el) return;
    const peakMonthly = new Array(12).fill(0), offMonthly = new Array(12).fill(0);
    BOOKINGS.forEach(b => {
      const m = new Date(b.bookingDate).getMonth();
      if (b.season === 'Peak') peakMonthly[m] += b.revenue; else offMonthly[m] += b.revenue;
    });
    charts['s3'] = new Chart(el.getContext('2d'), { type: 'bar',
      data: { labels: MONTHS, datasets: [
        { label: '🌟 Peak Revenue', data: peakMonthly.map(v => +(v/1e5).toFixed(1)), backgroundColor: 'rgba(59, 130, 246, 0.8)', borderRadius: 6 },
        { label: '🌙 Off-Peak Revenue', data: offMonthly.map(v => +(v/1e5).toFixed(1)), backgroundColor: 'rgba(20, 184, 166, 0.7)', borderRadius: 6 }
      ] },
      options: { responsive: true, maintainAspectRatio: false,
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { labels: { color: '#94a3b8', padding: 16 } }, tooltip: tooltipStyle },
        scales: { x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.06)' } },
          y: { ticks: { color: '#94a3b8', callback: v => '₹'+v+'L' }, grid: { color: 'rgba(148,163,184,0.06)' } } } } });
  }, 100);

  // Scene 4 — Ratings Distribution
  destroyChart('s4');
  setTimeout(() => {
    const el = document.getElementById('s4-chart');
    if (!el) return;
    const bins = [0,0,0,0,0]; // 1★,2★,3★,4★,5★
    BOOKINGS.forEach(b => { const r = Math.min(Math.floor(b.rating), 4); bins[r]++; });
    const total = BOOKINGS.length;
    charts['s4'] = new Chart(el.getContext('2d'), { type: 'doughnut',
      data: { labels: ['⭐ (1★)','⭐⭐ (2★)','⭐⭐⭐ (3★)','⭐⭐⭐⭐ (4★)','⭐⭐⭐⭐⭐ (5★)'],
        datasets: [{ data: bins.map(v => Math.round(v/total*100)),
          backgroundColor: ['#ef4444','#f87171','#fbbf24','#3b82f6','#4ade80'],
          hoverBackgroundColor: ['#dc2626','#ef4444','#f59e0b','#2563eb','#22c55e'],
          borderWidth: 3, borderColor: '#0f172a', hoverOffset: 8 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '52%',
        animation: { duration: 800, easing: 'easeOutQuart' },
        plugins: { legend: { position: 'right', labels: { color: '#94a3b8', font: { size: 11, family: "'Inter', sans-serif" }, padding: 12, usePointStyle: true, pointStyle: 'circle' } }, tooltip: tooltipStyle } } });
  }, 100);
}

function showScene(n, el) {
  document.querySelectorAll('.scene').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.scene-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('scene-' + n).classList.add('active');
  if (el) el.classList.add('active');
  currentScene = n; updateStoryNav(); initStoryCharts();
}
function prevScene() { if (currentScene > 1) showScene(currentScene - 1, document.querySelectorAll('.scene-btn')[currentScene - 2]); }
function nextScene() { if (currentScene < totalScenes) showScene(currentScene + 1, document.querySelectorAll('.scene-btn')[currentScene]); }
function updateStoryNav() {
  document.getElementById('prev-btn').disabled = currentScene === 1;
  document.getElementById('next-btn').disabled = currentScene === totalScenes;
  buildDots();
}
function buildDots() {
  const el = document.getElementById('scene-dots'); el.innerHTML = '';
  for (let i = 1; i <= totalScenes; i++) {
    const d = document.createElement('div');
    d.className = 'dot' + (i === currentScene ? ' active' : '');
    d.onclick = () => showScene(i, document.querySelectorAll('.scene-btn')[i - 1]);
    el.appendChild(d);
  }
}

// ==================== INTERSECTION OBSERVER FOR ANIMATIONS ====================
function setupAnimations() {
  // Add CSS for row animation
  const style = document.createElement('style');
  style.textContent = `
    .animate-row {
      animation: rowSlideIn 0.4s ease forwards;
      opacity: 0;
    }
    @keyframes rowSlideIn {
      from { opacity: 0; transform: translateX(-10px); }
      to { opacity: 1; transform: none; }
    }
    .kpi-card { animation: cardPop 0.5s ease forwards; }
    @keyframes cardPop {
      from { opacity: 0; transform: translateY(20px) scale(0.95); }
      to { opacity: 1; transform: none; }
    }
    .module-card:nth-child(1) { animation-delay: 0.05s; }
    .module-card:nth-child(2) { animation-delay: 0.1s; }
    .module-card:nth-child(3) { animation-delay: 0.15s; }
    .module-card:nth-child(4) { animation-delay: 0.2s; }
    .module-card:nth-child(5) { animation-delay: 0.25s; }
    .module-card:nth-child(6) { animation-delay: 0.3s; }
    .module-card {
      animation: cardPop 0.5s ease forwards;
      opacity: 0;
      animation-fill-mode: both;
    }
    .kpi-card:nth-child(1) { animation-delay: 0s; }
    .kpi-card:nth-child(2) { animation-delay: 0.08s; }
    .kpi-card:nth-child(3) { animation-delay: 0.16s; }
    .kpi-card:nth-child(4) { animation-delay: 0.24s; }
    .kpi-card {
      animation-fill-mode: both;
    }
  `;
  document.head.appendChild(style);
}

// ==================== DYNAMIC INIT ====================
window.onload = () => {
  setupAnimations();

  // Populate city dropdowns dynamically
  ['cityPrompt', 'q5-city'].forEach(selId => {
    const sel = document.getElementById(selId);
    if (!sel) return;
    sel.innerHTML = '<option value="all">All Cities</option>';
    BRANCH_CITIES.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o); });
  });

  // Update dashboard KPIs
  const kpiVals = document.querySelectorAll('#page-dashboard .kpi-value');
  if (kpiVals.length >= 4) {
    kpiVals[0].textContent = fmtL(TOTAL_REV);
    kpiVals[1].textContent = TOTAL_BOOKINGS.toLocaleString();
    kpiVals[2].textContent = TOTAL_DESTINATIONS;
    kpiVals[3].textContent = AVG_RATING.toFixed(1) + ' / 5';
  }

  // Update Scene 1 KPIs
  const scVals = document.querySelectorAll('#scene-1 .sc-val');
  if (scVals.length >= 4) {
    scVals[0].textContent = TOTAL_BOOKINGS.toLocaleString();
    scVals[1].textContent = fmtL(TOTAL_REV);
    scVals[2].textContent = BRANCH_CITIES.length;
    scVals[3].textContent = TOTAL_DESTINATIONS;
  }

  // Update gauge value
  const gaugeVal = document.querySelector('.gauge-value');
  if (gaugeVal) gaugeVal.textContent = AVG_RATING.toFixed(1);

  showPage('dashboard', document.querySelector('[data-page="dashboard"]'));
};
