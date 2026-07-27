import "server-only";

export type ProductionReadiness = {
  readyForRealMoney: false;
  environment: "sandbox" | "production_foundation";
  services: {
    database: {
      configured: boolean;
      durable: boolean;
      engine: "memory" | "d1" | "postgresql";
      cutoverMode: "off" | "shadow" | "authoritative";
    };
    authentication: { configured: boolean; productionReady: boolean };
    payments: { provider: string; live: boolean };
    giwa: { configured: boolean; network: "GIWA Sepolia"; chainId: 91342 };
  };
};

export function getProductionReadiness(): ProductionReadiness {
  const postgresConfigured = Boolean(process.env.DATABASE_URL?.trim() || process.env.HYPERDRIVE);
  const d1Configured = process.env.CIRCLE_DURABLE_SANDBOX === "true";
  const databaseConfigured = postgresConfigured || d1Configured;
  const cutoverMode = parseCutoverMode(process.env.POSTGRES_CUTOVER_MODE);
  const authConfigured = Boolean(process.env.AUTH_SECRET?.trim() || process.env.CIRCLE_HOSTED_AUTH === "true");
  const paymentProvider = process.env.PAYMENT_PROVIDER?.trim() || "demo";
  const giwaConfigured = Boolean(process.env.GIWA_CONTRIBUTION_REGISTRY_ADDRESS?.trim() && process.env.GIWA_RELAYER_PRIVATE_KEY?.trim());

  return {
    readyForRealMoney: false,
    environment: databaseConfigured || authConfigured || giwaConfigured ? "production_foundation" : "sandbox",
    services: {
      database: {
        configured: databaseConfigured,
        durable: databaseConfigured,
        engine: postgresConfigured && cutoverMode !== "off" ? "postgresql" : d1Configured ? "d1" : "memory",
        cutoverMode,
      },
      authentication: { configured: authConfigured, productionReady: false },
      payments: { provider: paymentProvider, live: paymentProvider !== "demo" },
      giwa: { configured: giwaConfigured, network: "GIWA Sepolia", chainId: 91342 },
    },
  };
}

function parseCutoverMode(value?: string) {
  return value === "shadow" || value === "authoritative" ? value : "off";
}
