import { ethers, network } from "hardhat";

async function main() {
  if (network.config.chainId !== 91342) {
    throw new Error(`Refusing deployment: expected GIWA Sepolia chain ID 91342, received ${network.config.chainId ?? "unknown"}`);
  }

  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("GIWA_DEPLOYER_PRIVATE_KEY is not configured");

  const relayerAddress = process.env.GIWA_RELAYER_ADDRESS
    ? ethers.getAddress(process.env.GIWA_RELAYER_ADDRESS)
    : deployer.address;

  const treasuryAddress = process.env.GIWA_TREASURY_ADDRESS
    ? ethers.getAddress(process.env.GIWA_TREASURY_ADDRESS)
    : deployer.address;
  const maxFeeBps = process.env.GIWA_PROTOCOL_MAX_FEE_BPS ? Number(process.env.GIWA_PROTOCOL_MAX_FEE_BPS) : 100; // 1% default, first slot

  console.log(`Deploying GIWA Sepolia test contracts from ${deployer.address}`);
  console.log(`Authorizing contribution relayer ${relayerAddress}`);
  console.log(`Protocol fee: ${maxFeeBps / 100}% at the first payout slot, declining to 0% at the last, to treasury ${treasuryAddress}`);

  const token = await ethers.deployContract("MockUSDC");
  await token.waitForDeployment();
  const factory = await ethers.deployContract("SavingsCircleFactory", [treasuryAddress, maxFeeBps]);
  await factory.waitForDeployment();
  const vault = await ethers.deployContract("SavingsVault", [token.target, factory.target]);
  await vault.waitForDeployment();
  const registry = await ethers.deployContract("CircleContributionRegistry", [relayerAddress]);
  await registry.waitForDeployment();

  console.log(`MockUSDC=${token.target}`);
  console.log(`SavingsCircleFactory=${factory.target}`);
  console.log(`SavingsVault=${vault.target}`);
  console.log(`CircleContributionRegistry=${registry.target}`);
  console.log(`Registry explorer: https://sepolia-explorer.giwa.io/address/${registry.target}`);
  console.log(`NEXT_PUBLIC_GIWA_SAVINGS_VAULT_ADDRESS=${vault.target}`);
  console.log(`NEXT_PUBLIC_GIWA_FACTORY_ADDRESS=${factory.target}`);
  console.log(`NEXT_PUBLIC_GIWA_TOKEN_ADDRESS=${token.target}`);
  console.log("Set GIWA_CONTRIBUTION_REGISTRY_ADDRESS and GIWA_RELAYER_PRIVATE_KEY in the web runtime before submitting records.");

  const configuredMembers = process.env.GIWA_CIRCLE_MEMBERS
    ?.split(",")
    .map((member) => member.trim())
    .filter(Boolean)
    .map((member) => ethers.getAddress(member));

  if (!configuredMembers?.length) {
    console.log("SavingsCircle skipped. Set GIWA_CIRCLE_MEMBERS to at least two comma-separated wallet addresses to deploy a wallet-funded test circle.");
    return;
  }
  if (configuredMembers.length < 2 || new Set(configuredMembers).size !== configuredMembers.length) {
    throw new Error("GIWA_CIRCLE_MEMBERS must contain at least two unique wallet addresses");
  }

  const contributionAmount = BigInt(process.env.GIWA_CIRCLE_CONTRIBUTION_MINOR ?? "100000000");
  const roundDuration = BigInt(process.env.GIWA_CIRCLE_ROUND_DURATION_SECONDS ?? "604800");
  const fundingPeriod = BigInt(process.env.GIWA_CIRCLE_FUNDING_PERIOD_SECONDS ?? "259200");
  if (contributionAmount <= 0 || roundDuration <= 0 || fundingPeriod <= 0) {
    throw new Error("SavingsCircle contribution and timing values must be positive integers");
  }

  const circleAddress = await (factory as any).createCircle.staticCall(
    token.target,
    vault.target,
    configuredMembers,
    contributionAmount,
    roundDuration,
    fundingPeriod,
  );
  const createTransaction = await (factory as any).createCircle(
    token.target,
    vault.target,
    configuredMembers,
    contributionAmount,
    roundDuration,
    fundingPeriod,
  );
  await createTransaction.wait();

  const testBalance = contributionAmount * BigInt(configuredMembers.length + 1);
  for (const member of configuredMembers) {
    await (await (token as any).mint(member, testBalance)).wait();
  }

  console.log(`SavingsCircle=${circleAddress}`);
  console.log(`SavingsVault explorer: https://sepolia-explorer.giwa.io/address/${vault.target}`);
  console.log(`SavingsCircle explorer: https://sepolia-explorer.giwa.io/address/${circleAddress}`);
  console.log(`Minted ${testBalance} test token minor units to each configured member for one full cycle.`);
  console.log(`NEXT_PUBLIC_GIWA_SAVINGS_CIRCLE_ADDRESS=${circleAddress}`);
  console.log(`NEXT_PUBLIC_GIWA_SAVINGS_VAULT_ADDRESS=${vault.target}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
