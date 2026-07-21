import { paymentMethods, type FiatQuoteRequest } from "./types";

const supportedCurrencies = ["GBP", "NGN", "GHS", "KES", "USD"] as const;

export function parseQuoteRequest(value: unknown): FiatQuoteRequest {
  if (!value || typeof value !== "object") throw new Error("Invalid request body");
  const body = value as Record<string, unknown>;

  if (typeof body.circleId !== "string" || body.circleId.length < 2 || body.circleId.length > 80) {
    throw new Error("A valid circle is required");
  }
  if (typeof body.amount !== "number" || !Number.isFinite(body.amount) || body.amount < 1 || body.amount > 10_000) {
    throw new Error("Amount must be between 1 and 10,000");
  }
  if (!supportedCurrencies.includes(body.currency as (typeof supportedCurrencies)[number])) {
    throw new Error("Currency is not supported in this sandbox");
  }
  if (!paymentMethods.includes(body.method as (typeof paymentMethods)[number])) {
    throw new Error("Payment method is not supported");
  }

  return body as FiatQuoteRequest;
}

export function parseQuote(value: unknown) {
  parseQuoteRequest(value);
  const body = value as Record<string, unknown>;

  if (typeof body.id !== "string" || typeof body.fee !== "number" || typeof body.total !== "number") {
    throw new Error("Invalid quote");
  }
  if (body.provider !== "demo" || typeof body.settlement !== "string" || typeof body.expiresAt !== "string") {
    throw new Error("Invalid quote provider data");
  }

  return value as import("./types").FiatQuote;
}
