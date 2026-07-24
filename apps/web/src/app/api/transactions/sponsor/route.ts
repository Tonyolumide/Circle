import { NextResponse } from "next/server";
import { getGiwaStatus, recordContributionOnGiwa } from "@/lib/chain/giwa-client";
import { getDemoAccount } from "@/lib/demo-session";
import { attachGiwaContribution, getSandboxCircle, getSettlementForAccount, roleForAccount } from "@/lib/sandbox-store";

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = (await request.json()) as Record<string, unknown>;
  const settlementId = typeof body.settlementId === "string" ? body.settlementId : "";
  if (!settlementId) return NextResponse.json({ error: "A settlement is required" }, { status: 400 });

  const settlement = getSettlementForAccount(settlementId, account.id);
  if (!settlement) return NextResponse.json({ error: "Settlement not found" }, { status: 404 });
  if (settlement.onchain) return NextResponse.json({ record: settlement.onchain, idempotentReplay: true }, { headers: { "cache-control": "no-store" } });

  const circle = getSandboxCircle(settlement.circleId);
  if (!circle || !roleForAccount(circle, account.id)) return NextResponse.json({ error: "Circle membership not found" }, { status: 403 });
  if (circle.mode !== "protected") return NextResponse.json({ error: "Only protected-circle settlements can be recorded on GIWA" }, { status: 409 });

  const network = await getGiwaStatus();
  if (!network.reachable) return NextResponse.json({ error: "GIWA Sepolia is temporarily unavailable", code: "GIWA_UNAVAILABLE", network }, { status: 503 });
  if (!network.configured) return NextResponse.json({ error: "GIWA testnet deployment is not configured yet", code: "GIWA_NOT_CONFIGURED", network }, { status: 503 });
  if (network.relayerFunded === false) return NextResponse.json({ error: "The GIWA testnet writer needs test ETH", code: "GIWA_RELAYER_UNFUNDED", network }, { status: 503 });

  try {
    const record = await recordContributionOnGiwa({
      circleId: circle.id,
      accountId: account.id,
      providerEventId: settlement.providerEventId,
      round: circle.currentRound,
      amountMinor: Math.round(settlement.amount * 100),
      currency: settlement.currency,
    });
    attachGiwaContribution(settlement.id, account.id, record);
    return NextResponse.json({ record, network, idempotentReplay: false }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "GIWA transaction failed";
    const duplicate = message.toLowerCase().includes("already recorded") || message.toLowerCase().includes("duplicate");
    return NextResponse.json({ error: message, code: duplicate ? "GIWA_DUPLICATE" : "GIWA_TRANSACTION_FAILED", network }, { status: duplicate ? 409 : 502 });
  }
}
