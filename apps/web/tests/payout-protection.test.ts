import assert from "node:assert/strict";
import test from "node:test";
import {
  addSandboxWalletFunds,
  contributeFromSandboxWallet,
  coverMissedSandboxContribution,
  createSandboxAccount,
  createSandboxCircle,
  fundSandboxSecurityDeposit,
  joinSandboxCircle,
  requiredDepositRoundsForPosition,
  reserveSandboxProtectionCoverage,
  restoreSandboxStore,
  snapshotSandboxStore,
} from "../src/lib/sandbox-store";

function createTwoMemberCircle() {
  const first = createSandboxAccount({
    name: "First Member",
    email: "first@example.test",
    phone: "+234000000011",
    country: "Nigeria",
  });
  const second = createSandboxAccount({
    name: "Second Member",
    email: "second@example.test",
    phone: "+234000000012",
    country: "Nigeria",
  });
  addSandboxWalletFunds({ accountId: first.id, amount: 400, currency: "NGN", method: "bank_transfer" });
  addSandboxWalletFunds({ accountId: second.id, amount: 400, currency: "NGN", method: "bank_transfer" });
  const circle = createSandboxCircle({
    accountId: first.id,
    name: "Protection test",
    tradition: "Ajo",
    mode: "protected",
    journey: "new",
    visibility: "private",
    goal: "Emergency fund",
    goalDescription: "Protection lifecycle test.",
    targetMembers: 2,
    targetAmount: 200,
    contribution: 100,
    currency: "NGN",
    cadence: "weekly",
    currentRound: 1,
    members: [second.name],
  });
  joinSandboxCircle(circle.inviteCode, second.id);
  fundSandboxSecurityDeposit({ accountId: first.id, circleId: circle.id });
  fundSandboxSecurityDeposit({ accountId: second.id, circleId: circle.id });
  return { first, second, circle };
}

test("deposit requirements fall as payout position risk falls", () => {
  assert.deepEqual(
    Array.from({ length: 10 }, (_, index) => requiredDepositRoundsForPosition(index + 1, 10)),
    [3, 3, 2, 2, 2, 2, 2, 2, 1, 1],
  );
});

test("a protected circle activates only after every position-sensitive deposit is funded", () => {
  const baseline = snapshotSandboxStore();
  try {
    const first = createSandboxAccount({ name: "Gate One", email: "gate-one@example.test", phone: "+234000000021", country: "Nigeria" });
    const second = createSandboxAccount({ name: "Gate Two", email: "gate-two@example.test", phone: "+234000000022", country: "Nigeria" });
    addSandboxWalletFunds({ accountId: first.id, amount: 300, currency: "NGN", method: "bank_transfer" });
    addSandboxWalletFunds({ accountId: second.id, amount: 100, currency: "NGN", method: "bank_transfer" });
    const circle = createSandboxCircle({
      accountId: first.id, name: "Activation gate", tradition: "Ajo", mode: "protected", journey: "new",
      visibility: "private", goal: "Emergency fund", goalDescription: "", targetMembers: 2,
      targetAmount: 200, contribution: 100, currency: "NGN", cadence: "weekly", currentRound: 1,
      members: [second.name],
    });
    joinSandboxCircle(circle.inviteCode, second.id);
    assert.equal(circle.status, "forming");
    fundSandboxSecurityDeposit({ accountId: first.id, circleId: circle.id });
    assert.equal(circle.members[0].requiredDepositAmount, 300);
    assert.equal(circle.status, "forming");
    fundSandboxSecurityDeposit({ accountId: second.id, circleId: circle.id });
    assert.equal(circle.members[1].requiredDepositAmount, 100);
    assert.equal(circle.status, "active");
  } finally {
    restoreSandboxStore(baseline);
  }
});

test("reserve-backed activation requires a full-round reservation and every member deposit", () => {
  const baseline = snapshotSandboxStore();
  try {
    const first = createSandboxAccount({ name: "Reserve Gate One", email: "reserve-gate-one@example.test", phone: "+234000000031", country: "Nigeria" });
    const second = createSandboxAccount({ name: "Reserve Gate Two", email: "reserve-gate-two@example.test", phone: "+234000000032", country: "Nigeria" });
    addSandboxWalletFunds({ accountId: first.id, amount: 300, currency: "NGN", method: "bank_transfer" });
    addSandboxWalletFunds({ accountId: second.id, amount: 100, currency: "NGN", method: "bank_transfer" });
    const circle = createSandboxCircle({
      accountId: first.id, name: "Reserve activation gate", tradition: "Ajo", mode: "protected", journey: "new",
      visibility: "private", goal: "Emergency fund", goalDescription: "", targetMembers: 2,
      targetAmount: 200, contribution: 100, currency: "NGN", cadence: "weekly", currentRound: 1,
      members: [second.name],
    });
    joinSandboxCircle(circle.inviteCode, second.id);

    const insufficient = reserveSandboxProtectionCoverage({
      accountId: first.id, circleId: circle.id, guarantorName: "Sandbox reserve", coverageLimit: 199,
    });
    assert.ok("error" in insufficient);
    assert.equal(insufficient.status, 409);
    assert.equal(circle.status, "forming");

    const reserved = reserveSandboxProtectionCoverage({
      accountId: first.id, circleId: circle.id, guarantorName: "Sandbox reserve", coverageLimit: 200,
    });
    assert.ok(!("error" in reserved));
    assert.equal(circle.protectionPolicy.coverageStatus, "reserved");
    assert.equal(circle.status, "forming");

    fundSandboxSecurityDeposit({ accountId: first.id, circleId: circle.id });
    assert.equal(circle.status, "forming");
    fundSandboxSecurityDeposit({ accountId: second.id, circleId: circle.id });
    assert.equal(circle.status, "active");
  } finally {
    restoreSandboxStore(baseline);
  }
});

test("member-backed protection consumes the late position deposit then pauses before an uncovered payout", () => {
  const baseline = snapshotSandboxStore();
  try {
    const { first, second, circle } = createTwoMemberCircle();
    const secondMember = circle.members.find((member) => member.accountId === second.id)!;

    const covered = coverMissedSandboxContribution({ circleId: circle.id, memberId: secondMember.id });
    assert.ok(!("error" in covered));
    assert.equal(covered.source, "member_deposit");
    assert.equal(secondMember.securityDepositStatus, "used");
    assert.equal(secondMember.arrearsStatus, "deposit_used");

    contributeFromSandboxWallet({ accountId: first.id, circleId: circle.id });
    assert.equal(circle.currentRound, 2);

    const exhausted = coverMissedSandboxContribution({ circleId: circle.id, memberId: secondMember.id });
    assert.ok("error" in exhausted);
    assert.equal(exhausted.status, 409);
    assert.equal(circle.status, "paused");
    assert.equal(circle.completedRounds.length, 1);
  } finally {
    restoreSandboxStore(baseline);
  }
});

test("reserve-backed protection pays one idempotent claim and creates recovery debt", () => {
  const baseline = snapshotSandboxStore();
  try {
    const { first, second, circle } = createTwoMemberCircle();
    const firstMember = circle.members.find((member) => member.accountId === first.id)!;
    firstMember.securityDepositStatus = "used";
    firstMember.securityDepositRemaining = 0;
    const reserved = reserveSandboxProtectionCoverage({
      accountId: first.id,
      circleId: circle.id,
      guarantorName: "Sandbox protection reserve",
      coverageLimit: 200,
    });
    assert.ok(!("error" in reserved));
    assert.equal(circle.protectionPolicy.requiredCoverage, 200);

    const covered = coverMissedSandboxContribution({ circleId: circle.id, memberId: firstMember.id });
    assert.ok(!("error" in covered));
    assert.equal(covered.source, "protection_reserve");
    assert.equal(circle.protectionClaims.length, 1);
    assert.equal(circle.protectionClaims[0].status, "recovery_due");
    assert.equal(firstMember.arrearsStatus, "recovery_due");
    assert.equal(circle.protectionPolicy.coverageRemaining, 100);

    const replay = coverMissedSandboxContribution({ circleId: circle.id, memberId: firstMember.id });
    assert.ok(!("error" in replay));
    assert.equal(replay.idempotentReplay, true);
    assert.equal(circle.protectionClaims.length, 1);

    contributeFromSandboxWallet({ accountId: second.id, circleId: circle.id });
    assert.equal(circle.currentRound, 2);
    assert.deepEqual(circle.completedRounds, [1]);
  } finally {
    restoreSandboxStore(baseline);
  }
});
