export const paymentMethods = ["bank_transfer", "debit_card", "mobile_money", "wallet"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export type FiatQuoteRequest = {
  circleId: string;
  amount: number;
  currency: SupportedCurrency;
  method: PaymentMethod;
};

export type FiatQuote = FiatQuoteRequest & {
  id: string;
  provider: "demo";
  fee: number;
  total: number;
  settlement: string;
  expiresAt: string;
};

export type PaymentSession = {
  id: string;
  quoteId: string;
  status: "awaiting_payment" | "processing" | "settled" | "failed";
  provider: "demo";
  reference: string;
  instructions: {
    accountName?: string;
    accountNumber?: string;
    sortCode?: string;
    message: string;
  };
};

export interface FiatPaymentProvider {
  createQuote(input: FiatQuoteRequest): Promise<FiatQuote>;
  createSession(quote: FiatQuote): Promise<PaymentSession>;
}
import type { SupportedCurrency } from "@/lib/currency";
