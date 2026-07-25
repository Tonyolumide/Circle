import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

const USDC = 10n ** 6n;
const CONTRIBUTION = 100n * USDC;
const ROUND_DURATION = 7 * 24 * 60 * 60;
const FUNDING_PERIOD = 3 * 24 * 60 * 60;

describe("SavingsVault", function () {
  async function deployVaultFixture() {
    const [coordinator, alice, bob, carol, outsider] = await ethers.getSigners();

    const token: any = await ethers.deployContract("MockUSDC");
    const factory: any = await ethers.deployContract("SavingsCircleFactory", [ethers.ZeroAddress, 0]);
    const vault: any = await ethers.deployContract("SavingsVault", [
      token.target,
      factory.target,
    ]);

    for (const member of [alice, bob, carol]) {
      await token.mint(member.address, 1_000n * USDC);
    }

    return { coordinator, alice, bob, carol, outsider, token, factory, vault };
  }

  async function createVaultCircle(fixture: Awaited<ReturnType<typeof deployVaultFixture>>) {
    const { coordinator, alice, bob, carol, token, factory, vault } = fixture;
    const members = [alice.address, bob.address, carol.address];
    const circleAddress = await factory
      .connect(coordinator)
      .createCircle.staticCall(
        token.target,
        vault.target,
        members,
        CONTRIBUTION,
        ROUND_DURATION,
        FUNDING_PERIOD,
      );
    await factory
      .connect(coordinator)
      .createCircle(
        token.target,
        vault.target,
        members,
        CONTRIBUTION,
        ROUND_DURATION,
        FUNDING_PERIOD,
      );

    const circle: any = await ethers.getContractAt("SavingsCircle", circleAddress);
    return { circle, members };
  }

  it("lets a member deposit and withdraw freely", async function () {
    const { alice, token, vault } = await deployVaultFixture();

    await token.connect(alice).approve(vault.target, 500n * USDC);
    await expect(vault.connect(alice).deposit(500n * USDC))
      .to.emit(vault, "Deposited")
      .withArgs(alice.address, 500n * USDC, 500n * USDC);
    expect(await vault.balanceOf(alice.address)).to.equal(500n * USDC);
    expect(await token.balanceOf(alice.address)).to.equal(500n * USDC);

    await expect(vault.connect(alice).withdraw(200n * USDC))
      .to.emit(vault, "Withdrawn")
      .withArgs(alice.address, 200n * USDC, 300n * USDC);
    expect(await token.balanceOf(alice.address)).to.equal(700n * USDC);
  });

  it("rejects invalid withdrawals and unauthorized pulls", async function () {
    const { alice, outsider, token, vault } = await deployVaultFixture();
    await token.connect(alice).approve(vault.target, CONTRIBUTION);
    await vault.connect(alice).deposit(CONTRIBUTION);

    await expect(vault.connect(alice).withdraw(CONTRIBUTION + 1n))
      .to.be.revertedWithCustomError(vault, "InsufficientBalance");
    await expect(vault.connect(outsider).pullFrom(alice.address, 1n))
      .to.be.revertedWithCustomError(vault, "NotAuthorizedCircle");
  });

  it("rejects a vault from another factory or for another token", async function () {
    const { coordinator, alice, bob, token, factory, vault } = await deployVaultFixture();
    const otherToken: any = await ethers.deployContract("MockUSDC");
    const otherFactory: any = await ethers.deployContract("SavingsCircleFactory", [ethers.ZeroAddress, 0]);
    const wrongFactoryVault: any = await ethers.deployContract("SavingsVault", [
      token.target,
      otherFactory.target,
    ]);

    const args = [
      [alice.address, bob.address],
      CONTRIBUTION,
      ROUND_DURATION,
      FUNDING_PERIOD,
    ] as const;

    await expect(
      factory
        .connect(coordinator)
        .createCircle(token.target, wrongFactoryVault.target, ...args),
    ).to.be.revertedWithCustomError(factory, "InvalidVault");
    await expect(
      factory
        .connect(coordinator)
        .createCircle(otherToken.target, vault.target, ...args),
    ).to.be.revertedWithCustomError(factory, "InvalidVault");
  });

  it("funds a deposit and round entirely from prepaid savings", async function () {
    const fixture = await deployVaultFixture();
    const { alice, bob, carol, token, vault } = fixture;
    const { circle } = await createVaultCircle(fixture);

    for (const [index, member] of [alice, bob, carol].entries()) {
      const prepaidAmount = [4n, 3n, 2n][index] * CONTRIBUTION;
      await token.connect(member).approve(vault.target, prepaidAmount);
      await vault.connect(member).deposit(prepaidAmount);
      await expect(circle.connect(member).fundDeposit()).to.emit(circle, "DepositFunded");
    }

    expect(await circle.status()).to.equal(1);
    expect(await token.allowance(alice.address, circle.target)).to.equal(0);
    expect(await vault.balanceOf(alice.address)).to.equal(CONTRIBUTION);

    await time.increaseTo(await circle.nextRoundAt());
    await expect(circle.processRound())
      .to.emit(circle, "RoundProcessed")
      .withArgs(0, alice.address, 3n * CONTRIBUTION, 3n * CONTRIBUTION, anyValue);

    for (const member of [alice, bob, carol]) {
      expect(await vault.balanceOf(member.address)).to.equal(0);
      expect(await circle.missedPayments(member.address)).to.equal(0);
    }
    expect(await token.balanceOf(alice.address)).to.equal(900n * USDC);
    expect(await token.balanceOf(bob.address)).to.equal(700n * USDC);
    expect(await token.balanceOf(carol.address)).to.equal(800n * USDC);
  });

  it("uses wallet allowance for the remainder of a partial vault balance", async function () {
    const fixture = await deployVaultFixture();
    const { alice, bob, carol, token, vault } = fixture;
    const { circle } = await createVaultCircle(fixture);

    for (const member of [alice, bob, carol]) {
      await token.connect(member).approve(circle.target, ethers.MaxUint256);
      await circle.connect(member).fundDeposit();
    }

    await token.connect(bob).approve(vault.target, 40n * USDC);
    await vault.connect(bob).deposit(40n * USDC);
    await token.connect(bob).approve(circle.target, 60n * USDC);

    await time.increaseTo(await circle.nextRoundAt());
    await expect(circle.processRound()).to.emit(circle, "RoundProcessed");

    expect(await vault.balanceOf(bob.address)).to.equal(0);
    expect(await circle.missedPayments(bob.address)).to.equal(0);
    expect(await circle.securityDeposit(bob.address)).to.equal(2n * CONTRIBUTION);
  });
});
