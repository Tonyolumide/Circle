export const supportedCurrencies = ["GBP", "NGN", "USD", "EUR"] as const;

export type SupportedCurrency = (typeof supportedCurrencies)[number];

export const currencyOptions: ReadonlyArray<{
  code: SupportedCurrency;
  label: string;
  symbol: string;
}> = [
  { code: "GBP", label: "British pound", symbol: "£" },
  { code: "NGN", label: "Nigerian naira", symbol: "₦" },
  { code: "USD", label: "US dollar", symbol: "$" },
  { code: "EUR", label: "Euro", symbol: "€" },
];

export function currencySymbol(currency: SupportedCurrency) {
  return currencyOptions.find((option) => option.code === currency)?.symbol ?? currency;
}

export function formatMoney(amount: number, currency: SupportedCurrency, fractionDigits = 0) {
  const formattedAmount = new Intl.NumberFormat("en-GB", {
    style: "decimal",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Math.abs(amount));
  return `${amount < 0 ? "-" : ""}${currencySymbol(currency)}${formattedAmount}`;
}
