# Expense Splitter — Stellar Soroban 💸

A decentralized expense tracking system where group payments are transparent and easy to manage, built on the Stellar blockchain using Soroban smart contracts. This dApp allows users to split group expenses equally and track payment status on-chain.

## Deployment Details

*   **Contract ID / Address:** `CCGI26FZKUOZBC5R7OLOZP6A7QP7AKT5VCD2342NIU5PIYEW7PLCM32X`
*   **Network:** Stellar Testnet
*   **Deployment Link:** `[Insert Deployment URL Here]`

## Dashboard Preview

![Dashboard Screenshot](./dashboard-2.png)

## Stellar Labs

![Stellar Labs Screenshot](./stellar-lab-2.png)

## Features ✨

*   **Equal Split:** Automatically divides the total expense among all participants fairly.
*   **On-Chain Tracking:** Each user's payment status is stored immutably on the Stellar blockchain.
*   **Self-Service Payments:** Only the participant can mark themselves as paid (requires authorization).
*   **Full Transparency:** Anyone can view the participants and their payment status in real-time.
*   **Non-Custodial Wallet Integration:** Securely connect and sign transactions using the [Freighter Browser Extension](https://www.freighter.app/).
*   **Demo Mode Support:** Test features using local storage without requiring a live contract deployment.

## Project Architecture 🏗️

The project is divided into two main components:

1.  **Smart Contract (`/contracts/expense-splitter`)**: Written in Rust using the Soroban SDK (v25). It handles initializing the expense group, marking payments, and tracking participant status.
2.  **Frontend (`/frontend`)**: A premium dark UI built with vanilla HTML, CSS, and JavaScript that interacts with the deployed contract on the Soroban Testnet.

---

## Getting Started 🚀

### Prerequisites

*   [Node.js](https://nodejs.org/) (v18+)
*   [Rust](https://www.rust-lang.org/) (v1.94+)
*   [Stellar CLI](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup)
*   [Freighter Wallet Extension](https://www.freighter.app/)

### 1. Smart Contract (Phase A)

1. Navigate to the contract directory:
   ```bash
   cd contracts/expense-splitter
   ```
2. Build the optimized `.wasm`:
   ```bash
   cargo build --target wasm32-unknown-unknown --release
   ```
3. Run unit tests to verify contract logic:
   ```bash
   cargo test
   ```
4. Deploy the contract:
   ```bash
   stellar contract deploy \
     --wasm target/wasm32-unknown-unknown/release/expense_splitter.wasm \
     --network testnet \
     --source <YOUR_SECRET_KEY>
   ```

### 2. Frontend Application (Phase B)

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Open `index.html` in any browser. The frontend starts in **Demo Mode** by default.
3. For live interaction, connect your Freighter wallet and ensure it's on the **Testnet**.

### Connecting your Wallet

1. Install the Freighter extension.
2. Switch the Freighter network to **Testnet**.
3. Fund your Freighter wallet using the [Stellar Laboratory Friendbot](https://laboratory.stellar.org/#account-creator?network=test).
4. Click **Connect Wallet** in the top right corner of the dApp.

## Smart Contract Functions 📋

| Function | Description |
|---|---|
| `init(users, total_amount)` | Set up expense group with equal split |
| `mark_paid(user)` | Mark yourself as paid (requires auth) |
| `get_status(user) → bool` | Check if a user has paid |
| `get_share() → i128` | Get the per-person share amount |
| `get_all() → Vec<(Address, bool)>` | View all participants and statuses |

## Tech Stack

- **Smart Contract**: Rust + Soroban SDK v25
- **Target**: `wasm32-unknown-unknown`
- **Frontend**: HTML + CSS + JavaScript (Vanilla)
- **Wallet**: Freighter browser extension
