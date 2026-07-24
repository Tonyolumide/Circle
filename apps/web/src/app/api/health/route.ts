import { NextResponse } from "next/server";
import { getProductionReadiness } from "@/lib/persistence/readiness";

export async function GET() {
  const readiness = getProductionReadiness();
  return NextResponse.json(
    {
      status: "ok",
      product: "The Circle",
      readyForRealMoney: readiness.readyForRealMoney,
      environment: readiness.environment,
      services: readiness.services,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
