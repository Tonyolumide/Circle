import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

const USDC = 10n ** 6n;
const CONTRIBUTION = 100n * USDC;
const ROUND_DURATION = 7 * 24 * 60 * 60;
const FUNDING_PERIOD = 3 * 24 * 60 * 60;

describe("SavingsCircle", function () {
  async function deployFixture() {
    const [coordinator, alice, bob, carol, outsider] = await ethers.getSigners();

    // Hardhat resolves contract methods at runtime; generated TypeChain bindings are deferred
    // until the application batch, so the test harness uses dynamic contract types for now.
    const token: any = await ethers.deployContract("MockUSDC");
    const factory: any = await ethers.deployContract("SavingsCircleFactory", [ethers.ZeroAddress, 0]);
    const members = [alice.address, bob.address, carol.address];

    for (const member of [alice, bob, carol]) {
      await token.mint(member.address, 1_000n * USDC);
    }

    const circleAddress = await factory
      .connect(coordinator)
      .createCircle.staticCall(
        token.target,
        ethers.ZeroAddress,
        members,
        CONTRIBUTION,
        ROUND_DURATION,
        FUNDING_PERIOD,
      );

    await factory
      .connect(coordinator)
      .createCircle(
        token.target,
        ethers.ZeroAddress,
        members,
        CONTRIBUTION,
        ROUND_DURATION,
        FUNDING_PERIOD,
      );

    const circle: any = await ethers.getContractAt("SavingsCircle", circleAddress);
    return { coordinator, alice, bob, carol, outsider, token, factory, circle, members };
  }

  async function approveAndFund(
    circle: any,
    token: any,
    members: any[],
  ) {
    for (const member of members) {
      await token.connect(member).approve(circle.target, ethers.MaxUint256);
      await circle.connect(member).fundDeposit();
    }
  }

  it("creates a discoverable circle with a fixed payout order", async function () {
    const { factory, circle, members, coordinator } = await deployFixture();

    expect(await factory.circleCount()).to.equal(1);
    expect(await factory.circles()).to.deep.equal([circle.target]);
    expect(await circle.members()).to.deep.equal(members);
    expect(await circle.coordinator()).to.equal(coordinator.address);
    expect(await circle.currentRecipient()).to.equal(members[0]);
  });

  it("activates only after every member locks their position-sensitive deposit", async function () {
    const { circle, token, alice, bob, carol, outsider } = await deployFixture();

    await expect(circle.connect(outsider).fundDeposit()).to.be.revertedWithCustomError(
      circle,
      "NotMember",
    );

    expect(await circle.requiredDepositFor(alice.address)).to.equal(3n * CONTRIBUTION);
    expect(await circle.requiredDepositFor(bob.address)).to.equal(2n * CONTRIBUTION);
    expect(await circle.requiredDepositFor(carol.address)).to.equal(CONTRIBUTION);

    for (const member of [alice, bob]) {
      await token.connect(member).approve(circle.target, ethers.MaxUint256);
      await circle.connect(member).fundDeposit();
    }
    expect(await circle.status()).to.equal(0);

    await token.connect(carol).approve(circle.target, CONTRIBUTION);
    await expect(circle.connect(carol).fundDeposit()).to.emit(circle, "CircleActivated");
    expect(await circle.status()).to.equal(1);
    expect(await token.balanceOf(circle.target)).to.equal(6n * CONTRIBUTION);
  });

  it("pulls contributions and pays the correct recipient on schedule", async function () {
    const { circle, token, alice, bob, carol, outsider } = await deployFixture();
    await approveAndFund(circle, token, [alice, bob, carol]);

    await expect(circle.connect(outsider).processRound()).to.be.revertedWithCustomError(
      circle,
      "ContributionNotDue",
    );

    await time.increaseTo(await circle.nextRoundAt());
    await expect(circle.connect(outsider).processRound())
      .to.emit(circle, "RoundProcessed")
      .withArgs(0, alice.address, 3n * CONTRIBUTION, 3n * CONTRIBUTION, anyValue);

    expect(await token.balanceOf(alice.address)).to.equal(900n * USDC);
    expect(await token.balanceOf(bob.address)).to.equal(700n * USDC);
    expect(await token.balanceOf(carol.address)).to.equal(800n * USDC);
    expect(await circle.currentRecipient()).to.equal(bob.address);
  });

  it("covers one missed payment from the member's deposit", async function () {
    const { circle, token, alice, bob, carol } = await deployFixture();
    await approveAndFund(circle, token, [alice, bob, carol]);

    await token.connect(bob).approve(circle.target, 0);
    await time.increaseTo(await circle.nextRoundAt());

    await expect(circle.processRound())
      .to.emit(circle, "MissedPaymentCovered")
      .withArgs(bob.address, 0, CONTRIBUTION);

    expect(await circle.securityDeposit(bob.address)).to.equal(CONTRIBUTION);
    expect(await circle.missedPayments(bob.address)).to.equal(1);
    expect(await token.balanceOf(alice.address)).to.equal(900n * USDC);
  });

  it("reverts atomically when a member misses again without deposit coverage", async function () {
    const { circle, token, alice, bob, carol } = await deployFixture();
    await approveAndFund(circle, token, [alice, bob, carol]);
    await token.connect(carol).approve(circle.target, 0);

    await time.increaseTo(await circle.nextRoundAt());
    await circle.processRound();

    const aliceBalanceBefore = await token.balanceOf(alice.address);
    await time.increaseTo(await circle.nextRoundAt());
    await expect(circle.processRound())
      .to.be.revertedWithCustomError(circle, "InsufficientPaymentCoverage")
      .withArgs(carol.address);
    expect(await token.balanceOf(alice.address)).to.equal(aliceBalanceBefore);
    expect(await circle.currentRound()).to.equal(1);
  });

  it("completes the cycle and returns every unused deposit", async function () {
    const { circle, token, alice, bob, carol } = await deployFixture();
    await approveAndFund(circle, token, [alice, bob, carol]);

    for (let round = 0; round < 3; round += 1) {
      await time.increaseTo(await circle.nextRoundAt());
      await circle.processRound();
    }

    expect(await circle.status()).to.equal(2);
    expect(await circle.currentRecipient()).to.equal(ethers.ZeroAddress);

    for (const [index, member] of [alice, bob, carol].entries()) {
      const expectedDeposit = [3n, 2n, 1n][index] * CONTRIBUTION;
      await expect(circle.connect(member).withdrawDeposit())
        .to.emit(circle, "DepositWithdrawn")
        .withArgs(member.address, expectedDeposit);
      expect(await token.balanceOf(member.address)).to.equal(1_000n * USDC);
    }
    expect(await token.balanceOf(circle.target)).to.equal(0);
  });

  it("lets funded members recover deposits if the coordinator cancels before activation", async function () {
    const { circle, token, coordinator, alice, outsider } = await deployFixture();
    await token.connect(alice).approve(circle.target, 3n * CONTRIBUTION);
    await circle.connect(alice).fundDeposit();

    await expect(circle.connect(outsider).cancelBeforeActivation()).to.be.revertedWithCustomError(
      circle,
      "FundingStillOpen",
    );
    await expect(circle.connect(coordinator).cancelBeforeActivation()).to.emit(
      circle,
      "CircleCancelled",
    );

    await circle.connect(alice).withdrawDeposit();
    expect(await token.balanceOf(alice.address)).to.equal(1_000n * USDC);
  });
});
