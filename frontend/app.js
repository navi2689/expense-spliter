/* ═══════════════════════════════════════════════════════════════════
   SplitChain — Frontend Application Logic
   Supports Freighter wallet or falls back to Demo Mode
   ═══════════════════════════════════════════════════════════════════ */

// ── State ───────────────────────────────────────────────────────────
const state = {
    connected: false,
    walletAddress: null,
    demoMode: true,
    // Demo storage
    initialized: JSON.parse(localStorage.getItem('splitchain_initialized') || 'false'),
    totalAmount: parseInt(localStorage.getItem('splitchain_total') || '0', 10),
    sharePerUser: parseInt(localStorage.getItem('splitchain_share') || '0', 10),
    // { address: bool }
    participants: JSON.parse(localStorage.getItem('splitchain_participants') || '{}'),
};

// ── DOM Elements ────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);

const dom = {
    connectBtn:        $('#connectBtn'),
    manualWalletInput: $('#manualWalletInput'),
    modeBadge:         $('#modeBadge'),
    walletValue:       $('#walletValue'),
    totalExpenseValue: $('#totalExpenseValue'),
    shareValue:        $('#shareValue'),

    initForm:          $('#initForm'),
    totalAmountInput:  $('#totalAmountInput'),
    participantsInput: $('#participantsInput'),
    splitPreviewValue: $('#splitPreviewValue'),
    initBtn:           $('#initBtn'),
    initResult:        $('#initResult'),

    payForm:           $('#payForm'),
    payAddressInput:   $('#payAddressInput'),
    payBtn:            $('#payBtn'),
    payResult:         $('#payResult'),

    getShareBtn:       $('#getShareBtn'),
    checkStatusBtn:    $('#checkStatusBtn'),
    refreshAllBtn:     $('#refreshAllBtn'),

    participantsList:  $('#participantsList'),
    toastContainer:    $('#toastContainer'),
};

// ── Initialise ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    attachListeners();
    refreshUI();

    // Auto-detect Freighter
    if (typeof window.freighterApi !== 'undefined' || typeof window.freighter !== 'undefined') {
        dom.modeBadge.textContent = 'Freighter Detected';
        dom.modeBadge.classList.add('badge--live');
    }

    showToast('Welcome! Using Demo Mode — connect Freighter for testnet interaction.', 'info');
});

// ── Event Listeners ─────────────────────────────────────────────────
function attachListeners() {
    dom.connectBtn.addEventListener('click', handleConnect);
    dom.initForm.addEventListener('submit', handleInit);
    dom.payForm.addEventListener('submit', handleMarkPaid);
    dom.getShareBtn.addEventListener('click', handleGetShare);
    dom.checkStatusBtn.addEventListener('click', handleCheckStatus);
    dom.refreshAllBtn.addEventListener('click', handleRefreshAll);

    // Live split preview
    dom.totalAmountInput.addEventListener('input', updateSplitPreview);
    dom.participantsInput.addEventListener('input', updateSplitPreview);
}

// ── Split Preview ───────────────────────────────────────────────────
function updateSplitPreview() {
    const amount = parseInt(dom.totalAmountInput.value, 10);
    const lines = dom.participantsInput.value
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0);
    const count = lines.length;

    if (!amount || amount <= 0 || count === 0) {
        dom.splitPreviewValue.textContent = 'Enter amount & participants above';
        return;
    }

    const share = Math.floor(amount / count);
    dom.splitPreviewValue.textContent = `${count} participants × ${share} each = ${share * count} (of ${amount})`;
}

// ── Connect Wallet ──────────────────────────────────────────────────
async function handleConnect() {
    let address = dom.manualWalletInput.value.trim();

    if (address) {
        state.connected = true;
        state.walletAddress = address;
        state.demoMode = false;

        dom.walletValue.textContent = truncAddress(address);
        dom.walletValue.title = address;
        dom.payAddressInput.value = address;

        dom.connectBtn.innerHTML = `<span class="btn__dot btn__dot--connected"></span> Connected`;
        dom.modeBadge.textContent = 'Live (Testnet)';
        dom.modeBadge.classList.add('badge--live');

        showToast(`Connected manually: ${truncAddress(address)}`, 'success');
        return;
    }

    const freighter = window.freighterApi || window.freighter;

    if (!freighter) {
        showToast('Enter an address or install Freighter. Continuing in Demo Mode.', 'warning');
        state.demoMode = true;
        return;
    }

    try {
        setButtonLoading(dom.connectBtn, true);
        await freighter.requestAccess();
        const res = await freighter.getAddress();
        address = res.address;

        state.connected = true;
        state.walletAddress = address;
        state.demoMode = false;

        dom.manualWalletInput.value = address;
        dom.payAddressInput.value = address;
        dom.walletValue.textContent = truncAddress(address);
        dom.walletValue.title = address;

        dom.connectBtn.innerHTML = `<span class="btn__dot btn__dot--connected"></span> Connected`;
        dom.modeBadge.textContent = 'Live (Testnet)';
        dom.modeBadge.classList.add('badge--live');

        showToast(`Connected: ${truncAddress(address)}`, 'success');
    } catch (err) {
        showToast(`Connection failed: ${err.message || err}`, 'error');
    } finally {
        setButtonLoading(dom.connectBtn, false);
    }
}

// ── Initialize Expense ──────────────────────────────────────────────
async function handleInit(e) {
    e.preventDefault();
    clearResult(dom.initResult);

    if (state.initialized) {
        showResult(dom.initResult, '⚠️ Expense already initialized! Clear data first.', 'error');
        showToast('Already initialized', 'warning');
        return;
    }

    const amount = parseInt(dom.totalAmountInput.value, 10);
    const lines = dom.participantsInput.value
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0);

    if (!amount || amount <= 0) {
        showResult(dom.initResult, 'Please enter a valid positive amount.', 'error');
        return;
    }
    if (lines.length === 0) {
        showResult(dom.initResult, 'Please add at least one participant address.', 'error');
        return;
    }

    setButtonLoading(dom.initBtn, true);

    if (state.demoMode) {
        await simulateDelay();

        const share = Math.floor(amount / lines.length);
        state.totalAmount = amount;
        state.sharePerUser = share;
        state.participants = {};
        lines.forEach(addr => {
            state.participants[addr] = false;
        });
        state.initialized = true;

        saveState();
        refreshUI();

        showResult(dom.initResult,
            `✅ Expense initialized!\nTotal: ${amount} · Share per user: ${share}\nParticipants: ${lines.length}`,
            'success'
        );
        showToast('Expense group created (demo)', 'success');
    } else {
        try {
            showResult(dom.initResult, '⏳ Submitting to Stellar testnet…', 'success');
            await invokeSoroban('init', { users: lines, total_amount: amount });
            showResult(dom.initResult, '✅ Expense initialized on-chain!', 'success');
            showToast('Initialized on-chain!', 'success');
        } catch (err) {
            showResult(dom.initResult, `❌ ${err.message || err}`, 'error');
            showToast('Initialization failed', 'error');
        }
    }

    setButtonLoading(dom.initBtn, false);
}

// ── Mark Paid ───────────────────────────────────────────────────────
async function handleMarkPaid(e) {
    e.preventDefault();
    clearResult(dom.payResult);

    const address = dom.payAddressInput.value.trim();
    if (!address) {
        showResult(dom.payResult, 'Please enter your Stellar address.', 'error');
        return;
    }

    setButtonLoading(dom.payBtn, true);

    if (state.demoMode) {
        await simulateDelay();

        if (!state.initialized) {
            showResult(dom.payResult, '⚠️ No expense initialized yet.', 'error');
            showToast('Initialize an expense first', 'warning');
            setButtonLoading(dom.payBtn, false);
            return;
        }

        if (!(address in state.participants)) {
            showResult(dom.payResult, '❌ This address is not a participant.', 'error');
            showToast('Not a participant', 'error');
            setButtonLoading(dom.payBtn, false);
            return;
        }

        if (state.participants[address]) {
            showResult(dom.payResult, 'ℹ️ You have already marked as paid!', 'error');
            showToast('Already paid', 'warning');
            setButtonLoading(dom.payBtn, false);
            return;
        }

        state.participants[address] = true;
        saveState();
        refreshUI();

        showResult(dom.payResult,
            `✅ Payment recorded!\n${truncAddress(address)} marked as PAID (${state.sharePerUser} units)`,
            'success'
        );
        showToast('Payment recorded (demo)', 'success');
    } else {
        try {
            showResult(dom.payResult, '⏳ Submitting to Stellar testnet…', 'success');
            await invokeSoroban('mark_paid', { user: address });
            showResult(dom.payResult, `✅ Marked as paid on-chain! ${truncAddress(address)}`, 'success');
            showToast('Payment recorded on-chain!', 'success');
        } catch (err) {
            showResult(dom.payResult, `❌ ${err.message || err}`, 'error');
            showToast('Payment failed', 'error');
        }
    }

    setButtonLoading(dom.payBtn, false);
}

// ── Get Share ───────────────────────────────────────────────────────
function handleGetShare() {
    if (state.demoMode) {
        if (!state.initialized) {
            showToast('No expense initialized yet', 'warning');
            return;
        }
        showToast(`Each person owes: ${state.sharePerUser} units`, 'info');
    } else {
        showToast('Live mode: use CLI to query get_share', 'info');
    }
}

// ── Check Status ────────────────────────────────────────────────────
function handleCheckStatus() {
    const address = dom.payAddressInput.value.trim() || state.walletAddress;
    if (!address) {
        showToast('Enter your address in the "Mark as Paid" card first', 'warning');
        return;
    }

    if (state.demoMode) {
        if (!state.initialized) {
            showToast('No expense initialized yet', 'warning');
            return;
        }
        if (!(address in state.participants)) {
            showToast(`${truncAddress(address)} is not a participant`, 'error');
            return;
        }
        const paid = state.participants[address];
        showToast(
            paid ? `✅ ${truncAddress(address)} has PAID` : `❌ ${truncAddress(address)} has NOT PAID`,
            paid ? 'success' : 'warning'
        );
    } else {
        showToast('Live mode: use CLI to query get_status', 'info');
    }
}

// ── Refresh All ─────────────────────────────────────────────────────
function handleRefreshAll() {
    refreshUI();
    showToast('Participant list refreshed', 'info');
}

// ── Refresh UI ──────────────────────────────────────────────────────
function refreshUI() {
    // Status bar
    if (state.initialized) {
        dom.totalExpenseValue.textContent = `${state.totalAmount} units`;
        dom.shareValue.textContent = `${state.sharePerUser} units`;
    } else {
        dom.totalExpenseValue.textContent = '—';
        dom.shareValue.textContent = '—';
    }

    // Participants list
    renderParticipants();
}

function renderParticipants() {
    const entries = Object.entries(state.participants);

    if (!state.initialized || entries.length === 0) {
        dom.participantsList.innerHTML =
            '<p class="participants-list__empty">No expense initialized yet. Use the Initialize panel above.</p>';
        return;
    }

    const paidCount = entries.filter(([, paid]) => paid).length;

    dom.participantsList.innerHTML = entries.map(([address, paid]) => {
        const cls = paid ? 'participant-item--paid' : 'participant-item--unpaid';
        const icon = paid ? '✅' : '⏳';
        const label = paid ? 'Paid' : 'Unpaid';
        const badge = paid ? 'PAID' : 'OWES ' + state.sharePerUser;

        return `
            <div class="participant-item ${cls}">
                <div class="participant-item__status-icon">${icon}</div>
                <div class="participant-item__info">
                    <div class="participant-item__address">${escapeHtml(address)}</div>
                    <div class="participant-item__label">${label}</div>
                </div>
                <div class="participant-item__badge">${badge}</div>
            </div>
        `;
    }).join('');

    // Add summary at end
    dom.participantsList.innerHTML += `
        <div style="text-align:center; padding:12px 0 4px; font-size:0.78rem; color:var(--text-muted);">
            ${paidCount} of ${entries.length} paid · Total collected: ${paidCount * state.sharePerUser} / ${state.totalAmount}
        </div>
    `;
}

// ── Soroban Contract Invocation (placeholder) ───────────────────────
async function invokeSoroban(method, args) {
    throw new Error(
        `Live contract invocation requires Stellar SDK integration. ` +
        `Method: ${method}, Args: ${JSON.stringify(args)}`
    );
}

// ── Helpers ─────────────────────────────────────────────────────────
function saveState() {
    localStorage.setItem('splitchain_initialized', JSON.stringify(state.initialized));
    localStorage.setItem('splitchain_total', String(state.totalAmount));
    localStorage.setItem('splitchain_share', String(state.sharePerUser));
    localStorage.setItem('splitchain_participants', JSON.stringify(state.participants));
}

function truncAddress(addr) {
    if (!addr || addr.length < 12) return addr || '—';
    return addr.slice(0, 6) + '…' + addr.slice(-4);
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function simulateDelay(ms = 600) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function setButtonLoading(btn, loading) {
    if (loading) {
        btn.dataset.originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span> Processing…';
    } else {
        btn.innerHTML = btn.dataset.originalText || btn.innerHTML;
        btn.disabled = false;
    }
}

function showResult(el, message, type) {
    el.classList.remove('hidden', 'card__result--success', 'card__result--error');
    el.classList.add(type === 'success' ? 'card__result--success' : 'card__result--error');
    el.textContent = message;
}

function clearResult(el) {
    el.classList.add('hidden');
    el.textContent = '';
}

// ── Toast System ────────────────────────────────────────────────────
function showToast(message, type = 'info', duration = 4000) {
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast--exiting');
        toast.addEventListener('animationend', () => toast.remove());
    }, duration);
}
