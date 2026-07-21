import { Contract, JsonRpcProvider, Wallet, getAddress, id } from "ethers";
import { explorerAddressUrl, explorerTransactionUrl, giwaSepolia } from "@/lib/chain/giwa";

const contributionRegistryAbi = [
  "function recordedSettlement(bytes32 settlementRef) view returns (bool)",
  "function recordContribution(bytes32 circleKey, bytes32 memberKey, uint256 round, uint256 amountMinor, bytes32 currencyKey, bytes32 settlementRef)",
] as const;

let provider: JsonRpcProvider | undefined;

function getProvider() {
  if (!provider) provider = new JsonRpcProvider(process.env.GIWA_RPC_URL ?? giwaSepolia.rpcUrl, giwaSepolia.id, { staticNetwork: true });
  return provider;
}

function getRegistryAddress() {
  const address = process.env.GIWA_CONTRIBUTION_REGISTRY_ADDRESS;
  return address ? getAddress(address) : undefined;
}

function getRelayer() {
  const privateKey = process.env.GIWA_RELAYER_PRIVATE_KEY;
  return privateKey ? new Wallet(privateKey, getProvider()) : undefined;
}

async function assertGiwaNetwork() {
  const network = await getProvider().getNetwork();
  if (Number(network.chainId) !== giwaSepolia.id) throw new Error(`Expected GIWA Sepolia chain ${giwaSepolia.id}, received ${network.chainId}`);
  return network;
}

export async function getGiwaStatus() {
  const configured = Boolean(process.env.GIWA_CONTRIBUTION_REGISTRY_ADDRESS && process.env.GIWA_RELAYER_PRIVATE_KEY);
  try {
    const registryAddress = getRegistryAddress();
    const relayer = getRelayer();
    await assertGiwaNetwork();
    const [latestBlock, relayerBalance] = await Promise.all([
      getProvider().getBlockNumber(),
      relayer ? getProvider().getBalance(relayer.address) : Promise.resolve(undefined),
    ]);
    return {
      network: giwaSepolia.name,
      chainId: giwaSepolia.id,
      reachable: true,
      configured: Boolean(registryAddress && relayer),
      latestBlock,
      registryAddress,
      registryExplorerUrl: registryAddress ? explorerAddressUrl(registryAddress) : undefined,
      relayerAddress: relayer?.address,
      relayerFunded: relayerBalance === undefined ? undefined : Boolean(relayerBalance),
      testnet: true,
    } as const;
  } catch (error) {
    return {
      network: giwaSepolia.name,
      chainId: giwaSepolia.id,
      reachable: false,
      configured,
      error: error instanceof Error ? error.message : "GIWA Sepolia is unavailable",
      testnet: true,
    } as const;
  }
}

export async function recordContributionOnGiwa(input: {
  circleId: string;
  accountId: string;
  providerEventId: string;
  round: number;
  amountMinor: number;
  currency: string;
}) {
  const registryAddress = getRegistryAddress();
  const relayer = getRelayer();
  if (!registryAddress || !relayer) throw new Error("GIWA testnet writer is not configured");
  await assertGiwaNetwork();

  const settlementRef = id(`settlement:${input.providerEventId}`);
  const registry = new Contract(registryAddress, contributionRegistryAbi, relayer);
  if (await registry.recordedSettlement(settlementRef)) throw new Error("This settlement is already recorded on GIWA Sepolia");

  const transaction = await registry.recordContribution(
    id(`circle:${input.circleId}`),
    id(`member:${input.accountId}`),
    input.round,
    input.amountMinor,
    id(`currency:${input.currency}`),
    settlementRef,
  );
  const receipt = await transaction.wait(1);
  if (!receipt || receipt.status !== 1) throw new Error("GIWA transaction was not confirmed");

  return {
    network: giwaSepolia.name,
    chainId: giwaSepolia.id,
    status: "confirmed" as const,
    transactionHash: transaction.hash as string,
    explorerUrl: explorerTransactionUrl(transaction.hash),
    blockNumber: receipt.blockNumber,
    contractAddress: registryAddress,
    confirmedAt: new Date().toISOString(),
    testnet: true as const,
  };
}
