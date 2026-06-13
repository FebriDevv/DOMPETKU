// --- CONFIG DATA CONSTANT ---
const KATEGORI_OPSI = {
    pemasukan: ['Gaji', 'Bonus', 'Freelance', 'Bisnis', 'Investasi', 'Lainnya'],
    pengeluaran: ['Makanan', 'Transportasi', 'Belanja', 'Tagihan', 'Hiburan', 'Pendidikan', 'Kesehatan', 'Lainnya']
};

// --- DATA SYSTEM CONSTRUCTORS (LOCAL STORAGE) ---
let transaksi = JSON.parse(localStorage.getItem('fintrack_trx')) || [];
let targets = JSON.parse(localStorage.getItem('fintrack_targets')) || [];
let budgetGlobal = parseFloat(localStorage.getItem('fintrack_budget')) || 0;
let isLoggedIn = JSON.parse(localStorage.getItem('fintrack_is_logged')) || false;

// --- CHART INSTANCE OBJECT HOOKS ---
let dbChartInstance = null;
let pieChartInstance = null;
let barChartInstance = null;

// --- MASTER ENGINE INITIALIZER ---
document.addEventListener('DOMContentLoaded', () => {
    checkLoginSession();
    setupEventListeners();
    setupRouting();
});

// --- CORE FUNCTION SYSTEM ---

// Autentikasi Pengarah Alur Login
function checkLoginSession() {
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app-layout');
    
    if (isLoggedIn) {
        loginScreen.classList.add('d-none');
        mainApp.classList.remove('d-none');
        initMainDashboard();
    } else {
        loginScreen.classList.remove('d-none');
        mainApp.classList.add('d-none');
    }
}

// Inisialisasi Seluruh Dashboard Setelah Lolos Login
function initMainDashboard() {
    // Sinkronisasi Setup Tema Warna Global
    if (!localStorage.getItem('theme')) {
        localStorage.setItem('theme', 'dark-theme');
    }
    const currentTheme = localStorage.getItem('theme');
    document.body.className = currentTheme;
    document.getElementById('checkbox-theme').checked = (currentTheme === 'dark-theme');

    // Pengisian Default Form Tanggal Hari ini
    document.getElementById('in-tanggal').value = new Date().toISOString().substring(0, 10);
    document.getElementById('filter-tanggal').value = '';

    // Render Pipeline
    renderDashboardCalculations();
    renderKategoriDropdownMenu('pemasukan');
    updateSmartAIWawasan();
}

// Rupiah Parsing Engine Autonumeric
function formatRupiah(angka, prefix = 'Rp ') {
    let number_string = angka.toString().replace(/[^,\d]/g, ''),
        split = number_string.split(','),
        sisa = split[0].length % 3,
        rupiah = split[0].substr(0, sisa),
        ribuan = split[0].substr(sisa).match(/\d{3}/gi);

    if (ribuan) {
        let separator = sisa ? '.' : '';
        rupiah += separator + ribuan.join('.');
    }
    rupiah = split[1] != undefined ? rupiah + ',' + split[1] : rupiah;
    return prefix + rupiah;
}

function cleanNumericValue(str) {
    if (!str) return 0;
    return parseFloat(str.replace(/[^0-9]/g, '')) || 0;
}

function renderKategoriDropdownMenu(type) {
    const select = document.getElementById('in-kategori');
    select.innerHTML = '';
    KATEGORI_OPSI[type].forEach(kat => {
        const op = document.createElement('option');
        op.value = kat; op.textContent = kat;
        select.appendChild(op);
    });
}

// Hitung Saldo & Tampilkan
function renderDashboardCalculations() {
    let income = 0; let expense = 0;
    transaksi.forEach(t => t.type === 'pemasukan' ? income += t.nominal : expense += t.nominal);
    let netSaldo = income - expense;

    document.getElementById('lbl-total-saldo').textContent = formatRupiah(netSaldo);
    document.getElementById('lbl-total-pemasukan').textContent = formatRupiah(income);
    document.getElementById('lbl-total-pengeluaran').textContent = formatRupiah(expense);

    // Hitung Alarm Anggaran Budget Limit
    if (budgetGlobal > 0 && expense >= budgetGlobal) {
        showToast('⚠ DARURAT: Pengeluaran bulan ini melampaui limit budget Anda!', 'danger');
    } else if (budgetGlobal > 0 && expense >= (budgetGlobal * 0.85)) {
        showToast('⚡ PERINGATAN: Alokasi pengeluaran mendekati 85% batas atas budget!', 'warning');
    }

    renderDashboardDoughnutChart(income, expense);
}

// Render Master Table Database Transaksi
function renderTransaksiTable(filteredArray = null) {
    const tbody = document.getElementById('table-body-trx');
    tbody.innerHTML = '';
    const activeDataset = filteredArray || transaksi;

    if(activeDataset.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:3rem;">Tidak ditemukan kecocokan log data transaksi.</td></tr>`;
        return;
    }

    const sorted = [...activeDataset].sort((a,b) => new Date(b.tanggal) - new Date(a.tanggal));
    sorted.forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${formatDateIndo(item.tanggal)}</td>
            <td><strong>${escapeSafeHTML(item.nama)}</strong></td>
            <td><span style="background:rgba(255,255,255,0.05); padding:4px 10px; border-radius:8px; font-size:0.85rem; border:1px solid var(--border-glass);">${item.kategori}</span></td>
            <td><span class="${item.type === 'pemasukan' ? 'text-success' : 'text-danger'}" style="font-weight:700; font-size:0.85rem;">${item.type.toUpperCase()}</span></td>
            <td><strong class="${item.type === 'pemasukan' ? 'text-success' : 'text-danger'}">${formatRupiah(item.nominal)}</strong></td>
            <td>
                <button class="btn-action text-primary" onclick="editTrx('${item.id}')"><i class="fa-solid fa-pen-to-square"></i></button>
                <button class="btn-action text-danger" onclick="hapusTrx('${item.id}')"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function renderTargetsComponentView() {
    const box = document.getElementById('container-goals');
    box.innerHTML = '';

    let income = 0; let expense = 0;
    transaksi.forEach(t => t.type === 'pemasukan' ? income += t.nominal : expense += t.nominal);
    let sisaUang = income - expense;

    if(targets.length === 0) {
        box.innerHTML = `<p style="color:var(--text-muted); padding:1rem 0;">Belum ada target finansial terdaftar.</p>`;
        return;
    }

    targets.forEach((tg, idx) => {
        let percent = Math.min(Math.round((sisaUang / tg.nominal) * 100), 100);
        if (sisaUang <= 0) percent = 0;

        const el = document.createElement('div');
        el.className = 'goal-card';
        el.innerHTML = `
            <div class="goal-header">
                <strong>${escapeSafeHTML(tg.nama)}</strong>
                <button class="btn-action text-danger" style="font-size:1.25rem;" onclick="hapusTarget(${idx})">&times;</button>
            </div>
            <div class="card-footer-text">Goal Capaian: ${formatRupiah(tg.nominal)}</div>
            <div class="progress-bar-container">
                <div class="progress-bar" style="width: ${percent}%"></div>
            </div>
            <div class="section-header-flex" style="margin:0.5rem 0 0 0;">
                <span class="card-footer-text text-primary" style="font-weight:700">${percent}% Progress</span>
                <span class="card-footer-text" style="font-weight:600">Sisa Kas: ${formatRupiah(Math.max(0, sisaUang))}</span>
            </div>
        `;
        box.appendChild(el);
    });
}

// --- STATISTIK DATA INTELLIGENCE & CHART ENGINE ---

function updateSmartAIWawasan() {
    const outList = transaksi.filter(t => t.type === 'pengeluaran');
    if(outList.length === 0) {
        document.getElementById('stat-max-expense').textContent = '-';
        document.getElementById('stat-boros-category').textContent = '-';
        document.getElementById('stat-avg-expense').textContent = 'Rp 0';
        return;
    }

    // 1. Nominal Max
    const maxItem = outList.reduce((m, c) => c.nominal > m.nominal ? c : m, outList[0]);
    document.getElementById('stat-max-expense').textContent = `${maxItem.nama} (${formatRupiah(maxItem.nominal)})`;

    // 2. Kategori Terboros
    const map = {};
    outList.forEach(c => map[c.kategori] = (map[c.kategori] || 0) + c.nominal);
    let topK = ''; let maxK = 0;
    for(let k in map) { if(map[k] > maxK) { maxK = map[k]; topK = k; } }
    document.getElementById('stat-boros-category').textContent = `${topK} (${formatRupiah(maxK)})`;

    // 3. Rata-rata harian
    const totalPengeluaran = outList.reduce((s, c) => s + c.nominal, 0);
    const totalHariUnik = [...new Set(outList.map(c => c.tanggal))].length || 1;
    document.getElementById('stat-avg-expense').textContent = formatRupiah(Math.round(totalPengeluaran / totalHariUnik)) + ' / hari';
}

function renderDashboardDoughnutChart(inc, exp) {
    const canvas = document.getElementById('chart-dashboard');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    if(dbChartInstance) dbChartInstance.destroy();

    // Pastikan chart.js siap (Mengatasi offline error)
    if(typeof Chart === 'undefined') return;

    dbChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Total Income', 'Total Expense'],
            datasets: [{
                data: [inc, exp === 0 && inc === 0 ? 1 : exp],
                backgroundColor: inc === 0 && exp === 0 ? ['#334155', '#334155'] : ['#10b981', '#f43f5e'],
                borderWidth: 0, hoverOffset: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom', labels: { color: document.body.classList.contains('dark-theme') ? '#9ca3af' : '#475569', font: { weight: 600 } } } }
        }
    });
}

function renderStatistikTabCharts() {
    if(typeof Chart === 'undefined') return;

    // Chart Alokasi Pie
    const ctxPie = document.getElementById('chart-pie-pengeluaran').getContext('2d');
    if(pieChartInstance) pieChartInstance.destroy();

    const exps = transaksi.filter(t => t.type === 'pengeluaran');
    const mapKat = {};
    exps.forEach(e => mapKat[e.kategori] = (mapKat[e.kategori] || 0) + e.nominal);

    pieChartInstance = new Chart(ctxPie, {
        type: 'polarArea',
        data: {
            labels: Object.keys(mapKat),
            datasets: [{
                data: Object.values(mapKat),
                backgroundColor: ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#ec4899', '#a855f7', '#64748b']
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: '#9ca3af' } } },
            scales: { r: { grid: { color: 'rgba(255,255,255,0.05)' }, angleLines: { color: 'rgba(255,255,255,0.05)' } } }
        }
    });

    // Chart Bar Tren Bulanan
    const ctxBar = document.getElementById('chart-bar-tren').getContext('2d');
    if(barChartInstance) barChartInstance.destroy();

    const blnArr = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const dataIn = Array(12).fill(0); const dataOut = Array(12).fill(0);

    transaksi.forEach(t => {
        const m = new Date(t.tanggal).getMonth();
        if(t.type === 'pemasukan') dataIn[m] += t.nominal;
        else dataOut[m] += t.nominal;
    });

    barChartInstance = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: blnArr,
            datasets: [
                { label: 'Masuk', data: dataIn, backgroundColor: '#10b981', borderRadius: 6 },
                { label: 'Keluar', data: dataOut, backgroundColor: '#f43f5e', borderRadius: 6 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                x: { ticks: { color: '#9ca3af' }, grid: { display: false } },
                y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255,255,255,0.05)' } }
            },
            plugins: { legend: { labels: { color: '#9ca3af' } } }
        }
    });
}

// --- INTERACTIVE EVENT LISTENERS & LOGIC SECTOR ---

function setupEventListeners() {
    // SECURITY AUTHENTICATION HANDLE
    document.getElementById('form-login').addEventListener('submit', (e) => {
        e.preventDefault();
        const user = document.getElementById('login-username').value;
        const pass = document.getElementById('login-password').value;

        // Validasi Kredensial Admin Anda
        if (user === "Febri" && pass === "15022010") {
            isLoggedIn = true;
            localStorage.setItem('fintrack_is_logged', true);
            showToast('Akses Diterima! Selamat datang Admin Febri.', 'success');
            checkLoginSession();
        } else {
            showToast('Kredensial salah! Akses ditolak.', 'danger');
        }
    });

    // LOGOUT ACTION
    document.getElementById('btn-logout-sidebar').addEventListener('click', () => {
        isLoggedIn = false;
        localStorage.removeItem('fintrack_is_logged');
        showToast('Berhasil keluar dari sesi admin.', 'warning');
        checkLoginSession();
    });

    // Realtime Form Numeric Masking
    document.getElementById('in-nominal').addEventListener('keyup', function() {
        this.value = formatRupiah(this.value);
    });
    document.getElementById('target-nominal').addEventListener('keyup', function() {
        this.value = formatRupiah(this.value);
    });

    // Prevent negative chars keypress
    document.getElementById('in-nominal').addEventListener('keypress', e => { if(['-', 'e', '+'].includes(e.key)) e.preventDefault(); });
    document.getElementById('target-nominal').addEventListener('keypress', e => { if(['-', 'e', '+'].includes(e.key)) e.preventDefault(); });

    // Radio Type Toggle Change
    document.querySelectorAll('input[name="trx-type"]').forEach(r => {
        r.addEventListener('change', (e) => renderKategoriDropdownMenu(e.target.value));
    });

    // Open/Close Modal Trx
    document.getElementById('btn-tambah-modal').addEventListener('click', () => {
        document.getElementById('form-trx').reset();
        document.getElementById('edit-id').value = '';
        document.getElementById('modal-title').textContent = 'Transaksi Baru';
        renderKategoriDropdownMenu('pemasukan');
        document.getElementById('modal-trx').classList.add('active');
    });
    document.getElementById('btn-close-modal').addEventListener('click', () => document.getElementById('modal-trx').classList.remove('active'));

    // Open/Close Modal Target
    document.getElementById('btn-tambah-target').addEventListener('click', () => document.getElementById('modal-target').classList.add('active'));
    document.getElementById('btn-close-target').addEventListener('click', () => document.getElementById('modal-target').classList.remove('active'));

    // Submit Transaksi
    document.getElementById('form-trx').addEventListener('submit', (e) => {
        e.preventDefault();
        saveTransaksiLog();
    });

    // Submit Target Dream
    document.getElementById('form-target').addEventListener('submit', (e) => {
        e.preventDefault();
        const nama = document.getElementById('target-nama').value;
        const nominal = cleanNumericValue(document.getElementById('target-nominal').value);

        if(nominal <= 0) return showToast('Nominal budget sasaran harus valid!', 'danger');

        targets.push({ nama, nominal });
        localStorage.setItem('fintrack_targets', JSON.stringify(targets));
        document.getElementById('modal-target').classList.remove('active');
        document.getElementById('form-target').reset();
        renderTargetsComponentView();
        showToast('Sasaran impian sukses ditambahkan!');
    });

    // Search Engine Filters Pipeline
    document.getElementById('search-trx').addEventListener('input', executeLiveFilters);
    document.getElementById('filter-jenis').addEventListener('change', executeLiveFilters);
    document.getElementById('filter-tanggal').addEventListener('change', executeLiveFilters);

    // Dark Light Switch Theme Handle
    document.getElementById('checkbox-theme').addEventListener('change', (e) => {
        const t = e.target.checked ? 'dark-theme' : 'light-theme';
        document.body.className = t;
        localStorage.setItem('theme', t);
        showToast(`Tema visual ${e.target.checked ? 'Gelap' : 'Terang'} aktif.`);
        renderDashboardCalculations();
    });

    // Save Budget Configuration
    document.getElementById('btn-save-budget').addEventListener('click', () => {
        const v = cleanNumericValue(document.getElementById('input-budget-global').value);
        budgetGlobal = v;
        localStorage.setItem('fintrack_budget', v);
        showToast('Konfigurasi batas plafon pengeluaran disimpan!');
        renderDashboardCalculations();
    });

    // Backup Engine Data (.json)
    document.getElementById('btn-backup-data').addEventListener('click', () => {
        const dump = { transaksi, targets, budgetGlobal };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dump));
        const dl = document.createElement('a');
        dl.setAttribute("href", dataStr);
        dl.setAttribute("download", "FinTrack_Secure_Backup.json");
        dl.click();
    });

    // Reset Factory Database System
    document.getElementById('btn-reset-data').addEventListener('click', () => {
        if(confirm('PERINGATAN KRITIS: Anda akan menghapus total seluruh data finansial? Tindakan ini permanen.')) {
            localStorage.clear();
            transaksi = []; targets = []; budgetGlobal = 0; isLoggedIn = false;
            showToast('Seluruh data pabrik telah terhapus bersi.', 'danger');
            checkLoginSession();
        }
    });

    // Export CSV Engine
    document.getElementById('btn-export-csv').addEventListener('click', () => {
        let csv = "data:text/csv;charset=utf-8,Tanggal,Nama Transaksi,Kategori,Jenis Arus Kas,Nominal Uang\n";
        transaksi.forEach(t => { csv += `${t.tanggal},"${t.nama.replace(/"/g, '""')}",${t.kategori},${t.type},${t.nominal}\n`; });
        const encodedUri = encodeURI(csv);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "Laporan_FinTrack_Pro.csv");
        document.body.appendChild(link); link.click(); document.body.removeChild(link);
    });

    // Print System
    document.getElementById('btn-print').addEventListener('click', () => window.print());
}

// Router Single Page Application Configuration
function setupRouting() {
    const items = document.querySelectorAll('.menu-item, .bottom-item');
    items.forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            const target = el.getAttribute('data-target');

            items.forEach(i => i.classList.remove('active'));
            document.querySelectorAll(`[data-target="${target}"]`).forEach(i => i.classList.add('active'));

            document.querySelectorAll('.app-section').forEach(s => s.classList.remove('active-section'));
            document.getElementById(`sec-${target}`).classList.add('active-section');

            // Lazy render execution on tab click
            if(target === 'transaksi') renderTransaksiTable();
            if(target === 'target') renderTargetsComponentView();
            if(target === 'statistik') renderStatistikTabCharts();
            if(target === 'dashboard') { renderDashboardCalculations(); updateSmartAIWawasan(); }
        });
    });
}

// --- LOGIC PARSER DATA CRUDS ---

function saveTransaksiLog() {
    const id = document.getElementById('edit-id').value;
    const type = document.querySelector('input[name="trx-type"]:checked').value;
    const nama = document.getElementById('in-nama').value;
    const nominal = cleanNumericValue(document.getElementById('in-nominal').value);
    const kategori = document.getElementById('in-kategori').value;
    const tanggal = document.getElementById('in-tanggal').value;
    const catatan = document.getElementById('in-catatan').value;

    if(nominal <= 0) return showToast('Nominal dana transaksi salah / kosong!', 'danger');

    if(id) {
        const idx = transaksi.findIndex(t => t.id === id);
        if(idx !== -1) {
            transaksi[idx] = { id, type, nama, nominal, kategori, tanggal, catatan };
            showToast('Log transaksi diperbarui.');
        }
    } else {
        const nTrx = { id: 'trx_' + Math.random().toString(36).substr(2, 9), type, nama, nominal, kategori, tanggal, catatan };
        transaksi.push(nTrx);
        showToast('Transaksi berhasil dibukukan.');
    }

    localStorage.setItem('fintrack_trx', JSON.stringify(transaksi));
    document.getElementById('modal-trx').classList.remove('active');
    document.getElementById('form-trx').reset();
    renderDashboardCalculations();
    updateSmartAIWawasan();
}

window.editTrx = function(id) {
    const target = transaksi.find(t => t.id === id);
    if(!target) return;

    document.getElementById('edit-id').value = target.id;
    document.getElementById(`type-${target.type}`).checked = true;
    renderKategoriDropdownMenu(target.type);

    document.getElementById('in-nama').value = target.nama;
    document.getElementById('in-nominal').value = formatRupiah(target.nominal);
    document.getElementById('in-kategori').value = target.kategori;
    document.getElementById('in-tanggal').value = target.tanggal;
    document.getElementById('in-catatan').value = target.catatan;

    document.getElementById('modal-title').textContent = 'Modifikasi Ledger';
    document.getElementById('modal-trx').classList.add('add');
    document.getElementById('modal-trx').classList.add('active');
};

window.hapusTrx = function(id) {
    if(confirm('Hapus record data transaksi ini secara permanen dari ledger?')) {
        transaksi = transaksi.filter(t => t.id !== id);
        localStorage.setItem('fintrack_trx', JSON.stringify(transaksi));
        renderTransaksiTable();
        renderDashboardCalculations();
        updateSmartAIWawasan();
        showToast('Transaksi dihapus dari register.', 'warning');
    }
};

window.hapusTarget = function(idx) {
    if(confirm('Batalkan rincian target impian ini?')) {
        targets.splice(idx, 1);
        localStorage.setItem('fintrack_targets', JSON.stringify(targets));
        renderTargetsComponentView();
        showToast('Target impian dianulir.', 'warning');
    }
};

function executeLiveFilters() {
    const query = document.getElementById('search-trx').value.toLowerCase();
    const type = document.getElementById('filter-jenis').value;
    const date = document.getElementById('filter-tanggal').value;

    const res = transaksi.filter(t => {
        const matchQ = t.nama.toLowerCase().includes(query) || t.kategori.toLowerCase().includes(query);
        const matchT = type === 'semua' || t.type === type;
        const matchD = !date || t.tanggal === date;
        return matchQ && matchT && matchD;
    });

    renderTransaksiTable(res);
}

// --- UTILITIES SCRIPT HELPER ---

function showToast(msg, type = 'success') {
    const box = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    let ico = 'fa-circle-check';
    if(type === 'danger') ico = 'fa-circle-exclamation';
    if(type === 'warning') ico = 'fa-triangle-exclamation';

    toast.innerHTML = `<i class="fa-solid ${ico}"></i><span>${msg}</span>`;
    box.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 50);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3800);
}

function formatDateIndo(rawDate) {
    if(!rawDate) return '';
    return new Date(rawDate).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escapeSafeHTML(str) {
    return str.replace(/[&<>'"]/g, t => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));
}