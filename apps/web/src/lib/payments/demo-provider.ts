import { randomUUID } from "node:crypto";
import type { FiatPaymentProvider, FiatQuote, FiatQuoteRequest, PaymentSession } from "./types";

const percentageFees = {
  bank_transfer: 0,
  debit_card: 0.019,
  mobile_money: 0.01,
  wallet: 0,
} as const;

export class DemoPaymentProvider implements FiatPaymentProvider {
  async createQuote(input: FiatQuoteRequest): Promise<FiatQuote> {
    const fee = Number((input.amount * percentageFees[input.method]).toFixed(2));

    return {
      ...input,
      id: `quote_${randomUUID()}`,
      provider: "demo",
      fee,
      total: Number((input.amount + fee).toFixed(2)),
      settlement: input.method === "bank_transfer" ? "Usually within 2 hours" : "Usually within minutes",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    };
  }

  async createSession(quote: FiatQuote): Promise<PaymentSession> {
    const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
    return {
      id: `pay_${randomUUID()}`,
      quoteId: quote.id,
      status: "awaiting_payment",
      provider: "demo",
      reference: `CIRCLE-${suffix}`,
      instructions: {
        accountName: "The Circle Sandbox",
        accountNumber: "00000000",
        sortCode: "00-00-00",
        message:
          quote.method === "bank_transfer"
            ? "Use the exact reference so the sandbox can match your transfer. Do not send real money."
            : "This is a simulated payment session. No charge will be made.",
      },
    };
  }
}
