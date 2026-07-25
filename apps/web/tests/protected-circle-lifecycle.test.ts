import assert from "node:assert/strict";
import test from "node:test";
import {
  addSandboxWalletFunds,
  contributeFromSandboxWallet,
  createSandboxAccount,
  createSandboxCircle,
  fundSandboxSecurityDeposit,
  getSandboxLedger,
  getWalletBalances,
  joinSandboxCircle,
  recordPayoutPreference,
  restoreSandboxStore,
  snapshotSandboxStore,
} from "../src/lib/sandbox-store";
import { estimatedPayoutDate } from "../src/lib/circle-schedule";

test("a protected circle pays each round, refunds deposits, and rewards the final position", () => {
  const baseline = snapshotSandboxStore();
  try {
    const first = createSandboxAccount({
      name: "Ada Tester",
      email: "ada@example.test",
      phone: "+234000000001",
      country: "Nigeria",
    });
    const second = createSandboxAccount({
      name: "Tomi Tester",
      email: "tomi@example.test",
      phone: "+234000000002",
      country: "Nigeria",
    });
    addSandboxWalletFunds({ accountId: first.id, amount: 500, currency: "NGN", method: "debit_card" });
    addSandboxWalletFunds({ accountId: second.id, amount: 500, currency: "NGN", method: "debit_card" });

    const circle = createSandboxCircle({
      accountId: first.id,
      name: "Two person test",
      tradition: "Ajo",
      mode: "protected",
      journey: "new",
      visibility: "discoverable",
      goal: "Emergency fund",
      goalDescription: "A complete two-round test.",
      targetMembers: 2,
      targetAmount: 200,
      contribution: 100,
      currency: "NGN",
      cadence: "weekly",
      currentRound: 1,
      members: [second.name],
    });
    joinSandboxCircle(circle.inviteCode, second.id);
    const preference = recordPayoutPreference({
      accountId: second.id,
      circleId: circle.id,
      preferredPosition: 1,
      reason: "I would use the earlier payout for school fees.",
    });
    assert.ok(!("error" in preference));
    assert.equal(preference.preference.preferredPosition, 1);
    assert.equal(circle.members.find((member) => member.accountId === second.id)?.payoutPosition, 2);
    assert.equal(
      estimatedPayoutDate(circle, 2).getTime() - estimatedPayoutDate(circle, 1).getTime(),
      7 * 24 * 60 * 60 * 1000,
    );
    fundSandboxSecurityDeposit({ accountId: first.id, circleId: circle.id });
    fundSandboxSecurityDeposit({ accountId: second.id, circleId: circle.id });

    contributeFromSandboxWallet({ accountId: first.id, circleId: circle.id });
    const firstRound = contributeFromSandboxWallet({ accountId: second.id, circleId: circle.id });
    assert.ok(!("error" in firstRound));
    assert.equal(firstRound.roundResult.advanced, true);
    assert.equal(circle.currentRound, 2);
    assert.deepEqual(circle.completedRounds, [1]);

    contributeFromSandboxWallet({ accountId: first.id, circleId: circle.id });
    const finalRound = contributeFromSandboxWallet({ accountId: second.id, circleId: circle.id });
    assert.ok(!("error" in finalRound));
    assert.equal(finalRound.roundResult.completed, true);
    assert.equal(circle.status, "completed");
    assert.equal(circle.completionReward, 4);
    assert.ok(circle.members.every((member) => member.securityDepositStatus === "refunded"));
    assert.equal(getWalletBalances(first.id).NGN, 500);
    assert.equal(getWalletBalances(second.id).NGN, 504);
    const ledger = getSandboxLedger();
    const transactionTypes = [...ledger.transactions.values()].map((transaction) => transaction.transactionType);
    assert.ok(transactionTypes.includes("security_deposit_funded"));
    assert.ok(transactionTypes.includes("circle_contribution"));
    assert.ok(transactionTypes.includes("circle_round_payout"));
    assert.ok(transactionTypes.includes("security_deposit_refunded"));
    assert.ok(transactionTypes.includes("completion_reward"));
    for (const transaction of ledger.transactions.values()) {
      const postings = ledger.postings.filter((posting) => posting.transactionId === transaction.id);
      for (const currency of new Set(postings.map((posting) => posting.currency))) {
        const debit = postings.filter((posting) => posting.currency === currency && posting.direction === "debit").reduce((sum, posting) => sum + posting.amountMinor, BigInt(0));
        const credit = postings.filter((posting) => posting.currency === currency && posting.direction === "credit").reduce((sum, posting) => sum + posting.amountMinor, BigInt(0));
        assert.equal(debit, credit);
      }
    }
  } finally {
    restoreSandboxStore(baseline);
  }
});
