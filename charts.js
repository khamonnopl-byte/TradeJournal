/* ====== CHARTS ====== */
const chartInstances = {};
const CHART_COLORS = ['#667eea','#00d4aa','#ff4757','#ffa502','#a29bfe','#fd79a8','#00cec9','#e17055','#6c5ce7','#55efc4'];

function destroyChart(id) { if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; } }

function defaultOpts(type, extra = {}) {
    return {
        responsive: true, maintainAspectRatio: type !== 'doughnut',
        plugins: {
            legend: { labels: { color: '#8888aa', font: { family: 'Inter', size: 11 } } },
            tooltip: { backgroundColor: 'rgba(17,17,40,0.95)', titleFont: { family: 'Inter' }, bodyFont: { family: 'JetBrains Mono', size: 12 }, padding: 10, cornerRadius: 8 }
        },
        scales: type === 'doughnut' ? {} : {
            x: { ticks: { color: '#555577', font: { size: 10 } }, grid: { color: 'rgba(100,100,200,0.08)' } },
            y: { ticks: { color: '#555577', font: { family: 'JetBrains Mono', size: 10 } }, grid: { color: 'rgba(100,100,200,0.08)' } }
        },
        ...extra
    };
}

/* Mini Win Rate Doughnut (in metric card) */
function renderWinRateMini(canvasId, wins, losses, bes) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    const total = wins + losses + bes;
    const winPct = total > 0 ? ((wins / total) * 100).toFixed(1) : '0.0';
    chartInstances[canvasId] = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Win', 'Loss', 'BE'],
            datasets: [{ data: [wins, losses, bes], backgroundColor: ['#00d4aa', '#ff4757', '#555577'], borderWidth: 0 }]
        },
        options: {
            responsive: true, maintainAspectRatio: true, cutout: '70%',
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false }
            }
        }
    });
}

function renderEquityChart(canvasId, trades) {
    destroyChart(canvasId);
    const sorted = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date));
    let cumPL = 0;
    const data = sorted.map(t => { cumPL += (t.pl || 0); return { x: t.date ? new Date(t.date).toLocaleDateString('th-TH', {day:'2-digit',month:'short'}) : '', y: cumPL }; });
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    chartInstances[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => d.x),
            datasets: [{
                label: 'Cumulative P&L ($)', data: data.map(d => d.y),
                borderColor: '#667eea', backgroundColor: 'rgba(102,126,234,0.1)',
                fill: true, tension: 0.4, pointRadius: 3, pointBackgroundColor: '#667eea', borderWidth: 2
            }]
        },
        options: defaultOpts('line')
    });
}

function renderWinLossChart(canvasId, trades) {
    destroyChart(canvasId);
    const w = trades.filter(t => t.result === 'WIN' || (!t.result && t.pl > 0)).length;
    const l = trades.filter(t => t.result === 'LOSS' || (!t.result && t.pl < 0)).length;
    const b = trades.filter(t => t.result === 'BE' || (!t.result && t.pl === 0)).length;
    const total = w + l + b;
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    chartInstances[canvasId] = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [`Win ${total?((w/total)*100).toFixed(1):'0'}%`, `Loss ${total?((l/total)*100).toFixed(1):'0'}%`, `BE ${total?((b/total)*100).toFixed(1):'0'}%`],
            datasets: [{ data: [w, l, b], backgroundColor: ['#00d4aa', '#ff4757', '#555577'], borderWidth: 0, hoverOffset: 8 }]
        },
        options: {
            ...defaultOpts('doughnut'),
            plugins: {
                legend: { position: 'bottom', labels: { color: '#8888aa', font: { family: 'Inter', size: 12 }, padding: 16 } },
                tooltip: {
                    backgroundColor: 'rgba(17,17,40,0.95)', padding: 10, cornerRadius: 8,
                    callbacks: {
                        label: function(ctx) {
                            const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : '0';
                            return ` ${ctx.label}: ${ctx.parsed} เทรด (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function renderBarChart(canvasId, labels, values, label, colors) {
    destroyChart(canvasId);
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    const bgColors = colors || values.map(v => v >= 0 ? 'rgba(0,212,170,0.7)' : 'rgba(255,71,87,0.7)');
    chartInstances[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: { labels, datasets: [{ label, data: values, backgroundColor: bgColors, borderRadius: 6, borderSkipped: false }] },
        options: defaultOpts('bar')
    });
}

function renderAllCharts(trades) {
    renderEquityChart('chartEquity', trades);
    renderWinLossChart('chartWinLoss', trades);
    renderEquityChart('chartEquityFull', trades);
    // Mini win rate
    const s = calcStats(trades);
    renderWinRateMini('chartWinRateMini', s.wins, s.losses, s.bes);
    // Strategy Winrate Mini
    const stStats = {};
    trades.forEach(t => { 
        if (!t.strategy) return;
        const strats = t.strategy.split(',').map(s => s.trim()).filter(Boolean);
        strats.forEach(s => {
            if (!stStats[s]) stStats[s] = { total: 0, wins: 0 };
            stStats[s].total++;
            if (t.result === 'WIN' || (!t.result && t.pl > 0)) stStats[s].wins++;
        });
    });
    const stKeys = Object.keys(stStats).sort((a,b) => stStats[b].total - stStats[a].total).slice(0, 5);
    renderBarChart('chartStrategyWinRateMini', stKeys, stKeys.map(k => +((stStats[k].wins/stStats[k].total)*100).toFixed(1)), 'Win Rate (%)', stKeys.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]));

    // Avg SL / TP (Points)
    const slData = trades.filter(t => t.slPts > 0).map(t => t.slPts);
    const tpData = trades.filter(t => t.tpPts > 0).map(t => t.tpPts);
    const avgSL = slData.length ? slData.reduce((a, b) => a + b, 0) / slData.length : 0;
    const avgTP = tpData.length ? tpData.reduce((a, b) => a + b, 0) / tpData.length : 0;
    renderBarChart('chartAvgSLTP', ['Avg SL', 'Avg TP'], [Math.round(avgSL), Math.round(avgTP)], 'Points', ['rgba(255,71,87,0.7)', 'rgba(0,212,170,0.7)']);
    // By Day
    const days = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัส','ศุกร์','เสาร์'];
    const byDay = [0,0,0,0,0,0,0];
    trades.forEach(t => { if (t.date) { byDay[new Date(t.date).getDay()] += (t.pl || 0); }});
    renderBarChart('chartByDay', days, byDay, 'P&L ($)');
    // Monthly
    const byMonth = {};
    trades.forEach(t => { if (t.date) { const m = t.date.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + (t.pl || 0); }});
    const mKeys = Object.keys(byMonth).sort();
    renderBarChart('chartMonthly', mKeys, mKeys.map(k => byMonth[k]), 'P&L ($)');
    // By Strategy
    const bySt = {};
    trades.forEach(t => { const st = t.strategy || 'ไม่ระบุ'; bySt[st] = (bySt[st] || 0) + (t.pl || 0); });
    renderBarChart('chartByStrategy', Object.keys(bySt), Object.values(bySt), 'P&L ($)', Object.values(bySt).map((_, i) => CHART_COLORS[i % CHART_COLORS.length]));
    // RRR Distribution
    const rrrRanges = ['< 0.5', '0.5-1', '1-1.5', '1.5-2', '2-3', '3+'];
    const rrrCounts = [0, 0, 0, 0, 0, 0];
    trades.forEach(t => {
        const r = t.rrr || 0; if (r <= 0) return;
        if (r < 0.5) rrrCounts[0]++; else if (r < 1) rrrCounts[1]++;
        else if (r < 1.5) rrrCounts[2]++; else if (r < 2) rrrCounts[3]++;
        else if (r < 3) rrrCounts[4]++; else rrrCounts[5]++;
    });
    renderBarChart('chartRRR', rrrRanges, rrrCounts, 'จำนวนเทรด', CHART_COLORS.slice(0, 6));
}

function renderPsychCharts(trades) {
    const moodPL = {}, moodCount = {}, moodWins = {};
    Object.keys(MOODS).forEach(m => { moodPL[m] = 0; moodCount[m] = 0; moodWins[m] = 0; });
    trades.forEach(t => {
        if (t.mood && MOODS[t.mood]) {
            moodPL[t.mood] += (t.pl || 0); moodCount[t.mood]++;
            if (t.result === 'WIN' || (!t.result && t.pl > 0)) moodWins[t.mood]++;
        }
    });
    const moodKeys = Object.keys(MOODS).filter(m => moodCount[m] > 0);
    const moodLabels = moodKeys.map(m => MOODS[m].emoji + ' ' + MOODS[m].label);
    // Mood Win/Loss
    const winsData = moodKeys.map(m => moodWins[m]);
    const lossData = moodKeys.map(m => moodCount[m] - moodWins[m]);
    destroyChart('chartMoodWinLoss');
    const ctxMood = document.getElementById('chartMoodWinLoss');
    if (ctxMood) {
        chartInstances['chartMoodWinLoss'] = new Chart(ctxMood, {
            type: 'bar',
            data: {
                labels: moodLabels,
                datasets: [
                    { label: 'Wins', data: winsData, backgroundColor: 'rgba(0,212,170,0.7)', borderRadius: 4 },
                    { label: 'Losses', data: lossData, backgroundColor: 'rgba(255,71,87,0.7)', borderRadius: 4 }
                ]
            },
            options: defaultOpts('bar')
        });
    }
    const ratingPL = {}, ratingCount = {};
    for (let i = 1; i <= 5; i++) { ratingPL[i] = 0; ratingCount[i] = 0; }
    trades.forEach(t => { const r = t.selfRating; if (r >= 1 && r <= 5) { ratingPL[r] += (t.pl||0); ratingCount[r]++; }});
    renderBarChart('chartRatingPerf', ['⭐1','⭐2','⭐3','⭐4','⭐5'], [1,2,3,4,5].map(r => ratingCount[r] ? +(ratingPL[r]/ratingCount[r]).toFixed(2) : 0), 'Avg P&L ($)');
    // Summary cards
    const container = document.getElementById('psychSummary');
    if (!container) return;
    container.innerHTML = '';
    Object.keys(MOODS).forEach(m => {
        const count = moodCount[m] || 0;
        const wins = moodWins[m] || 0;
        const losses = count - wins;
        const wr = count ? ((wins/count)*100).toFixed(0) : 0;
        const avgPl = count ? (moodPL[m]/count).toFixed(2) : '0.00';
        container.innerHTML += `<div class="psych-card"><div class="mood-emoji">${MOODS[m].emoji}</div><div class="mood-name">${MOODS[m].label}</div><div class="mood-stats"><div class="mood-wr" style="color:${wr>=50?'#00d4aa':'#ff4757'}">${wr}% Win</div><div class="mood-count">ชนะ ${wins} / แพ้ ${losses}</div><div class="mood-count" style="margin-top: 4px;">Avg $${avgPl}</div></div></div>`;
    });
}
