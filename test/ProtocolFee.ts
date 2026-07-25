import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

const USDC = 10n ** 6n;
const CONTRIBUTION = 100n * USDC;
const ROUND_DURATION = 7 * 24 * 60 * 60;
const FUNDING_PERIOD = 3 * 24 * 60 * 60;
const FIVE_PERCENT_BPS = 500;

describe("Protocol fee curve", function () {
  it("rejects a factory fee above the 5% cap", async function () {
    const [, treasury] = await ethers.getSigners();
    const FactoryFactory = await ethers.getContractFactory("SavingsCircleFactory");

    await expect(FactoryFactory.deploy(treasury.address, 501)).to.be.revertedWithCustomError(
      FactoryFactory,
      "FeeExceedsCap",
    );
  });

  it("rejects a nonzero fee with no treasury to receive it", async function () {
    const FactoryFactory = await ethers.getContractFactory("SavingsCircleFactory");

    await expect(FactoryFactory.deploy(ethers.ZeroAddress, FIVE_PERCENT_BPS)).to.be.revertedWithCustomError(
      FactoryFactory,
      "InvalidTreasury",
    );
  });

  it("a circle creator cannot configure their own fee — createCircle has no fee parameter at all", async function () {
    const [, treasury, attacker, alice, bob] = await ethers.getSigners();
    const token: any = await ethers.deployContract("MockUSDC");
    const factory: any = await ethers.deployContract("SavingsCircleFactory", [treasury.address, FIVE_PERCENT_BPS]);

    await factory
      .connect(attacker)
      .createCircle(token.target, ethers.ZeroAddress, [alice.address, bob.address], CONTRIBUTION, ROUND_DURATION, FUNDING_PERIOD);
    const circle: any = await ethers.getContractAt("SavingsCircle", (await factory.circles())[0]);

    expect(await circle.maxFeeBps()).to.equal(FIVE_PERCENT_BPS);
    expect(await circle.treasury()).to.equal(treasury.address);
  });

  it("declines linearly from the max rate at the first payout to zero at the last, across a 4-member circle", async function () {
    const [coordinator, alice, bob, carol, dan, treasury] = await ethers.getSigners();
    const members = [alice, bob, carol, dan];
    const memberAddrs = members.map((m) => m.address);

    const token: any = await ethers.deployContract("MockUSDC");
    const factory: any = await ethers.deployContract("SavingsCircleFactory", [treasury.address, FIVE_PERCENT_BPS]);
    for (const member of members) await token.mint(member.address, 1_000n * USDC);

    await factory
      .connect(coordinator)
      .createCircle(token.target, ethers.ZeroAddress, memberAddrs, CONTRIBUTION, ROUND_DURATION, FUNDING_PERIOD);
    const circle: any = await ethers.getContractAt("SavingsCircle", (await factory.circles())[0]);

    for (const member of members) {
      await token.connect(member).approve(circle.target, ethers.MaxUint256);
      await circle.connect(member).fundDeposit();
    }

    const pot = 4n * CONTRIBUTION; // 400 USDC
    // fee(round) = pot * maxFeeBps * (count - 1 - round) / (10000 * (count - 1)), count = 4
    const expectedFees = [0, 1, 2, 3].map(
      (round) => (pot * BigInt(FIVE_PERCENT_BPS) * BigInt(3 - round)) / (10_000n * 3n),
    );
    expect(expectedFees).to.deep.equal([20_000_000n, 13_333_333n, 6_666_666n, 0n]); // ~20, ~13.33, ~6.67, 0 USDC

    // The whole schedule is visible before any round runs — not just the caller's own slot.
    for (let round = 0; round < 4; round++) {
      const preview = await circle.previewFeeForRound(round);
      expect(preview.fee).to.equal(expectedFees[round]);
      expect(preview.netPayout).to.equal(pot - expectedFees[round]);
    }

    let treasuryBalance = await token.balanceOf(treasury.address);
    for (let round = 0; round < 4; round++) {
      await time.increaseTo(await circle.nextRoundAt());
      const recipient = members[round];
      const expectedFee = expectedFees[round];
      const expectedNet = pot - expectedFee;

      const tx = circle.processRound();
      if (expectedFee > 0n) {
        await expect(tx)
          .to.emit(circle, "RoundProcessed")
          .withArgs(round, recipient.address, pot, expectedNet, anyValue)
          .and.to.emit(circle, "ProtocolFeeCollected")
          .withArgs(round, treasury.address, expectedFee);
      } else {
        await expect(tx).to.emit(circle, "RoundProcessed").withArgs(round, recipient.address, pot, expectedNet, anyValue);
      }

      treasuryBalance += expectedFee;
      expect(await token.balanceOf(treasury.address)).to.equal(treasuryBalance);
    }

    // Position-sensitive deposits remain locked until withdrawal. Alice's early
    // slot locks 300 USDC; Dan's final slot locks 100 USDC.
    expect(await token.balanceOf(alice.address)).to.equal(300n * USDC + (pot - expectedFees[0]));
    expect(await token.balanceOf(dan.address)).to.equal(500n * USDC + pot); // round 3, zero fee
  });

  it("allows a zero fee with no treasury configured, matching wallet-only behavior exactly", async function () {
    const FactoryFactory = await ethers.getContractFactory("SavingsCircleFactory");
    const factory = await FactoryFactory.deploy(ethers.ZeroAddress, 0);
    expect(await factory.maxFeeBps()).to.equal(0);
    expect(await factory.treasury()).to.equal(ethers.ZeroAddress);
  });
});
