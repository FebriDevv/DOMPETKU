// ============================================
// DOMPETKU - Aplikasi Manajemen Keuangan Pribadi
// Version: 2.0.0 - FULLY FUNCTIONAL
// ============================================

// ============================================
// GLOBAL STATE
// ============================================
let currentUser = null;
let transactions = [];
let targets = [];
let currentPage = 'dashboard';

const categories = {
    income: ['Gaji', 'Bonus', 'Bisnis', 'Investasi', 'Hadiah', 'Freelance', 'Others'],
    expense: ['Makanan', 'Belanja', 'Transportasi', 'Tagihan', 'Hiburan', 'Pendidikan', 'Kesehatan', 'Lainnya']
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

function formatCurrency(amount) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function getCurrentDate() {
    return new Date().toISOString().split('T')[0];
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️'}</span>
        <span style="flex:1">${message}</span>
    `;
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            if (container.contains(toast)) container.removeChild(toast);
        }, 300);
    }, 3000);
}

function showModal(message, onConfirm) {
    const modal = document.getElementById('modal');
    const modalMessage = document.getElementById('modalMessage');
    const confirmBtn = document.getElementById('modalConfirm');
    const cancelBtn = document.getElementById('modalCancel');
    
    if (!modal || !modalMessage) return;
    
    modalMessage.textContent = message;
    modal.style.display = 'flex';
    
    const handleConfirm = () => {
        modal.style.display = 'none';
        if (onConfirm) onConfirm();
        confirmBtn.removeEventListener('click', handleConfirm);
        cancelBtn.removeEventListener('click', handleCancel);
    };
    
    const handleCancel = () => {
        modal.style.display = 'none';
        confirmBtn.removeEventListener('click', handleConfirm);
        cancelBtn.removeEventListener('click', handleCancel);
    };
    
    confirmBtn.removeEventListener('click', handleConfirm);
    cancelBtn.removeEventListener('click', handleCancel);
    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
}

function closeModal() {
    const modal = document.getElementById('modal');
    if (modal) modal.style.display = 'none';
}

// ============================================
// DATA MANAGEMENT
// ============================================

function saveUsers(users) {
    localStorage.setItem('users', JSON.stringify(users));
}

function getUsers() {
    return JSON.parse(localStorage.getItem('users') || '[]');
}

function saveTransactions() {
    if (currentUser) {
        localStorage.setItem(`transactions_${currentUser.id}`, JSON.stringify(transactions));
    }
}

function saveTargets() {
    if (currentUser) {
        localStorage.setItem(`targets_${currentUser.id}`, JSON.stringify(targets));
    }
}

function loadUserData() {
    if (currentUser) {
        const savedTransactions = localStorage.getItem(`transactions_${currentUser.id}`);
        const savedTargets = localStorage.getItem(`targets_${currentUser.id}`);
        transactions = savedTransactions ? JSON.parse(savedTransactions) : [];
        targets = savedTargets ? JSON.parse(savedTargets) : [];
    }
}

// ============================================
// AUTH FUNCTIONS
// ============================================

function registerUser(name, username, email, password, confirmPassword) {
    if (!name || !username || !email || !password || !confirmPassword) {
        showToast('Semua field harus diisi!', 'error');
        return false;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showToast('Format email tidak valid!', 'error');
        return false;
    }
    
    if (password.length < 8) {
        showToast('Password minimal 8 karakter!', 'error');
        return false;
    }
    
    if (password !== confirmPassword) {
        showToast('Password tidak sama!', 'error');
        return false;
    }
    
    const users = getUsers();
    
    if (users.some(u => u.username === username)) {
        showToast('Username sudah digunakan!', 'error');
        return false;
    }
    
    if (users.some(u => u.email === email)) {
        showToast('Email sudah terdaftar!', 'error');
        return false;
    }
    
    const newUser = {
        id: generateId(),
        name,
        username,
        email,
        password,
        photo: null,
        createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    saveUsers(users);
    showToast('Registrasi berhasil! Silakan login.', 'success');
    switchAuth('login');
    return true;
}

function loginUser(identifier, password, rememberMe) {
    if (!identifier || !password) {
        showToast('Username/Email dan password harus diisi!', 'error');
        return false;
    }
    
    const users = getUsers();
    const user = users.find(u => (u.username === identifier || u.email === identifier) && u.password === password);
    
    if (!user) {
        showToast('Username/Email atau password salah!', 'error');
        return false;
    }
    
    currentUser = user;
    
    if (rememberMe) {
        localStorage.setItem('rememberedUser', JSON.stringify({ identifier, password }));
    } else {
        localStorage.removeItem('rememberedUser');
    }
    
    loadUserData();
    showToast('Login berhasil! Selamat datang kembali.', 'success');
    initApp();
    return true;
}

function logoutUser() {
    showModal('Apakah Anda yakin ingin logout?', () => {
        currentUser = null;
        transactions = [];
        targets = [];
        document.getElementById('appContainer').style.display = 'none';
        document.getElementById('authContainer').style.display = 'flex';
        showToast('Anda telah logout.', 'success');
    });
}

function checkRememberedUser() {
    const remembered = localStorage.getItem('rememberedUser');
    if (remembered) {
        const { identifier, password } = JSON.parse(remembered);
        const loginUsername = document.getElementById('loginUsername');
        const loginPassword = document.getElementById('loginPassword');
        const rememberMe = document.getElementById('rememberMe');
        if (loginUsername) loginUsername.value = identifier;
        if (loginPassword) loginPassword.value = password;
        if (rememberMe) rememberMe.checked = true;
    }
}

function switchAuth(form) {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (form === 'login') {
        if (loginForm) loginForm.classList.add('active');
        if (registerForm) registerForm.classList.remove('active');
    } else {
        if (loginForm) loginForm.classList.remove('active');
        if (registerForm) registerForm.classList.add('active');
    }
}

// ============================================
// TRANSACTION FUNCTIONS
// ============================================

function addTransaction(title, amount, type, category, date, note) {
    if (!title || !amount || !category || !date) {
        showToast('Field penting harus diisi!', 'error');
        return false;
    }
    
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
        showToast('Nominal harus berupa angka positif!', 'error');
        return false;
    }
    
    const transaction = {
        id: generateId(),
        userId: currentUser.id,
        title,
        amount: amountNum,
        type,
        category,
        date,
        note: note || '',
        createdAt: new Date().toISOString()
    };
    
    transactions.push(transaction);
    saveTransactions();
    showToast('Transaksi berhasil ditambahkan!', 'success');
    loadPage(currentPage);
    return true;
}

function deleteTransaction(id) {
    showModal('Yakin ingin menghapus transaksi ini?', () => {
        transactions = transactions.filter(t => t.id !== id);
        saveTransactions();
        showToast('Transaksi berhasil dihapus!', 'success');
        loadPage(currentPage);
    });
}

function getTotalIncome() {
    return transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
}

function getTotalExpense() {
    return transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
}

function getBalance() {
    return getTotalIncome() - getTotalExpense();
}

function getCategoryStats(type) {
    const stats = {};
    transactions.filter(t => t.type === type).forEach(t => {
        stats[t.category] = (stats[t.category] || 0) + t.amount;
    });
    return stats;
}

function getTransactionsByMonth(year, month) {
    return transactions.filter(t => {
        const date = new Date(t.date);
        return date.getFullYear() === year && date.getMonth() === month;
    });
}

// ============================================
// TARGET FUNCTIONS
// ============================================

function addTarget(name, amount) {
    if (!name || !amount) {
        showToast('Nama dan nominal target harus diisi!', 'error');
        return false;
    }
    
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
        showToast('Nominal harus berupa angka positif!', 'error');
        return false;
    }
    
    const target = {
        id: generateId(),
        userId: currentUser.id,
        name,
        amount: amountNum,
        saved: 0,
        createdAt: new Date().toISOString()
    };
    
    targets.push(target);
    saveTargets();
    showToast('Target berhasil ditambahkan!', 'success');
    loadPage('targets');
    return true;
}

function updateTargetSaved(targetId, savedAmount) {
    const target = targets.find(t => t.id === targetId);
    if (target) {
        const savedNum = parseFloat(savedAmount);
        if (!isNaN(savedNum) && savedNum >= 0) {
            target.saved = Math.min(savedNum, target.amount);
            saveTargets();
            showToast('Progress target diperbarui!', 'success');
            loadPage('targets');
        }
    }
}

function deleteTarget(targetId) {
    showModal('Yakin ingin menghapus target ini?', () => {
        targets = targets.filter(t => t.id !== targetId);
        saveTargets();
        showToast('Target berhasil dihapus!', 'success');
        loadPage('targets');
    });
}

function getTargetProgress(target) {
    return (target.saved / target.amount) * 100;
}

// ============================================
// PROFILE FUNCTIONS
// ============================================

function updateProfile(name, photo) {
    if (!name) {
        showToast('Nama tidak boleh kosong!', 'error');
        return false;
    }
    
    const users = getUsers();
    const userIndex = users.findIndex(u => u.id === currentUser.id);
    
    if (userIndex !== -1) {
        users[userIndex].name = name;
        if (photo) users[userIndex].photo = photo;
        saveUsers(users);
        currentUser = users[userIndex];
        showToast('Profile berhasil diperbarui!', 'success');
        loadPage('profile');
        return true;
    }
    return false;
}

function updatePassword(oldPassword, newPassword, confirmPassword) {
    if (!oldPassword || !newPassword || !confirmPassword) {
        showToast('Semua field password harus diisi!', 'error');
        return false;
    }
    
    if (currentUser.password !== oldPassword) {
        showToast('Password lama salah!', 'error');
        return false;
    }
    
    if (newPassword.length < 8) {
        showToast('Password baru minimal 8 karakter!', 'error');
        return false;
    }
    
    if (newPassword !== confirmPassword) {
        showToast('Password baru tidak sama!', 'error');
        return false;
    }
    
    const users = getUsers();
    const userIndex = users.findIndex(u => u.id === currentUser.id);
    
    if (userIndex !== -1) {
        users[userIndex].password = newPassword;
        saveUsers(users);
        currentUser.password = newPassword;
        showToast('Password berhasil diubah!', 'success');
        document.getElementById('oldPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmNewPassword').value = '';
        return true;
    }
    return false;
}

// ============================================
// EXPORT FUNCTIONS
// ============================================

function exportToJSON() {
    const data = {
        user: {
            name: currentUser.name,
            username: currentUser.username,
            email: currentUser.email
        },
        transactions: transactions,
        targets: targets,
        exportDate: new Date().toISOString()
    };
    
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dompetku_export_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data berhasil diekspor!', 'success');
}

function printReport() {
    const printWindow = window.open('', '_blank');
    const income = getTotalIncome();
    const expense = getTotalExpense();
    const balance = getBalance();
    
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Laporan Keuangan - DOMPETKU</title>
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body { font-family: Arial, sans-serif; padding: 40px; background: #f5f5f5; }
                .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 20px; }
                h1 { color: #6366f1; margin-bottom: 10px; }
                h2 { margin: 20px 0 10px 0; color: #333; }
                .summary { display: flex; gap: 20px; margin: 30px 0; flex-wrap: wrap; }
                .card { background: linear-gradient(135deg, #667eea, #764ba2); padding: 20px; border-radius: 15px; color: white; flex: 1; min-width: 200px; }
                .card h3 { margin-bottom: 10px; font-size: 14px; opacity: 0.9; }
                .card p { font-size: 24px; font-weight: bold; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
                th { background: #f0f0f0; }
                .positive { color: #10b981; }
                .negative { color: #ef4444; }
                .footer { margin-top: 30px; text-align: center; color: #666; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>📊 DOMPETKU - Laporan Keuangan</h1>
                <p>Periode: Seluruh waktu | Dicetak: ${new Date().toLocaleString('id-ID')}</p>
                <p>User: ${currentUser.name} (@${currentUser.username})</p>
                
                <div class="summary">
                    <div class="card"><h3>Total Pemasukan</h3><p>${formatCurrency(income)}</p></div>
                    <div class="card"><h3>Total Pengeluaran</h3><p>${formatCurrency(expense)}</p></div>
                    <div class="card"><h3>Saldo Saat Ini</h3><p>${formatCurrency(balance)}</p></div>
                </div>
                
                <h2>📝 Riwayat Transaksi</h2>
                <table>
                    <thead><tr><th>Tanggal</th><th>Judul</th><th>Kategori</th><th>Jenis</th><th>Nominal</th></tr></thead>
                    <tbody>
                        ${transactions.sort((a,b) => new Date(b.date) - new Date(a.date)).map(t => `
                            <tr>
                                <td>${formatDate(t.date)}</td>
                                <td>${t.title}</td>
                                <td>${t.category}</td>
                                <td>${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td>
                                <td class="${t.type === 'income' ? 'positive' : 'negative'}">${formatCurrency(t.amount)}</td>
                            </tr>
                        `).join('')}
                        ${transactions.length === 0 ? '<tr><td colspan="5" style="text-align:center">Belum ada transaksi</td></tr>' : ''}
                    </tbody>
                </table>
                
                ${targets.length > 0 ? `
                    <h2>🎯 Target Keuangan</h2>
                    <table>
                        <thead><tr><th>Target</th><th>Target Nominal</th><th>Terkumpul</th><th>Progress</th></tr></thead>
                        <tbody>
                            ${targets.map(t => `
                                <tr>
                                    <td>${t.name}</td>
                                    <td>${formatCurrency(t.amount)}</td>
                                    <td>${formatCurrency(t.saved)}</td>
                                    <td>${getTargetProgress(t).toFixed(1)}%</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : ''}
                
                <div class="footer">
                    <p>Laporan ini dibuat secara otomatis oleh DOMPETKU</p>
                    <p>&copy; 2024 DOMPETKU - Manajemen Keuangan Pribadi</p>
                </div>
            </div>
        </body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.print();
    showToast('Laporan siap dicetak!', 'success');
}

// ============================================
// THEME FUNCTIONS
// ============================================

function toggleTheme() {
    const currentTheme = document.body.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) themeBtn.textContent = newTheme === 'light' ? '🌙' : '☀️';
    showToast(`Mode ${newTheme === 'light' ? 'Terang' : 'Gelap'} diaktifkan`, 'success');
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.body.setAttribute('data-theme', savedTheme);
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) themeBtn.textContent = savedTheme === 'light' ? '🌙' : '☀️';
}

// ============================================
// UI RENDERING
// ============================================

function animateNumber(element, start, end, duration = 1000) {
    if (!element) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const current = Math.floor(progress * (end - start) + start);
        element.textContent = formatCurrency(current);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

function renderDashboard() {
    const income = getTotalIncome();
    const expense = getTotalExpense();
    const balance = getBalance();
    const recentTransactions = [...transactions].sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
    
    const html = `
        <div class="page-header">
            <h1>Dashboard</h1>
            <p>Selamat datang kembali, ${currentUser.name}!</p>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <h3>💳 Saldo Saat Ini</h3>
                <div class="stat-amount" id="balanceAmount">${formatCurrency(0)}</div>
            </div>
            <div class="stat-card">
                <h3>📈 Total Pemasukan</h3>
                <div class="stat-amount positive" id="incomeAmount">${formatCurrency(0)}</div>
            </div>
            <div class="stat-card">
                <h3>📉 Total Pengeluaran</h3>
                <div class="stat-amount negative" id="expenseAmount">${formatCurrency(0)}</div>
            </div>
        </div>
        
        <div class="card">
            <h3>📋 Transaksi Terbaru</h3>
            ${recentTransactions.length === 0 ? `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <p>Belum ada transaksi. Yuk tambah transaksi pertama Anda!</p>
                    <div style="display: flex; gap: 10px; justify-content: center; margin-top: 15px;">
                        <button class="btn-primary" onclick="showAddTransactionModal('income')">+ Tambah Pemasukan</button>
                        <button class="btn-secondary" onclick="showAddTransactionModal('expense')">+ Tambah Pengeluaran</button>
                    </div>
                </div>
            ` : `
                <div class="transaction-table-container">
                    <table class="transaction-table">
                        <thead>
                            <tr><th>Tanggal</th><th>Judul</th><th>Kategori</th><th>Jenis</th><th>Nominal</th><th>Aksi</th></tr>
                        </thead>
                        <tbody>
                            ${recentTransactions.map(t => `
                                <tr>
                                    <td>${formatDate(t.date)}</td>
                                    <td>${t.title}</td>
                                    <td>${t.category}</td>
                                    <td><span class="badge ${t.type === 'income' ? 'badge-income' : 'badge-expense'}">${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                                    <td class="${t.type === 'income' ? 'positive' : 'negative'}">${formatCurrency(t.amount)}</td>
                                    <td><button class="delete-btn" onclick="deleteTransaction('${t.id}')">🗑️</button></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="text-align: center; margin-top: 20px;">
                    <button class="btn-secondary" onclick="loadPage('transactions')">Lihat Semua Transaksi</button>
                </div>
            `}
        </div>
    `;
    
    document.getElementById('pageContent').innerHTML = html;
    
    animateNumber(document.getElementById('balanceAmount'), 0, balance);
    animateNumber(document.getElementById('incomeAmount'), 0, income);
    animateNumber(document.getElementById('expenseAmount'), 0, expense);
}

function renderIncome() {
    const incomeTransactions = transactions.filter(t => t.type === 'income');
    const totalIncome = getTotalIncome();
    
    const html = `
        <div class="page-header">
            <h1>💰 Pemasukan</h1>
            <button class="btn-primary" onclick="showAddTransactionModal('income')">+ Tambah Pemasukan</button>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <h3>Total Pemasukan</h3>
                <div class="stat-amount positive">${formatCurrency(totalIncome)}</div>
            </div>
            <div class="stat-card">
                <h3>Jumlah Transaksi</h3>
                <div class="stat-amount">${incomeTransactions.length}</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Riwayat Pemasukan</h3>
            ${incomeTransactions.length === 0 ? `
                <div class="empty-state">
                    <div class="empty-state-icon">💰</div>
                    <p>Belum ada pemasukan. Yuk catat pemasukan Anda!</p>
                </div>
            ` : `
                <div class="transaction-table-container">
                    <table class="transaction-table">
                        <thead><tr><th>Tanggal</th><th>Judul</th><th>Kategori</th><th>Nominal</th><th>Catatan</th><th>Aksi</th></tr></thead>
                        <tbody>
                            ${incomeTransactions.sort((a,b) => new Date(b.date) - new Date(a.date)).map(t => `
                                <tr>
                                    <td>${formatDate(t.date)}</td>
                                    <td>${t.title}</td>
                                    <td>${t.category}</td>
                                    <td class="positive">${formatCurrency(t.amount)}</td>
                                    <td>${t.note || '-'}</td>
                                    <td><button class="delete-btn" onclick="deleteTransaction('${t.id}')">🗑️</button></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `}
        </div>
    `;
    
    document.getElementById('pageContent').innerHTML = html;
}

function renderExpense() {
    const expenseTransactions = transactions.filter(t => t.type === 'expense');
    const totalExpense = getTotalExpense();
    
    const html = `
        <div class="page-header">
            <h1>💸 Pengeluaran</h1>
            <button class="btn-primary" onclick="showAddTransactionModal('expense')">+ Tambah Pengeluaran</button>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card">
                <h3>Total Pengeluaran</h3>
                <div class="stat-amount negative">${formatCurrency(totalExpense)}</div>
            </div>
            <div class="stat-card">
                <h3>Jumlah Transaksi</h3>
                <div class="stat-amount">${expenseTransactions.length}</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Riwayat Pengeluaran</h3>
            ${expenseTransactions.length === 0 ? `
                <div class="empty-state">
                    <div class="empty-state-icon">💸</div>
                    <p>Belum ada pengeluaran. Yuk catat pengeluaran Anda!</p>
                </div>
            ` : `
                <div class="transaction-table-container">
                    <table class="transaction-table">
                        <thead><tr><th>Tanggal</th><th>Judul</th><th>Kategori</th><th>Nominal</th><th>Catatan</th><th>Aksi</th></tr></thead>
                        <tbody>
                            ${expenseTransactions.sort((a,b) => new Date(b.date) - new Date(a.date)).map(t => `
                                <tr>
                                    <td>${formatDate(t.date)}</td>
                                    <td>${t.title}</td>
                                    <td>${t.category}</td>
                                    <td class="negative">${formatCurrency(t.amount)}</td>
                                    <td>${t.note || '-'}</td>
                                    <td><button class="delete-btn" onclick="deleteTransaction('${t.id}')">🗑️</button></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `}
        </div>
    `;
    
    document.getElementById('pageContent').innerHTML = html;
}

function renderTransactions() {
    let filteredTransactions = [...transactions];
    let searchTerm = '';
    let typeFilter = 'all';
    let sortBy = 'date-desc';
    
    const applyFilters = () => {
        let result = [...transactions];
        if (searchTerm) {
            result = result.filter(t => 
                t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        if (typeFilter !== 'all') result = result.filter(t => t.type === typeFilter);
        
        switch(sortBy) {
            case 'date-asc': result.sort((a,b) => new Date(a.date) - new Date(b.date)); break;
            case 'date-desc': result.sort((a,b) => new Date(b.date) - new Date(a.date)); break;
            case 'amount-asc': result.sort((a,b) => a.amount - b.amount); break;
            case 'amount-desc': result.sort((a,b) => b.amount - a.amount); break;
        }
        filteredTransactions = result;
        renderTable();
    };
    
    const renderTable = () => {
        const tbody = document.getElementById('transactionsTableBody');
        if (!tbody) return;
        
        if (filteredTransactions.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:40px;"><div class="empty-state"><div class="empty-state-icon">📭</div><p>Tidak ada transaksi</p></div></td></tr>`;
            return;
        }
        
        tbody.innerHTML = filteredTransactions.map((t, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${t.title}</td>
                <td><span class="badge ${t.type === 'income' ? 'badge-income' : 'badge-expense'}">${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span></td>
                <td class="${t.type === 'income' ? 'positive' : 'negative'}">${formatCurrency(t.amount)}</td>
                <td>${t.category}</td>
                <td>${formatDate(t.date)}</td>
                <td><button class="delete-btn" onclick="deleteTransaction('${t.id}')">🗑️</button></td>
            </tr>
        `).join('');
    };
    
    const html = `
        <div class="page-header">
            <h1>📝 Semua Transaksi</h1>
            <div style="display: flex; gap: 10px;">
                <button class="btn-primary" onclick="showAddTransactionModal('income')">+ Pemasukan</button>
                <button class="btn-secondary" onclick="showAddTransactionModal('expense')">+ Pengeluaran</button>
            </div>
        </div>
        
        <div class="card">
            <div class="search-filter-bar">
                <input type="text" id="searchInput" class="search-input" placeholder="🔍 Cari transaksi...">
                <select id="typeFilter" class="filter-select">
                    <option value="all">Semua Jenis</option>
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                </select>
                <select id="sortBy" class="filter-select">
                    <option value="date-desc">Terbaru</option>
                    <option value="date-asc">Terlama</option>
                    <option value="amount-desc">Nominal Tertinggi</option>
                    <option value="amount-asc">Nominal Terendah</option>
                </select>
            </div>
            
            <div class="transaction-table-container">
                <table class="transaction-table">
                    <thead><tr><th>No</th><th>Nama</th><th>Jenis</th><th>Nominal</th><th>Kategori</th><th>Tanggal</th><th>Aksi</th></tr></thead>
                    <tbody id="transactionsTableBody"></tbody>
                </table>
            </div>
        </div>
    `;
    
    document.getElementById('pageContent').innerHTML = html;
    
    document.getElementById('searchInput').addEventListener('input', (e) => { searchTerm = e.target.value; applyFilters(); });
    document.getElementById('typeFilter').addEventListener('change', (e) => { typeFilter = e.target.value; applyFilters(); });
    document.getElementById('sortBy').addEventListener('change', (e) => { sortBy = e.target.value; applyFilters(); });
    applyFilters();
}

function renderStatistics() {
    const incomeByCategory = getCategoryStats('income');
    const expenseByCategory = getCategoryStats('expense');
    const totalIncome = getTotalIncome();
    const totalExpense = getTotalExpense();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const currentYear = new Date().getFullYear();
    const monthlyData = [];
    
    for (let i = 0; i < 12; i++) {
        const monthTransactions = getTransactionsByMonth(currentYear, i);
        const income = monthTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
        const expense = monthTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
        monthlyData.push({ income, expense });
    }
    
    const maxAmount = Math.max(...monthlyData.flatMap(d => [d.income, d.expense]), 1);
    
    const html = `
        <div class="page-header">
            <h1>📊 Statistik Keuangan</h1>
            <p>Tahun ${currentYear}</p>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card"><h3>Total Pemasukan</h3><div class="stat-amount positive">${formatCurrency(totalIncome)}</div></div>
            <div class="stat-card"><h3>Total Pengeluaran</h3><div class="stat-amount negative">${formatCurrency(totalExpense)}</div></div>
            <div class="stat-card"><h3>Rata-rata/Bulan</h3><div class="stat-amount">${formatCurrency(totalExpense / 12)}</div></div>
        </div>
        
        <div class="card">
            <h3>📈 Grafik Bulanan</h3>
            <div class="chart-container">
                <canvas id="monthlyChart" width="800" height="400"></canvas>
            </div>
        </div>
        
        <div class="stats-grid">
            <div class="card">
                <h3>📊 Kategori Pemasukan</h3>
                ${Object.entries(incomeByCategory).length === 0 ? '<p>Belum ada data</p>' : 
                    Object.entries(incomeByCategory).map(([cat, amount]) => `
                        <div style="margin-bottom: 15px;">
                            <div style="display:flex; justify-content:space-between; margin-bottom:5px;"><span>${cat}</span><span>${formatCurrency(amount)}</span></div>
                            <div class="progress-container"><div class="progress-bar" style="width: ${(amount / totalIncome) * 100}%; background: linear-gradient(90deg, #10b981, #34d399);">${((amount / totalIncome) * 100).toFixed(1)}%</div></div>
                        </div>
                    `).join('')}
            </div>
            <div class="card">
                <h3>📊 Kategori Pengeluaran</h3>
                ${Object.entries(expenseByCategory).length === 0 ? '<p>Belum ada data</p>' :
                    Object.entries(expenseByCategory).map(([cat, amount]) => `
                        <div style="margin-bottom: 15px;">
                            <div style="display:flex; justify-content:space-between; margin-bottom:5px;"><span>${cat}</span><span>${formatCurrency(amount)}</span></div>
                            <div class="progress-container"><div class="progress-bar" style="width: ${(amount / totalExpense) * 100}%; background: linear-gradient(90deg, #ef4444, #f87171);">${((amount / totalExpense) * 100).toFixed(1)}%</div></div>
                        </div>
                    `).join('')}
            </div>
        </div>
    `;
    
    document.getElementById('pageContent').innerHTML = html;
    
    // Draw chart
    setTimeout(() => {
        const canvas = document.getElementById('monthlyChart');
        if (canvas) {
            const ctx = canvas.getContext('2d');
            const container = canvas.parentElement;
            canvas.width = container.clientWidth;
            canvas.height = 400;
            
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const margin = { top: 20, right: 20, bottom: 50, left: 50 };
            const chartWidth = canvas.width - margin.left - margin.right;
            const chartHeight = canvas.height - margin.top - margin.bottom;
            
            ctx.strokeStyle = '#666';
            ctx.fillStyle = '#666';
            ctx.beginPath();
            ctx.moveTo(margin.left, margin.top);
            ctx.lineTo(margin.left, canvas.height - margin.bottom);
            ctx.lineTo(canvas.width - margin.right, canvas.height - margin.bottom);
            ctx.stroke();
            
            const barWidth = chartWidth / 24;
            monthlyData.forEach((data, i) => {
                const incomeHeight = (data.income / maxAmount) * chartHeight;
                const expenseHeight = (data.expense / maxAmount) * chartHeight;
                const x = margin.left + (i * barWidth * 2);
                
                ctx.fillStyle = '#10b981';
                ctx.fillRect(x, canvas.height - margin.bottom - incomeHeight, barWidth - 2, incomeHeight);
                ctx.fillStyle = '#ef4444';
                ctx.fillRect(x + barWidth, canvas.height - margin.bottom - expenseHeight, barWidth - 2, expenseHeight);
            });
            
            ctx.fillStyle = '#888';
            ctx.font = '10px Arial';
            months.forEach((month, i) => {
                const x = margin.left + (i * barWidth * 2) + barWidth;
                ctx.fillText(month, x - 10, canvas.height - margin.bottom + 20);
            });
        }
    }, 100);
}

function renderTargets() {
    const html = `
        <div class="page-header">
            <h1>🎯 Target Keuangan</h1>
            <button class="btn-primary" onclick="showAddTargetModal()">+ Tambah Target</button>
        </div>
        
        <div id="targetsList">
            ${targets.length === 0 ? `
                <div class="empty-state">
                    <div class="empty-state-icon">🎯</div>
                    <p>Belum ada target keuangan. Buat target pertamamu!</p>
                </div>
            ` : targets.map(target => {
                const progress = getTargetProgress(target);
                return `
                    <div class="target-card">
                        <div class="target-info">
                            <span class="target-name">🎯 ${target.name}</span>
                            <span class="target-amount">${formatCurrency(target.saved)} / ${formatCurrency(target.amount)}</span>
                        </div>
                        <div class="progress-container">
                            <div class="progress-bar" style="width: ${progress}%">${progress.toFixed(1)}%</div>
                        </div>
                        <div class="form-actions" style="margin-top: 15px;">
                            <input type="number" id="saved_${target.id}" placeholder="Jumlah terkumpul" class="search-input" value="${target.saved}">
                            <button class="btn-primary" onclick="updateTargetSaved('${target.id}', document.getElementById('saved_${target.id}').value)">Update</button>
                            <button class="btn-danger" onclick="deleteTarget('${target.id}')">Hapus</button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
    document.getElementById('pageContent').innerHTML = html;
}

function renderProfile() {
    const html = `
        <div class="page-header"><h1>👤 Profile Saya</h1></div>
        <div class="card">
            <div class="profile-photo">
                <div class="photo-placeholder" onclick="document.getElementById('photoInput').click()">${currentUser.photo ? `<img src="${currentUser.photo}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">` : '👤'}</div>
                <input type="file" id="photoInput" accept="image/*" style="display:none;">
            </div>
            <div class="form-group"><label>Nama Lengkap</label><input type="text" id="profileName" value="${currentUser.name}"></div>
            <div class="form-group"><label>Username</label><input type="text" value="${currentUser.username}" disabled></div>
            <div class="form-group"><label>Email</label><input type="email" value="${currentUser.email}" disabled></div>
            <div class="form-group"><label>Member Sejak</label><input type="text" value="${formatDate(currentUser.createdAt)}" disabled></div>
            <button class="btn-primary" onclick="updateProfile(document.getElementById('profileName').value, currentUser.photo)">Simpan Perubahan</button>
        </div>
        
        <div class="card" style="margin-top:20px;">
            <h3>🔒 Ubah Password</h3>
            <div class="form-group"><input type="password" id="oldPassword" placeholder="Password Lama"></div>
            <div class="form-group"><input type="password" id="newPassword" placeholder="Password Baru (min. 8 karakter)"></div>
            <div class="form-group"><input type="password" id="confirmNewPassword" placeholder="Konfirmasi Password Baru"></div>
            <button class="btn-primary" onclick="updatePassword(document.getElementById('oldPassword').value, document.getElementById('newPassword').value, document.getElementById('confirmNewPassword').value)">Ubah Password</button>
        </div>
    `;
    document.getElementById('pageContent').innerHTML = html;
    
    document.getElementById('photoInput').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                currentUser.photo = event.target.result;
                updateProfile(currentUser.name, currentUser.photo);
            };
            reader.readAsDataURL(file);
        }
    });
}

function renderSettings() {
    const html = `
        <div class="page-header"><h1>⚙️ Pengaturan</h1></div>
        <div class="card"><h3>🎨 Tema</h3><button class="btn-primary" onclick="toggleTheme()">Ganti Tema</button></div>
        <div class="card" style="margin-top:20px;"><h3>📦 Data & Ekspor</h3><div class="form-actions"><button class="btn-primary" onclick="exportToJSON()">Ekspor ke JSON</button><button class="btn-primary" onclick="printReport()">Cetak Laporan</button></div></div>
        <div class="card" style="margin-top:20px;"><h3>ℹ️ Tentang Aplikasi</h3><p><strong>DOMPETKU</strong> - Aplikasi Manajemen Keuangan Pribadi Premium</p><p>Versi 2.0.0</p><p>© 2024 DOMPETKU. All rights reserved.</p></div>
    `;
    document.getElementById('pageContent').innerHTML = html;
}

// ============================================
// MODAL HANDLERS
// ============================================

function showAddTransactionModal(type) {
    const categoriesList = type === 'income' ? categories.income : categories.expense;
    const modalHtml = `
        <div id="transactionModal" class="modal" style="display:flex;">
            <div class="modal-content" style="max-width:500px; width:90%;">
                <h3>${type === 'income' ? 'Tambah Pemasukan' : 'Tambah Pengeluaran'}</h3>
                <div class="form-group"><input type="text" id="transactionTitle" placeholder="Nama transaksi"></div>
                <div class="form-group"><input type="number" id="transactionAmount" placeholder="Nominal"></div>
                <div class="form-group"><select id="transactionCategory"><option value="">Pilih kategori</option>${categoriesList.map(cat => `<option value="${cat}">${cat}</option>`).join('')}</select></div>
                <div class="form-group"><input type="date" id="transactionDate" value="${getCurrentDate()}"></div>
                <div class="form-group"><textarea id="transactionNote" placeholder="Catatan (opsional)" rows="3"></textarea></div>
                <div class="modal-buttons">
                    <button class="btn-primary" onclick="addTransactionAndClose(document.getElementById('transactionTitle').value, document.getElementById('transactionAmount').value, '${type}', document.getElementById('transactionCategory').value, document.getElementById('transactionDate').value, document.getElementById('transactionNote').value)">Simpan</button>
                    <button class="btn-secondary" onclick="closeTransactionModal()">Batal</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closeTransactionModal() {
    const modal = document.getElementById('transactionModal');
    if (modal) modal.remove();
}

function addTransactionAndClose(title, amount, type, category, date, note) {
    if (addTransaction(title, amount, type, category, date, note)) {
        closeTransactionModal();
    }
}

function showAddTargetModal() {
    const modalHtml = `
        <div id="targetModal" class="modal" style="display:flex;">
            <div class="modal-content" style="max-width:400px; width:90%;">
                <h3>Tambah Target Keuangan</h3>
                <div class="form-group"><input type="text" id="targetName" placeholder="Nama target"></div>
                <div class="form-group"><input type="number" id="targetAmount" placeholder="Nominal target"></div>
                <div class="modal-buttons">
                    <button class="btn-primary" onclick="addTargetAndClose(document.getElementById('targetName').value, document.getElementById('targetAmount').value)">Simpan</button>
                    <button class="btn-secondary" onclick="closeTargetModal()">Batal</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closeTargetModal() {
    const modal = document.getElementById('targetModal');
    if (modal) modal.remove();
}

function addTargetAndClose(name, amount) {
    if (addTarget(name, amount)) {
        closeTargetModal();
    }
}

// ============================================
// NAVIGATION
// ============================================

function loadPage(page) {
    currentPage = page;
    
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-page') === page) item.classList.add('active');
    });
    
    switch(page) {
        case 'dashboard': renderDashboard(); break;
        case 'income': renderIncome(); break;
        case 'expense': renderExpense(); break;
        case 'transactions': renderTransactions(); break;
        case 'statistics': renderStatistics(); break;
        case 'targets': renderTargets(); break;
        case 'profile': renderProfile(); break;
        case 'settings': renderSettings(); break;
        default: renderDashboard();
    }
    
    if (window.innerWidth <= 768) document.querySelector('.sidebar')?.classList.remove('open');
}

// ============================================
// INITIALIZATION
// ============================================

function initApp() {
    document.getElementById('authContainer').style.display = 'none';
    document.getElementById('appContainer').style.display = 'flex';
    loadTheme();
    loadPage('dashboard');
    
    const monthlyExpense = getTransactionsByMonth(new Date().getFullYear(), new Date().getMonth())
        .filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = getTotalIncome();
    if (monthlyExpense > totalIncome * 0.7 && totalIncome > 0) {
        showToast('⚠️ Pengeluaran bulan ini sudah melebihi 70% dari total pemasukan!', 'warning');
    }
}

function setupEventListeners() {
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const themeToggle = document.getElementById('themeToggle');
    const mobileToggle = document.getElementById('mobileMenuToggle');
    
    if (loginBtn) loginBtn.addEventListener('click', () => {
        loginUser(document.getElementById('loginUsername').value, document.getElementById('loginPassword').value, document.getElementById('rememberMe').checked);
    });
    
    if (registerBtn) registerBtn.addEventListener('click', () => {
        registerUser(document.getElementById('regName').value, document.getElementById('regUsername').value, document.getElementById('regEmail').value, document.getElementById('regPassword').value, document.getElementById('regConfirmPassword').value);
    });
    
    if (logoutBtn) logoutBtn.addEventListener('click', logoutUser);
    if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
    if (mobileToggle) {
        mobileToggle.addEventListener('click', () => document.querySelector('.sidebar')?.classList.toggle('open'));
    }
    
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = document.getElementById(btn.getAttribute('data-target'));
            if (target) {
                target.type = target.type === 'password' ? 'text' : 'password';
                btn.textContent = target.type === 'password' ? '👁️' : '🙈';
            }
        });
    });
    
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.getAttribute('data-page');
            if (page) loadPage(page);
        });
    });
    
    document.getElementById('loginPassword')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') document.getElementById('loginBtn')?.click();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    checkRememberedUser();
    
    const remembered = localStorage.getItem('rememberedUser');
    if (remembered) {
        const { identifier, password } = JSON.parse(remembered);
        loginUser(identifier, password, true);
    }
    
    setTimeout(() => {
        const loadingScreen = document.getElementById('loadingScreen');
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => loadingScreen.style.display = 'none', 500);
        }
    }, 1000);
});

// Expose to global
window.switchAuth = switchAuth;
window.deleteTransaction = deleteTransaction;
window.updateTargetSaved = updateTargetSaved;
window.deleteTarget = deleteTarget;
window.updateProfile = updateProfile;
window.updatePassword = updatePassword;
window.exportToJSON = exportToJSON;
window.printReport = printReport;
window.toggleTheme = toggleTheme;
window.loadPage = loadPage;
window.showAddTransactionModal = showAddTransactionModal;
window.showAddTargetModal = showAddTargetModal;
window.addTransactionAndClose = addTransactionAndClose;
window.addTargetAndClose = addTargetAndClose;
window.closeTransactionModal = closeTransactionModal;
window.closeTargetModal = closeTargetModal;