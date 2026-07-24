export const giwaSepolia = {
  id: 91342,
  name: "GIWA Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrl: "https://sepolia-rpc.giwa.io",
  explorerUrl: "https://sepolia-explorer.giwa.io",
  productionReady: false,
} as const;

export function explorerAddressUrl(address: string) {
  return `${giwaSepolia.explorerUrl}/address/${address}`;
}

export function explorerTransactionUrl(hash: string) {
  return `${giwaSepolia.explorerUrl}/tx/${hash}`;
}
