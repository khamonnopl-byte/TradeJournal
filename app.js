/* ====== UI CONTROLLER ====== */
let currentPage = 'dashboard';
let historySort = { col: 'date', asc: false };
let historyPage = 1;
const PER_PAGE = 15;
let datePicker;

function showToast(msg, type = 'info') {
    const c = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => t.remove(), 3000);
}

function navigateTo(page) {
    currentPage = page;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const el = document.getElementById(`page-${page}`);
    if (el) el.classList.add('active');
    const nav = document.getElementById(`nav-${page}`);
    if (nav) nav.classList.add('active');
    const titles = { dashboard:'Dashboard', 'add-trade':'เพิ่มเทรด', history:'ประวัติเทรด', charts:'กราฟและจิตวิทยา' };
    document.getElementById('pageTitle').textContent = titles[page] || '';
    document.getElementById('sidebar').classList.remove('mobile-open');
    if (page === 'dashboard' || page === 'charts') { renderAllCharts(loadTrades()); }
    if (page === 'charts') renderPsychCharts(loadTrades());
    if (page === 'history') renderHistory();
    if (page === 'add-trade') resetForm();
}

function refreshAll() {
    const trades = loadTrades();
    const s = calcStats(trades);
    const plEl = document.getElementById('metricTotalPL');
    plEl.textContent = `$${s.totalPL.toFixed(2)}`;
    plEl.style.color = s.totalPL >= 0 ? '#00d4aa' : '#ff4757';
    document.getElementById('metricWinRate').textContent = `${s.winRate.toFixed(1)}%`;
    document.getElementById('metricTotalTrades').textContent = s.totalTrades;
    document.getElementById('metricProfitFactor').textContent = s.profitFactor === Infinity ? '∞' : s.profitFactor.toFixed(2);
    document.getElementById('metricAvgRRR').textContent = s.avgRRR.toFixed(2);
    document.getElementById('metricAvgWin').textContent = `$${s.avgWin.toFixed(2)}`;
    document.getElementById('metricAvgLoss').textContent = `-$${s.avgLoss.toFixed(2)}`;
    document.getElementById('metricBestStreak').textContent = `${s.bestStreak}W / ${s.worstStreak}L`;
    document.getElementById('metricAvgSLTP').textContent = `${s.avgSL} / ${s.avgTP} pts`;
    renderRecentTrades(trades.slice(-5).reverse());
    renderWinRateMini('chartWinRateMini', s.wins, s.losses, s.bes);
    if (currentPage === 'dashboard' || currentPage === 'charts') renderAllCharts(trades);
    if (currentPage === 'psychology') renderPsychCharts(trades);
    if (currentPage === 'history') renderHistory();
}

function renderRecentTrades(trades) {
    const b = document.getElementById('recentTradesBody');
    if (!trades.length) { b.innerHTML = '<tr class="empty-row"><td colspan="9">ยังไม่มีข้อมูลเทรด — กดปุ่ม "เพิ่มเทรด" เพื่อเริ่มต้น</td></tr>'; return; }
    b.innerHTML = trades.map(t => `<tr class="trade-row" data-id="${t.id}">
        <td>${t.date ? new Date(t.date).toLocaleDateString('th-TH') : '-'}</td>
        <td><strong>${t.symbol || '-'}</strong></td>
        <td><span class="badge-${(t.direction||'').toLowerCase()}">${t.direction || '-'}</span></td>
        <td>${t.slPts || '-'}</td><td>${t.tpPts || '-'}</td>
        <td>${t.rrr ? t.rrr.toFixed(2) : '-'}</td>
        <td class="${(t.pl||0) >= 0 ? 'pl-positive' : 'pl-negative'}">${(t.pl||0) >= 0 ? '+' : ''}${(t.pl||0).toFixed(2)}</td>
        <td>${t.mood && MOODS[t.mood] ? MOODS[t.mood].emoji : '-'}</td>
    </tr>`).join('');
}

function renderHistory() {
    let trades = loadTrades();
    const search = (document.getElementById('historySearch').value || '').toLowerCase();
    const dirF = document.getElementById('filterDirection').value;
    const resF = document.getElementById('filterResult').value;
    const df = document.getElementById('filterDateFrom').value;
    const dt = document.getElementById('filterDateTo').value;
    if (search) trades = trades.filter(t => (t.symbol||'').toLowerCase().includes(search) || (t.strategy||'').toLowerCase().includes(search));
    if (dirF) trades = trades.filter(t => t.direction === dirF);
    if (resF === 'win') trades = trades.filter(t => t.result === 'WIN' || (!t.result && t.pl > 0));
    else if (resF === 'loss') trades = trades.filter(t => t.result === 'LOSS' || (!t.result && t.pl < 0));
    else if (resF === 'be') trades = trades.filter(t => t.result === 'BE' || (!t.result && t.pl === 0));
    if (df) trades = trades.filter(t => t.date && t.date >= df);
    if (dt) trades = trades.filter(t => t.date && t.date.slice(0,10) <= dt);
    trades.sort((a, b) => {
        let va = a[historySort.col], vb = b[historySort.col];
        if (historySort.col === 'date') { va = new Date(va||0); vb = new Date(vb||0); }
        if (typeof va === 'string') va = va.toLowerCase();
        if (typeof vb === 'string') vb = vb.toLowerCase();
        return (va < vb ? -1 : va > vb ? 1 : 0) * (historySort.asc ? 1 : -1);
    });
    const total = trades.length, pages = Math.ceil(total / PER_PAGE) || 1;
    if (historyPage > pages) historyPage = pages;
    const paged = trades.slice((historyPage-1)*PER_PAGE, historyPage*PER_PAGE);
    const b = document.getElementById('historyTableBody');
    if (!paged.length) { b.innerHTML = '<tr class="empty-row"><td colspan="13">ไม่พบข้อมูล</td></tr>'; }
    else {
        b.innerHTML = paged.map(t => {
            const resLabel = t.result === 'WIN' ? '✅' : t.result === 'LOSS' ? '❌' : t.result === 'BE' ? '➖' : ((t.pl||0)>0?'✅':(t.pl||0)<0?'❌':'➖');
            return `<tr class="trade-row" data-id="${t.id}">
            <td onclick="event.stopPropagation()"><input type="checkbox" class="history-checkbox" value="${t.id}"></td>
            <td>${t.date ? new Date(t.date).toLocaleDateString('th-TH') : '-'}</td>
            <td><strong>${t.symbol||'-'}</strong></td>
            <td><span class="badge-${(t.direction||'').toLowerCase()}">${t.direction||'-'}</span></td>
            <td>${t.timeframe||'-'}</td>
            <td>${t.slPrice||'-'}</td><td>${t.tpPrice||'-'}</td>
            <td>${t.rrr?t.rrr.toFixed(2):'-'}</td>
            <td class="${(t.pl||0)>=0?'pl-positive':'pl-negative'}">${(t.pl||0)>=0?'+':''}${(t.pl||0).toFixed(2)}</td>
            <td>${resLabel}</td>
            <td>${t.strategy||'-'}</td>
            <td>${t.mood&&MOODS[t.mood]?MOODS[t.mood].emoji:'-'}</td>
            <td>${'⭐'.repeat(t.selfRating||0)}</td>
            <td>
                <button class="btn-icon" onclick="viewTrade('${t.id}')" title="ดู">👁️</button>
                <button class="btn-icon" onclick="editTrade('${t.id}')" title="แก้ไข">✏️</button>
                <button class="btn-icon btn-delete" onclick="confirmDelete('${t.id}')" title="ลบ">🗑️</button>
            </td></tr>`;
        }).join('');
    }
    const pg = document.getElementById('pagination');
    pg.innerHTML = '';
    if (pages > 1) for (let i = 1; i <= pages; i++) {
        const btn = document.createElement('button');
        btn.textContent = i;
        if (i === historyPage) btn.classList.add('active');
        btn.onclick = () => { historyPage = i; renderHistory(); };
        pg.appendChild(btn);
    }
}

function resetForm() {
    document.getElementById('tradeForm').reset();
    document.getElementById('editTradeId').value = '';
    document.getElementById('tradeSelfRating').value = '0';
    document.querySelectorAll('.star').forEach(s => s.classList.remove('active'));
    document.getElementById('tradeRRR').value = '';
    document.getElementById('tradeSLPts').value = '';
    document.getElementById('tradeTPPts').value = '';
    
    // Default to the latest trade date if any
    const trades = loadTrades();
    let defaultDate = new Date().toISOString().slice(0, 16);
    if (trades.length > 0) {
        const sorted = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date));
        defaultDate = sorted[sorted.length - 1].date || defaultDate;
    } else {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        defaultDate = now.toISOString().slice(0, 16);
    }
    if (datePicker) datePicker.setDate(defaultDate);
    else document.getElementById('tradeDate').value = defaultDate;
    
    document.getElementById('btnSubmitTrade').textContent = '💾 บันทึกเทรด';
    
    // Reset Strategy Checkboxes
    document.querySelectorAll('.strategy-selector input[type="checkbox"]').forEach(cb => cb.checked = false);
    document.getElementById('tradeStrategyCustom').value = '';
}

/* Auto-calculate SL Points, TP Points, RRR from Entry/TP/SL Price */
function autoCalcFields() {
    const entry = parseFloat(document.getElementById('tradeEntry').value) || 0;
    const tpPrice = parseFloat(document.getElementById('tradeTP').value) || 0;
    const slPrice = parseFloat(document.getElementById('tradeSL').value) || 0;
    let slPts = 0, tpPts = 0, rrr = 0;
    if (entry > 0 && slPrice > 0) {
        slPts = Math.round(Math.abs(entry - slPrice) * 100000); // 5-digit
        if (entry > 100) slPts = Math.round(Math.abs(entry - slPrice) * 100); // Gold/indices: points
        if (entry > 10000) slPts = Math.round(Math.abs(entry - slPrice)); // US30/NAS style
    }
    if (entry > 0 && tpPrice > 0) {
        tpPts = Math.round(Math.abs(entry - tpPrice) * 100000);
        if (entry > 100) tpPts = Math.round(Math.abs(entry - tpPrice) * 100);
        if (entry > 10000) tpPts = Math.round(Math.abs(entry - tpPrice));
    }
    if (slPts > 0 && tpPts > 0) rrr = +(tpPts / slPts).toFixed(2);
    document.getElementById('tradeSLPts').value = slPts || '';
    document.getElementById('tradeTPPts').value = tpPts || '';
    document.getElementById('tradeRRR').value = rrr || '';
}

function getFormData() {
    const entry = parseFloat(document.getElementById('tradeEntry').value) || 0;
    const tpPrice = parseFloat(document.getElementById('tradeTP').value) || 0;
    const slPrice = parseFloat(document.getElementById('tradeSL').value) || 0;
    const slPts = parseInt(document.getElementById('tradeSLPts').value) || 0;
    const tpPts = parseInt(document.getElementById('tradeTPPts').value) || 0;
    const rrr = parseFloat(document.getElementById('tradeRRR').value) || 0;
    
    const selectedStrategies = Array.from(document.querySelectorAll('.strategy-selector input[type="checkbox"]:checked')).map(cb => cb.value);
    const customStrategy = document.getElementById('tradeStrategyCustom').value.trim();
    if (customStrategy) selectedStrategies.push(...customStrategy.split(',').map(s => s.trim()));
    const finalStrategy = selectedStrategies.filter(Boolean).join(', ');

    return {
        date: document.getElementById('tradeDate').value,
        symbol: document.getElementById('tradeSymbol').value.toUpperCase(),
        direction: document.querySelector('input[name="direction"]:checked')?.value || '',
        timeframe: document.getElementById('tradeTimeframe').value,
        entry, tpPrice, slPrice, slPts, tpPts, rrr,
        lot: 0.01, // Fixed Lot Size
        result: document.querySelector('input[name="result"]:checked')?.value || '',
        pl: parseFloat(document.getElementById('tradePL').value) || 0,
        strategy: finalStrategy,
        mood: document.querySelector('input[name="mood"]:checked')?.value || '',
        reason: document.getElementById('tradeReason').value,
        notes: document.getElementById('tradeNotes').value,
        selfRating: parseInt(document.getElementById('tradeSelfRating').value) || 0
    };
}

function viewTrade(id) {
    const t = loadTrades().find(tr => tr.id === id);
    if (!t) return;
    const modal = document.getElementById('tradeDetailModal');
    const body = document.getElementById('modalBody');
    const resLabel = t.result === 'WIN' ? '✅ WIN' : t.result === 'LOSS' ? '❌ LOSS' : t.result === 'BE' ? '➖ BE' : '-';
    const rows = [
        ['วันที่', t.date ? new Date(t.date).toLocaleString('th-TH') : '-'],
        ['Symbol', t.symbol], ['Direction', t.direction], ['Timeframe', t.timeframe || '-'],
        ['Entry', t.entry], ['TP Price', t.tpPrice || '-'],
        ['SL Price', t.slPrice || '-'], ['SL (pts)', t.slPts || '-'], ['TP (pts)', t.tpPts || '-'],
        ['RRR', t.rrr ? t.rrr.toFixed(2) : '-'],
        ['ผลเทรด', resLabel],
        ['P&L', `<span class="${(t.pl||0)>=0?'pl-positive':'pl-negative'}">$${(t.pl||0).toFixed(2)}</span>`],
        ['Strategy', t.strategy || '-'],
        ['อารมณ์', t.mood && MOODS[t.mood] ? MOODS[t.mood].emoji + ' ' + MOODS[t.mood].label : '-'],
        ['Self-Rating', '⭐'.repeat(t.selfRating || 0) || '-']
    ];
    body.innerHTML = rows.map(r => `<div class="detail-row"><span class="detail-label">${r[0]}</span><span class="detail-value">${r[1]}</span></div>`).join('');
    if (t.reason) body.innerHTML += `<div class="detail-notes"><strong>เหตุผล:</strong><br>${t.reason}</div>`;
    if (t.notes) body.innerHTML += `<div class="detail-notes"><strong>บันทึก:</strong><br>${t.notes}</div>`;
    modal.classList.add('active');
}

function editTrade(id) {
    const t = loadTrades().find(tr => tr.id === id);
    if (!t) return;
    navigateTo('add-trade');
    setTimeout(() => {
        document.getElementById('editTradeId').value = id;
        if (datePicker) datePicker.setDate(t.date || '');
        else document.getElementById('tradeDate').value = t.date || '';
        document.getElementById('tradeSymbol').value = t.symbol || '';
        const dirR = document.querySelector(`input[name="direction"][value="${t.direction}"]`);
        if (dirR) dirR.checked = true;
        document.getElementById('tradeTimeframe').value = t.timeframe || '';
        document.getElementById('tradeEntry').value = t.entry || '';
        document.getElementById('tradeTP').value = t.tpPrice || '';
        document.getElementById('tradeSL').value = t.slPrice || '';
        document.getElementById('tradeSLPts').value = t.slPts || '';
        document.getElementById('tradeTPPts').value = t.tpPts || '';
        document.getElementById('tradeRRR').value = t.rrr || '';
        const resR = document.querySelector(`input[name="result"][value="${t.result}"]`);
        if (resR) resR.checked = true;
        document.getElementById('tradePL').value = t.pl || '';
        
        // Restore Strategies
        document.querySelectorAll('.strategy-selector input[type="checkbox"]').forEach(cb => cb.checked = false);
        let strats = (t.strategy || '').split(',').map(s => s.trim());
        let customStrats = [];
        strats.forEach(s => {
            const cb = document.querySelector(`.strategy-selector input[value="${s}"]`);
            if (cb) cb.checked = true;
            else if (s) customStrats.push(s);
        });
        document.getElementById('tradeStrategyCustom').value = customStrats.join(', ');
        const moodR = document.querySelector(`input[name="mood"][value="${t.mood}"]`);
        if (moodR) moodR.checked = true;
        document.getElementById('tradeReason').value = t.reason || '';
        document.getElementById('tradeNotes').value = t.notes || '';
        document.getElementById('tradeSelfRating').value = t.selfRating || 0;
        document.querySelectorAll('.star').forEach(s => s.classList.toggle('active', parseInt(s.dataset.value) <= (t.selfRating || 0)));
        document.getElementById('btnSubmitTrade').textContent = '✏️ อัพเดตเทรด';
    }, 50);
}

function confirmDelete(id) {
    if (confirm('ต้องการลบเทรดนี้หรือไม่?')) {
        deleteTrade(id);
        showToast('ลบเทรดแล้ว', 'info');
        refreshAll();
    }
}

/* ====== EVENT LISTENERS ====== */
document.addEventListener('DOMContentLoaded', () => {
    datePicker = flatpickr("#tradeDate", {
        enableTime: true,
        dateFormat: "Y-m-d\\TH:i",
        time_24hr: true
    });

    document.querySelectorAll('.nav-item').forEach(n => n.addEventListener('click', e => { e.preventDefault(); navigateTo(n.dataset.page); }));
    document.getElementById('btnQuickAdd').addEventListener('click', () => navigateTo('add-trade'));
    document.getElementById('sidebarToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('collapsed'));
    document.getElementById('mobileMenuBtn').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('mobile-open'));

    // Form submit
    document.getElementById('tradeForm').addEventListener('submit', e => {
        e.preventDefault();
        const data = getFormData();
        const editId = document.getElementById('editTradeId').value;
        if (editId) { updateTrade(editId, data); showToast('อัพเดตเทรดสำเร็จ!', 'success'); }
        else { addTrade(data); showToast('บันทึกเทรดสำเร็จ!', 'success'); }
        navigateTo('dashboard');
        refreshAll();
    });
    document.getElementById('btnCancelTrade').addEventListener('click', () => navigateTo('dashboard'));

    // Auto-calc: Entry, TP Price, SL Price changes → recalculate
    ['tradeEntry', 'tradeTP', 'tradeSL'].forEach(id => {
        document.getElementById(id).addEventListener('input', autoCalcFields);
    });

    // Auto-fill P&L on Win/Loss click (0.01 lot)
    document.querySelectorAll('input[name="result"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const slPts = parseInt(document.getElementById('tradeSLPts').value) || 0;
            const tpPts = parseInt(document.getElementById('tradeTPPts').value) || 0;
            if (radio.value === 'WIN') {
                document.getElementById('tradePL').value = (tpPts * 0.01).toFixed(2);
            } else if (radio.value === 'LOSS') {
                document.getElementById('tradePL').value = (-(slPts * 0.01)).toFixed(2);
            } else if (radio.value === 'BE') {
                document.getElementById('tradePL').value = '0.00';
            }
        });
    });

    // Star rating
    document.querySelectorAll('.star').forEach(star => {
        star.addEventListener('click', () => {
            const val = parseInt(star.dataset.value);
            document.getElementById('tradeSelfRating').value = val;
            document.querySelectorAll('.star').forEach(s => s.classList.toggle('active', parseInt(s.dataset.value) <= val));
        });
    });

    // History filters
    ['historySearch','filterDirection','filterResult','filterDateFrom','filterDateTo'].forEach(id => {
        const el = document.getElementById(id);
        el.addEventListener('input', () => { historyPage = 1; renderHistory(); });
        el.addEventListener('change', () => { historyPage = 1; renderHistory(); });
    });

    // History Bulk Actions
    document.getElementById('historySelectAll').addEventListener('change', e => {
        document.querySelectorAll('.history-checkbox').forEach(cb => cb.checked = e.target.checked);
    });
    document.getElementById('btnDeleteSelected').addEventListener('click', () => {
        const selected = Array.from(document.querySelectorAll('.history-checkbox:checked')).map(cb => cb.value);
        if (!selected.length) return showToast('ยังไม่ได้เลือกรายการ', 'error');
        if (confirm(`ต้องการลบ ${selected.length} รายการที่เลือกหรือไม่?`)) {
            const trades = loadTrades().filter(t => !selected.includes(t.id));
            saveTrades(trades);
            showToast(`ลบ ${selected.length} รายการแล้ว`, 'info');
            refreshAll();
        }
    });
    document.getElementById('btnCopySelected').addEventListener('click', () => {
        const selectedIds = Array.from(document.querySelectorAll('.history-checkbox:checked')).map(cb => cb.value);
        if (!selectedIds.length) return showToast('ยังไม่ได้เลือกรายการ', 'error');
        const trades = loadTrades();
        const toCopy = trades.filter(t => selectedIds.includes(t.id));
        toCopy.forEach(t => {
            const copy = { ...t, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: new Date().toISOString().slice(0,16) };
            trades.push(copy);
        });
        saveTrades(trades);
        showToast(`คัดลอก ${toCopy.length} รายการแล้ว`, 'success');
        refreshAll();
    });

    // Sort
    document.querySelectorAll('.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const col = th.dataset.sort;
            if (historySort.col === col) historySort.asc = !historySort.asc;
            else { historySort.col = col; historySort.asc = true; }
            renderHistory();
        });
    });

    // CSV
    document.getElementById('btnExportCSV').addEventListener('click', exportCSV);
    document.getElementById('btnImportCSV').addEventListener('click', () => document.getElementById('csvFileInput').click());
    document.getElementById('csvFileInput').addEventListener('change', e => { if (e.target.files[0]) importCSV(e.target.files[0]); e.target.value = ''; });

    // Modal
    document.getElementById('modalClose').addEventListener('click', () => document.getElementById('tradeDetailModal').classList.remove('active'));
    document.getElementById('tradeDetailModal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('active'); });

    // Row click → view detail
    document.addEventListener('click', e => {
        const row = e.target.closest('.trade-row');
        if (row && !e.target.closest('.btn-icon') && row.dataset.id) viewTrade(row.dataset.id);
    });

    // Init
    const initTrades = loadTrades();
    let defaultDateInit = new Date().toISOString().slice(0, 16);
    if (initTrades.length > 0) {
        const sorted = [...initTrades].sort((a, b) => new Date(a.date) - new Date(b.date));
        defaultDateInit = sorted[sorted.length - 1].date || defaultDateInit;
    } else {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        defaultDateInit = now.toISOString().slice(0, 16);
    }
    if (datePicker) datePicker.setDate(defaultDateInit);
    else document.getElementById('tradeDate').value = defaultDateInit;

    refreshAll();

    // Register Service Worker for PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
});
