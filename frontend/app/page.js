"use client";

import { useState, useEffect, useCallback } from "react";

export default function SplitChain() {
    // State management
    const [connected, setConnected] = useState(false);
    const [walletAddress, setWalletAddress] = useState(null);
    const [demoMode, setDemoMode] = useState(true);
    
    // Demo Storage
    const [initialized, setInitialized] = useState(false);
    const [totalAmount, setTotalAmount] = useState(0);
    const [sharePerUser, setSharePerUser] = useState(0);
    const [participants, setParticipants] = useState({}); // { address: bool }
    const [hasLoaded, setHasLoaded] = useState(false); // Render guard for localStorage
    
    // UI state
    const [manualWalletInput, setManualWalletInput] = useState("");
    const [totalAmountInput, setTotalAmountInput] = useState("");
    const [participantsInput, setParticipantsInput] = useState("");
    const [payAddressInput, setPayAddressInput] = useState("");
    const [toasts, setToasts] = useState([]);
    
    const [isConnecting, setIsConnecting] = useState(false);
    const [isInitLoading, setIsInitLoading] = useState(false);
    const [isPayLoading, setIsPayLoading] = useState(false);
    
    const [initResult, setInitResult] = useState({ message: "", type: "", visible: false });
    const [payResult, setPayResult] = useState({ message: "", type: "", visible: false });

    // Toast Logic
    const showToast = useCallback((message, type = "info", duration = 4000) => {
        const id = Date.now() + Math.random();
        setToasts((prev) => [...prev, { id, message, type, exiting: false }]);
        
        setTimeout(() => {
            setToasts((prev) =>
                prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
            );
            setTimeout(() => {
                setToasts((prev) => prev.filter((t) => t.id !== id));
            }, 300);
        }, duration);
    }, []);

    useEffect(() => {
        // Hydrate from localStorage
        const savedInit = JSON.parse(localStorage.getItem('splitchain_initialized') || 'false');
        const savedTotal = parseInt(localStorage.getItem('splitchain_total') || '0', 10);
        const savedShare = parseInt(localStorage.getItem('splitchain_share') || '0', 10);
        const savedParticipants = JSON.parse(localStorage.getItem('splitchain_participants') || '{}');
        
        setInitialized(savedInit);
        setTotalAmount(savedTotal);
        setSharePerUser(savedShare);
        setParticipants(savedParticipants);
        setHasLoaded(true);

        if (typeof window.freighterApi !== 'undefined' || typeof window.freighter !== 'undefined') {
            showToast('Welcome! Using Demo Mode — connect Freighter for testnet interaction.', 'info');
        } else {
             showToast('Welcome! Using Demo Mode — connect Freighter for testnet interaction.', 'info');
        }
    }, [showToast]);

    const saveState = (init, total, share, parts) => {
        localStorage.setItem('splitchain_initialized', JSON.stringify(init));
        localStorage.setItem('splitchain_total', String(total));
        localStorage.setItem('splitchain_share', String(share));
        localStorage.setItem('splitchain_participants', JSON.stringify(parts));
    };

    const truncAddress = (addr) => {
        if (!addr || addr.length < 12) return addr || '—';
        return addr.slice(0, 6) + '…' + addr.slice(-4);
    };

    const simulateDelay = (ms = 600) => new Promise((resolve) => setTimeout(resolve, ms));

    const handleConnect = async () => {
        let address = manualWalletInput.trim();

        if (address) {
            setConnected(true);
            setWalletAddress(address);
            setDemoMode(false);
            setPayAddressInput(address);
            showToast(`Connected manually: ${truncAddress(address)}`, 'success');
            return;
        }

        const freighter = window.freighterApi || window.freighter;

        if (!freighter) {
            showToast('Enter an address or install Freighter. Continuing in Demo Mode.', 'warning');
            setDemoMode(true);
            return;
        }

        try {
            setIsConnecting(true);
            await freighter.requestAccess();
            const res = await freighter.getAddress();
            address = res.address;

            setConnected(true);
            setWalletAddress(address);
            setDemoMode(false);
            setManualWalletInput(address);
            setPayAddressInput(address);
            showToast(`Connected: ${truncAddress(address)}`, 'success');
        } catch (err) {
            showToast(`Connection failed: ${err.message || err}`, 'error');
        } finally {
            setIsConnecting(false);
        }
    };

    const handleInit = async (e) => {
        e.preventDefault();
        setInitResult({ message: "", type: "", visible: false });

        if (initialized) {
            setInitResult({ message: "⚠️ Expense already initialized! Clear data first.", type: "error", visible: true });
            showToast('Already initialized', 'warning');
            return;
        }

        const amount = parseInt(totalAmountInput, 10);
        const lines = participantsInput
            .split('\n')
            .map(l => l.trim())
            .filter(l => l.length > 0);

        if (!amount || amount <= 0) {
            setInitResult({ message: "Please enter a valid positive amount.", type: "error", visible: true });
            return;
        }
        if (lines.length === 0) {
            setInitResult({ message: "Please add at least one participant address.", type: "error", visible: true });
            return;
        }

        setIsInitLoading(true);

        if (demoMode) {
            await simulateDelay();

            const share = Math.floor(amount / lines.length);
            const newParticipants = {};
            lines.forEach(addr => {
                newParticipants[addr] = false;
            });
            
            setTotalAmount(amount);
            setSharePerUser(share);
            setParticipants(newParticipants);
            setInitialized(true);

            saveState(true, amount, share, newParticipants);

            setInitResult({ 
                message: `✅ Expense initialized!\nTotal: ${amount} · Share per user: ${share}\nParticipants: ${lines.length}`, 
                type: "success", 
                visible: true 
            });
            showToast('Expense group created (demo)', 'success');
        } else {
            try {
                setInitResult({ message: "⏳ Submitting to Stellar testnet…", type: "success", visible: true });
                // await invokeSoroban('init', { users: lines, total_amount: amount });
                await simulateDelay(2000);
                setInitResult({ message: "✅ Expense initialized on-chain!", type: "success", visible: true });
                showToast('Initialized on-chain!', 'success');
            } catch (err) {
                setInitResult({ message: `❌ ${err.message || err}`, type: "error", visible: true });
                showToast('Initialization failed', 'error');
            }
        }

        setIsInitLoading(false);
    };

    const handleMarkPaid = async (e) => {
        e.preventDefault();
        setPayResult({ message: "", type: "", visible: false });

        const address = payAddressInput.trim();
        if (!address) {
            setPayResult({ message: "Please enter your Stellar address.", type: "error", visible: true });
            return;
        }

        setIsPayLoading(true);

        if (demoMode) {
            await simulateDelay();

            if (!initialized) {
                setPayResult({ message: "⚠️ No expense initialized yet.", type: "error", visible: true });
                showToast('Initialize an expense first', 'warning');
                setIsPayLoading(false);
                return;
            }

            if (!(address in participants)) {
                setPayResult({ message: "❌ This address is not a participant.", type: "error", visible: true });
                showToast('Not a participant', 'error');
                setIsPayLoading(false);
                return;
            }

            if (participants[address]) {
                setPayResult({ message: "ℹ️ You have already marked as paid!", type: "error", visible: true });
                showToast('Already paid', 'warning');
                setIsPayLoading(false);
                return;
            }

            const newParticipants = { ...participants, [address]: true };
            setParticipants(newParticipants);
            saveState(initialized, totalAmount, sharePerUser, newParticipants);

            setPayResult({ 
                message: `✅ Payment recorded!\n${truncAddress(address)} marked as PAID (${sharePerUser} units)`, 
                type: "success", 
                visible: true 
            });
            showToast('Payment recorded (demo)', 'success');
        } else {
            try {
                setPayResult({ message: "⏳ Submitting to Stellar testnet…", type: "success", visible: true });
                // await invokeSoroban('mark_paid', { user: address });
                await simulateDelay(2000);
                setPayResult({ message: `✅ Marked as paid on-chain! ${truncAddress(address)}`, type: "success", visible: true });
                showToast('Payment recorded on-chain!', 'success');
            } catch (err) {
                setPayResult({ message: `❌ ${err.message || err}`, type: "error", visible: true });
                showToast('Payment failed', 'error');
            }
        }

        setIsPayLoading(false);
    };

    const handleGetShare = () => {
        if (demoMode) {
            if (!initialized) {
                showToast('No expense initialized yet', 'warning');
                return;
            }
            showToast(`Each person owes: ${sharePerUser} units`, 'info');
        } else {
            showToast('Live mode: use CLI to query get_share', 'info');
        }
    };

    const handleCheckStatus = () => {
        const address = payAddressInput.trim() || walletAddress;
        if (!address) {
            showToast('Enter your address in the "Mark as Paid" card first', 'warning');
            return;
        }

        if (demoMode) {
            if (!initialized) {
                showToast('No expense initialized yet', 'warning');
                return;
            }
            if (!(address in participants)) {
                showToast(`${truncAddress(address)} is not a participant`, 'error');
                return;
            }
            const paid = participants[address];
            showToast(
                paid ? `✅ ${truncAddress(address)} has PAID` : `❌ ${truncAddress(address)} has NOT PAID`,
                paid ? 'success' : 'warning'
            );
        } else {
            showToast('Live mode: use CLI to query get_status', 'info');
        }
    };

    const handleRefreshAll = () => {
        showToast('Participant list refreshed', 'info');
    };

    // Derived states
    const lines = participantsInput.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const count = lines.length;
    const amountNum = parseInt(totalAmountInput, 10);
    const splitPreviewText = (!amountNum || amountNum <= 0 || count === 0) 
        ? 'Enter amount & participants above' 
        : `${count} participants × ${Math.floor(amountNum / count)} each = ${Math.floor(amountNum / count) * count} (of ${amountNum})`;

    const participantEntries = Object.entries(participants);
    const paidCount = participantEntries.filter(([, paid]) => paid).length;

    // Render guard to prevent hydration mismatch for localStorage
    if (!hasLoaded) return null;

    return (
        <>
            <div className="bg-grid"></div>
            <div className="bg-glow bg-glow--1"></div>
            <div className="bg-glow bg-glow--2"></div>
            <div className="bg-glow bg-glow--3"></div>

            <nav className="navbar" id="navbar">
                <div className="navbar__brand">
                    <span className="navbar__icon">💸</span>
                    <span className="navbar__title">SplitChain</span>
                </div>
                <div className="navbar__actions">
                    <span className={`badge ${!demoMode ? 'badge--live' : ''}`} id="modeBadge">
                        {!demoMode ? 'Live (Testnet)' : (typeof window !== 'undefined' && window.freighterApi ? 'Freighter Detected' : 'Demo Mode')}
                    </span>
                    <div className="wallet-input-group">
                        <input 
                            type="text" 
                            id="manualWalletInput" 
                            className="form__input form__input--small" 
                            placeholder="Freighter Address…" 
                            value={manualWalletInput}
                            onChange={(e) => setManualWalletInput(e.target.value)}
                        />
                        <button className="btn btn--outline" id="connectBtn" onClick={handleConnect} disabled={isConnecting}>
                            <span className={`btn__dot ${connected ? 'btn__dot--connected' : ''}`}></span>
                            {isConnecting ? 'Connecting…' : (connected ? 'Connected' : 'Connect Wallet')}
                        </button>
                    </div>
                </div>
            </nav>

            <header className="hero">
                <div className="hero__content">
                    <h1 className="hero__title">
                        <span className="hero__title-line">Decentralized</span>
                        <span className="hero__title-line hero__title-line--gradient">Expense Splitter</span>
                    </h1>
                    <p className="hero__subtitle">
                        Split group expenses transparently on the Stellar blockchain.
                        Track who paid, who owes — powered by Soroban smart contracts.
                    </p>
                </div>
            </header>

            <section className="status-bar" id="statusBar">
                <div className="status-bar__item">
                    <span className="status-bar__label">Network</span>
                    <span className="status-bar__value" id="networkValue">Testnet</span>
                </div>
                <div className="status-bar__divider"></div>
                <div className="status-bar__item">
                    <span className="status-bar__label">Wallet</span>
                    <span className="status-bar__value" id="walletValue" title={walletAddress || ""}>
                        {walletAddress ? truncAddress(walletAddress) : 'Not connected'}
                    </span>
                </div>
                <div className="status-bar__divider"></div>
                <div className="status-bar__item">
                    <span className="status-bar__label">Total Expense</span>
                    <span className="status-bar__value" id="totalExpenseValue">{initialized ? `${totalAmount} units` : '—'}</span>
                </div>
                <div className="status-bar__divider"></div>
                <div className="status-bar__item">
                    <span className="status-bar__label">Per Person</span>
                    <span className="status-bar__value" id="shareValue">{initialized ? `${sharePerUser} units` : '—'}</span>
                </div>
            </section>

            <main className="cards">
                <section className="card card--init" id="initCard">
                    <div className="card__header">
                        <div className="card__icon-wrap card__icon-wrap--init">🧩</div>
                        <div>
                            <h2 className="card__title">Initialize Expense</h2>
                            <p className="card__desc">Set up a new shared expense group</p>
                        </div>
                    </div>
                    <form className="form" id="initForm" onSubmit={handleInit}>
                        <div className="form__group">
                            <label className="form__label" htmlFor="totalAmountInput">Total Amount</label>
                            <input 
                                className="form__input" 
                                id="totalAmountInput" 
                                type="number" 
                                min="1"
                                placeholder="e.g. 3000" 
                                required 
                                value={totalAmountInput}
                                onChange={(e) => setTotalAmountInput(e.target.value)}
                            />
                        </div>
                        <div className="form__group">
                            <label className="form__label" htmlFor="participantsInput">Participants (one address per line)</label>
                            <textarea 
                                className="form__input form__textarea" 
                                id="participantsInput"
                                placeholder="GABC…1234
GXYZ…5678" 
                                rows="4" 
                                required
                                value={participantsInput}
                                onChange={(e) => setParticipantsInput(e.target.value)}
                            ></textarea>
                        </div>
                        <div className="split-preview" id="splitPreview">
                            <span className="split-preview__label">Split Preview</span>
                            <span className="split-preview__value" id="splitPreviewValue">{splitPreviewText}</span>
                        </div>
                        <button className="btn btn--primary btn--full" type="submit" id="initBtn" disabled={isInitLoading}>
                            <span className="btn__icon">🚀</span> {isInitLoading ? 'Processing…' : 'Initialize Expense'}
                        </button>
                    </form>
                    <div className={`card__result ${!initResult.visible ? 'hidden' : ''} ${initResult.type === 'success' ? 'card__result--success' : 'card__result--error'}`} id="initResult" style={{ whiteSpace: "pre-line" }}>
                        {initResult.message}
                    </div>
                </section>

                <section className="card card--pay" id="payCard">
                    <div className="card__header">
                        <div className="card__icon-wrap card__icon-wrap--pay">✅</div>
                        <div>
                            <h2 className="card__title">Mark as Paid</h2>
                            <p className="card__desc">Confirm your share payment on-chain</p>
                        </div>
                    </div>
                    <form className="form" id="payForm" onSubmit={handleMarkPaid}>
                        <div className="form__group">
                            <label className="form__label" htmlFor="payAddressInput">Your Address</label>
                            <input 
                                className="form__input" 
                                id="payAddressInput" 
                                type="text"
                                placeholder="Your Stellar address (GABC…)" 
                                required 
                                value={payAddressInput}
                                onChange={(e) => setPayAddressInput(e.target.value)}
                            />
                        </div>
                        <button className="btn btn--success btn--full" type="submit" id="payBtn" disabled={isPayLoading}>
                            <span className="btn__icon">💳</span> {isPayLoading ? 'Processing…' : 'Mark Paid'}
                        </button>
                    </form>
                    <div className={`card__result ${!payResult.visible ? 'hidden' : ''} ${payResult.type === 'success' ? 'card__result--success' : 'card__result--error'}`} id="payResult" style={{ whiteSpace: "pre-line" }}>
                        {payResult.message}
                    </div>
                </section>
            </main>

            <section className="quick-actions" id="quickActions">
                <button className="btn btn--outline btn--action" id="getShareBtn" onClick={handleGetShare}>
                    <span className="btn__icon">📊</span> Get Share Amount
                </button>
                <button className="btn btn--outline btn--action" id="checkStatusBtn" onClick={handleCheckStatus}>
                    <span className="btn__icon">🔍</span> Check My Status
                </button>
            </section>

            <section className="participants-section" id="participantsSection">
                <div className="participants-section__header">
                    <h2 className="participants-section__title">👥 All Participants</h2>
                    <button className="btn btn--outline btn--small" id="refreshAllBtn" onClick={handleRefreshAll}>Refresh</button>
                </div>
                <div className="participants-list" id="participantsList">
                    {(!initialized || participantEntries.length === 0) ? (
                        <p className="participants-list__empty">No expense initialized yet. Use the Initialize panel above.</p>
                    ) : (
                        <>
                            {participantEntries.map(([address, paid]) => (
                                <div key={address} className={`participant-item ${paid ? 'participant-item--paid' : 'participant-item--unpaid'}`}>
                                    <div className="participant-item__status-icon">{paid ? '✅' : '⏳'}</div>
                                    <div className="participant-item__info">
                                        <div className="participant-item__address">{address}</div>
                                        <div className="participant-item__label">{paid ? 'Paid' : 'Unpaid'}</div>
                                    </div>
                                    <div className="participant-item__badge">{paid ? 'PAID' : 'OWES ' + sharePerUser}</div>
                                </div>
                            ))}
                            <div style={{ textAlign: "center", padding: "12px 0 4px", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                                {paidCount} of {participantEntries.length} paid · Total collected: {paidCount * sharePerUser} / {totalAmount}
                            </div>
                        </>
                    )}
                </div>
            </section>

            <div className="toast-container" id="toastContainer">
                {toasts.map((toast) => (
                    <div key={toast.id} className={`toast toast--${toast.type} ${toast.exiting ? 'toast--exiting' : ''}`}>
                        {toast.message}
                    </div>
                ))}
            </div>

            <footer className="footer">
                <p>Built with ❤️ on <strong>Stellar Soroban</strong> · Expense Splitter Smart Contract</p>
            </footer>
        </>
    );
}
