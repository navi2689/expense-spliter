#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, Vec};

// ── Storage Keys ────────────────────────────────────────────────────
// Each variant maps to a unique key in the contract's storage.
#[contracttype]
pub enum DataKey {
    TotalAmount,              // i128 — the total expense amount
    SharePerUser,             // i128 — equal share each user owes
    ParticipantList,          // Vec<Address> — ordered list of all participants
    Participant(Address),     // bool — true if paid, false if not
}

// ── Contract Definition ─────────────────────────────────────────────
#[contract]
pub struct ExpenseSplitter;

#[contractimpl]
impl ExpenseSplitter {
    // ── Initialize ──────────────────────────────────────────────────
    // Call once after deployment to set up the shared expense.
    // - `users`        — list of participant addresses
    // - `total_amount` — the total expense to split equally
    //
    // Calculates share_per_user = total_amount / number_of_users.
    // Marks every participant as unpaid (false).
    pub fn init(env: Env, users: Vec<Address>, total_amount: i128) {
        // Prevent re-initialization
        if env.storage().instance().has(&DataKey::TotalAmount) {
            panic!("already initialized");
        }

        // Must have at least one user
        let count = users.len() as i128;
        if count == 0 {
            panic!("need at least one participant");
        }
        if total_amount <= 0 {
            panic!("total amount must be positive");
        }

        // Calculate equal share
        let share = total_amount / count;

        // Store totals
        env.storage().instance().set(&DataKey::TotalAmount, &total_amount);
        env.storage().instance().set(&DataKey::SharePerUser, &share);
        env.storage().instance().set(&DataKey::ParticipantList, &users);

        // Mark each participant as unpaid
        for i in 0..users.len() {
            let user = users.get(i).unwrap();
            env.storage().persistent().set(&DataKey::Participant(user), &false);
        }
    }

    // ── Mark Paid ───────────────────────────────────────────────────
    // A participant calls this to mark themselves as paid.
    // Requires that the caller provides auth proof for their address.
    pub fn mark_paid(env: Env, user: Address) {
        // Only the user themselves can mark as paid
        user.require_auth();

        // Verify user is a participant
        if !env.storage().persistent().has(&DataKey::Participant(user.clone())) {
            panic!("user is not a participant");
        }

        // Mark as paid
        env.storage().persistent().set(&DataKey::Participant(user), &true);
    }

    // ── Get Status ──────────────────────────────────────────────────
    // Returns whether a specific user has paid (true) or not (false).
    pub fn get_status(env: Env, user: Address) -> bool {
        env.storage()
            .persistent()
            .get(&DataKey::Participant(user))
            .unwrap_or(false)
    }

    // ── Get Share ───────────────────────────────────────────────────
    // Returns how much each user owes (the equal split amount).
    pub fn get_share(env: Env) -> i128 {
        env.storage()
            .instance()
            .get(&DataKey::SharePerUser)
            .expect("not initialized")
    }

    // ── Get All ─────────────────────────────────────────────────────
    // Returns all participants with their payment status.
    // Each entry is a tuple: (Address, bool).
    pub fn get_all(env: Env) -> Vec<(Address, bool)> {
        let participants: Vec<Address> = env
            .storage()
            .instance()
            .get(&DataKey::ParticipantList)
            .expect("not initialized");

        let mut result = Vec::new(&env);

        for i in 0..participants.len() {
            let user = participants.get(i).unwrap();
            let paid: bool = env
                .storage()
                .persistent()
                .get(&DataKey::Participant(user.clone()))
                .unwrap_or(false);
            result.push_back((user, paid));
        }

        result
    }
}

mod test;
