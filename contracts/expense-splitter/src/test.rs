#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env, Vec};

/// Helper: create the contract client + a fresh environment.
fn setup() -> (ExpenseSplitterClient<'static>, Env) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(ExpenseSplitter, ());
    let client = ExpenseSplitterClient::new(&env, &contract_id);
    (client, env)
}

#[test]
fn test_init_and_get_share() {
    let (client, env) = setup();

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let charlie = Address::generate(&env);

    let mut users = Vec::new(&env);
    users.push_back(alice.clone());
    users.push_back(bob.clone());
    users.push_back(charlie.clone());

    // Total: 3000, 3 users → share = 1000 each
    client.init(&users, &3000_i128);

    assert_eq!(client.get_share(), 1000_i128);
}

#[test]
fn test_initial_status_is_unpaid() {
    let (client, env) = setup();

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);

    let mut users = Vec::new(&env);
    users.push_back(alice.clone());
    users.push_back(bob.clone());

    client.init(&users, &500_i128);

    // Both should be unpaid
    assert_eq!(client.get_status(&alice), false);
    assert_eq!(client.get_status(&bob), false);
}

#[test]
fn test_mark_paid() {
    let (client, env) = setup();

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);

    let mut users = Vec::new(&env);
    users.push_back(alice.clone());
    users.push_back(bob.clone());

    client.init(&users, &1000_i128);

    // Mark Alice as paid
    client.mark_paid(&alice);
    assert_eq!(client.get_status(&alice), true);

    // Bob should still be unpaid
    assert_eq!(client.get_status(&bob), false);
}

#[test]
fn test_get_all() {
    let (client, env) = setup();

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);

    let mut users = Vec::new(&env);
    users.push_back(alice.clone());
    users.push_back(bob.clone());

    client.init(&users, &2000_i128);

    // Before any payments
    let all = client.get_all();
    assert_eq!(all.len(), 2);

    // Mark Alice paid
    client.mark_paid(&alice);

    let all = client.get_all();
    // Find Alice — should be paid
    let (_, alice_paid) = all.get(0).unwrap();
    let (_, bob_paid) = all.get(1).unwrap();

    // One should be true, the other false
    assert!(alice_paid || bob_paid);  // at least one paid
}

#[test]
#[should_panic(expected = "already initialized")]
fn test_cannot_reinitialize() {
    let (client, env) = setup();

    let alice = Address::generate(&env);
    let mut users = Vec::new(&env);
    users.push_back(alice.clone());

    client.init(&users, &100_i128);
    client.init(&users, &200_i128); // should panic
}

#[test]
#[should_panic(expected = "need at least one participant")]
fn test_init_no_users_panics() {
    let (client, env) = setup();
    let users = Vec::new(&env);
    client.init(&users, &100_i128); // should panic
}

#[test]
#[should_panic(expected = "user is not a participant")]
fn test_mark_paid_non_participant_panics() {
    let (client, env) = setup();

    let alice = Address::generate(&env);
    let stranger = Address::generate(&env);

    let mut users = Vec::new(&env);
    users.push_back(alice.clone());

    client.init(&users, &100_i128);
    client.mark_paid(&stranger); // should panic
}
