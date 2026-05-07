/* ====== DATA LAYER ====== */
const STORAGE_KEY = 'tradingJournal';
const MOODS = {
    confident: { emoji: '😊', label: 'มั่นใจ' },
    neutral: { emoji: '😐', label: 'เฉยๆ' },
    fearful: { emoji: '😰', label: 'กลัว' },
    revenge: { emoji: '😤', label: 'Revenge' },
    greedy: { emoji: '🤑', label: 'FOMO' },
    tired: { emoji: '😴', label: 'เหนื่อย' }
};

function loadTrades() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
}
function saveTrades(trades) { localStorage.setItem(STORAGE_KEY, JSON.stringify(trades)); }
function addTrade(trade) {
    const trades = loadTrades();
    trade.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    trades.push(trade);
    saveTrades(trades);
    return trade;
}
function updateTrade(id, data) {
    const trades = loadTrades();
    const i = trades.findIndex(t => t.id === id);
    if (i >= 0) { trades[i] = { ...trades[i], ...data }; saveTrades(trades); }
}
function deleteTrade(id) {
    const trades = loadTrades().filter(t => t.id !== id);
    saveTrades(trades);
}

function calcStats(trades) {
    if (!trades.length) return {
        totalPL: 0, winRate: 0, totalTrades: 0, profitFactor: 0,
        avgRRR: 0, avgWin: 0, avgLoss: 0, bestStreak: 0, worstStreak: 0,
        avgSL: 0, avgTP: 0, wins: 0, losses: 0, bes: 0
    };
    const wins = trades.filter(t => t.result === 'WIN' || (!t.result && t.pl > 0));
    const losses = trades.filter(t => t.result === 'LOSS' || (!t.result && t.pl < 0));
    const bes = trades.filter(t => t.result === 'BE' || (!t.result && t.pl === 0));
    const grossProfit = wins.reduce((s, t) => s + (t.pl || 0), 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + (t.pl || 0), 0));

    let bestStreak = 0, worstStreak = 0, cs = 0, cl = 0;
    trades.forEach(t => {
        const isWin = t.result === 'WIN' || (!t.result && t.pl > 0);
        const isLoss = t.result === 'LOSS' || (!t.result && t.pl < 0);
        if (isWin) { cs++; cl = 0; bestStreak = Math.max(bestStreak, cs); }
        else if (isLoss) { cl++; cs = 0; worstStreak = Math.max(worstStreak, cl); }
        else { cs = 0; cl = 0; }
    });
    const rrrs = trades.filter(t => t.rrr > 0).map(t => t.rrr);
    const sls = trades.filter(t => t.slPts > 0).map(t => t.slPts);
    const tps = trades.filter(t => t.tpPts > 0).map(t => t.tpPts);

    return {
        totalPL: trades.reduce((s, t) => s + (t.pl || 0), 0),
        winRate: (wins.length / trades.length) * 100,
        totalTrades: trades.length,
        profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
        avgRRR: rrrs.length ? rrrs.reduce((a, b) => a + b, 0) / rrrs.length : 0,
        avgWin: wins.length ? grossProfit / wins.length : 0,
        avgLoss: losses.length ? grossLoss / losses.length : 0,
        bestStreak, worstStreak,
        avgSL: sls.length ? Math.round(sls.reduce((a, b) => a + b, 0) / sls.length) : 0,
        avgTP: tps.length ? Math.round(tps.reduce((a, b) => a + b, 0) / tps.length) : 0,
        wins: wins.length, losses: losses.length, bes: bes.length
    };
}

function exportCSV() {
    const trades = loadTrades();
    if (!trades.length) return showToast('ไม่มีข้อมูลให้ Export', 'error');
    const headers = ['date','symbol','direction','timeframe','entry','exit','lot','slPrice','slPts','tpPts','rrr','result','pl','strategy','mood','reason','notes','selfRating'];
    let csv = headers.join(',') + '\n';
    trades.forEach(t => {
        csv += headers.map(h => {
            let v = t[h] ?? '';
            if (typeof v === 'string' && (v.includes(',') || v.includes('"') || v.includes('\n')))
                v = '"' + v.replace(/"/g, '""') + '"';
            return v;
        }).join(',') + '\n';
    });
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `trading_journal_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    showToast('Export CSV สำเร็จ!', 'success');
}

function importCSV(file) {
    const reader = new FileReader();
    reader.onload = e => {
        const lines = e.target.result.split('\n').filter(l => l.trim());
        if (lines.length < 2) return showToast('ไฟล์ CSV ไม่ถูกต้อง', 'error');
        const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
        const trades = loadTrades();
        for (let i = 1; i < lines.length; i++) {
            const vals = lines[i].split(',');
            const t = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) };
            headers.forEach((h, j) => {
                let v = (vals[j] || '').trim().replace(/^"|"$/g, '');
                if (['pl','lot','slPrice','slPts','tpPts','rrr','entry','exit','selfRating'].includes(h))
                    v = parseFloat(v) || 0;
                t[h] = v;
            });
            trades.push(t);
        }
        saveTrades(trades);
        showToast(`Import ${lines.length - 1} เทรดสำเร็จ!`, 'success');
        refreshAll();
    };
    reader.readAsText(file);
}
