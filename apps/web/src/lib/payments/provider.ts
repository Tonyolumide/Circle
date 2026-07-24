import type { FiatPaymentProvider } from "./types";

let provider: FiatPaymentProvider | null = null;

export async function getPaymentProvider(): Promise<FiatPaymentProvider> {
  if (provider) return provider;

  const configuredProvider = process.env.PAYMENT_PROVIDER ?? "demo";
  if (configuredProvider !== "demo") {
    throw new Error(`Payment provider '${configuredProvider}' is not implemented in Batch 2`);
  }

  const { DemoPaymentProvider } = await import("./demo-provider");
  provider = new DemoPaymentProvider();
  return provider;
}
