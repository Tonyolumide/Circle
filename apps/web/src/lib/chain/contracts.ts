import { getAddress, isAddress } from "ethers";

const vaultAbi = [
  "function token() view returns (address)",
  "function balanceOf(address member) view returns (uint256)",
  "function deposit(uint256 amount)",
  "function withdraw(uint256 amount)",
  "event Deposited(address indexed member, uint256 amount, uint256 newBalance)",
  "event Withdrawn(address indexed member, uint256 amount, uint256 newBalance)",
] as const;

const circleAbi = [
  "function status() view returns (uint8)",
  "function contributionAmount() view returns (uint256)",
  "function currentRound() view returns (uint256)",
  "function nextRoundAt() view returns (uint256)",
  "function currentRecipient() view returns (address)",
  "function securityDeposit(address member) view returns (uint256)",
  "function missedPayments(address member) view returns (uint256)",
  "function members() view returns (address[])",
  "function maxFeeBps() view returns (uint16)",
  "function treasury() view returns (address)",
  "function currentPotPreview() view returns (uint256 pot, uint256 fee, uint256 netPayout)",
  "function previewFeeForRound(uint256 round) view returns (uint256 fee, uint256 netPayout)",
  "function requiredDepositFor(address member) view returns (uint256)",
  "function requiredDepositForPosition(uint256 position) view returns (uint256)",
  "function fundDeposit()",
  "function processRound()",
  "event RoundProcessed(uint256 indexed round, address indexed recipient, uint256 pot, uint256 netPayout, uint256 processedAt)",
  "event MissedPaymentCovered(address indexed member, uint256 indexed round, uint256 amount)",
  "event ProtocolFeeCollected(uint256 indexed round, address indexed treasury, uint256 amount)",
] as const;

const erc20Abi = [
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
] as const;

function validAddress(value: string | undefined) {
  const candidate = value?.trim();
  return candidate && isAddress(candidate) ? getAddress(candidate) : "";
}

export const contracts = {
  vaultAbi,
  circleAbi,
  erc20Abi,
  vaultAddress: validAddress(
    process.env.NEXT_PUBLIC_GIWA_SAVINGS_VAULT_ADDRESS
      ?? process.env.NEXT_PUBLIC_GIWA_VAULT_ADDRESS,
  ),
  factoryAddress: validAddress(process.env.NEXT_PUBLIC_GIWA_FACTORY_ADDRESS),
  tokenAddress: validAddress(process.env.NEXT_PUBLIC_GIWA_TOKEN_ADDRESS),
};

export const circleStatusLabel: Record<number, string> = {
  0: "Funding",
  1: "Active",
  2: "Completed",
  3: "Cancelled",
};
