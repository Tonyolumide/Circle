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

  console.log(`Deploying GIWA Sepolia test contracts from ${deployer.address}`);
  console.log(`Authorizing contribution relayer ${relayerAddress}`);

  const token = await ethers.deployContract("MockUSDC");
  await token.waitForDeployment();
  const factory = await ethers.deployContract("SavingsCircleFactory");
  await factory.waitForDeployment();
  const registry = await ethers.deployContract("CircleContributionRegistry", [relayerAddress]);
  await registry.waitForDeployment();

  console.log(`MockUSDC=${token.target}`);
  console.log(`SavingsCircleFactory=${factory.target}`);
  console.log(`CircleContributionRegistry=${registry.target}`);
  console.log(`Registry explorer: https://sepolia-explorer.giwa.io/address/${registry.target}`);
  console.log("Set GIWA_CONTRIBUTION_REGISTRY_ADDRESS and GIWA_RELAYER_PRIVATE_KEY in the web runtime before submitting records.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
