import type { SupportedCurrency } from "@/lib/currency";

const usdValue: Record<SupportedCurrency, number> = {
  GBP: 1.27,
  NGN: 0.00065,
  USD: 1,
  EUR: 1.09,
};

export const sandboxSwapFeeRate = 0.005;

export function getSandboxSwapQuote(from: SupportedCurrency, to: SupportedCurrency, amount: number) {
  const rate = usdValue[from] / usdValue[to];
  const grossTargetAmount = amount * rate;
  const fee = grossTargetAmount * sandboxSwapFeeRate;
  return {
    rate,
    fee: Math.round((fee + Number.EPSILON) * 100) / 100,
    targetAmount: Math.round((grossTargetAmount - fee + Number.EPSILON) * 100) / 100,
  };
}
