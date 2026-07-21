import Link from "next/link";
import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { JoinCircleAction } from "@/components/join-circle-action";
import { getDemoAccount } from "@/lib/demo-session";
import { getCircleByInviteCode } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function JoinCirclePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const circle = getCircleByInviteCode(code);
  if (!circle) notFound();
  const account = await getDemoAccount();
  const alreadyJoined = account ? circle.members.some((member) => member.accountId === account.id) : false;
  const pot = circle.contribution * circle.members.length;

  return (
    <div className="join-page">
      <header className="onboarding-topbar"><Brand /><span>Invitation preview · No payment is taken here</span></header>
      <main className="join-layout">
        <section className="join-hero"><span className={`mode-badge ${circle.mode}`}>{circle.mode === "tracker" ? "Free tracker" : "Protected circle"}</span><p className="eyebrow">You are invited</p><h1>Join {circle.name}.</h1><p>Read the complete agreement before accepting. Everyone sees the same amount, rhythm, payout order, and protection level.</p><div className="join-metrics"><div><span>Your contribution</span><b>£{circle.contribution}</b><small>{circle.cadence}</small></div><div><span>Group pot</span><b>£{pot}</b><small>{circle.members.length} current members</small></div><div><span>Current round</span><b>{circle.currentRound}</b><small>of {circle.members.length}</small></div></div></section>
        <div className="join-content-grid">
          <section className="join-rules"><p className="eyebrow">Protection level</p><h2>{circle.mode === "tracker" ? "The Circle tracks; your group moves the money." : "Payments become verified after settlement."}</h2><p>{circle.mode === "tracker" ? "Cash, bank, and mobile-money payments remain outside The Circle. A reported or organizer-confirmed entry is not bank verification and does not guarantee payment." : "Members use supported payment routes. Security deposits and automated payout rules are simulated in this build; production requires regulated providers and audited infrastructure."}</p><dl><div><dt>Tradition</dt><dd>{circle.tradition}</dd></div><div><dt>Payment rhythm</dt><dd>{circle.cadence}</dd></div><div><dt>Organizer</dt><dd>{circle.members.find((member) => member.role === "organizer")?.name}</dd></div><div><dt>Invitation code</dt><dd>{circle.inviteCode}</dd></div></dl></section>
          <section className="join-order"><p className="eyebrow">Payout agreement</p><h2>Everyone’s turn is visible.</h2><ol>{[...circle.members].sort((left, right) => left.payoutPosition - right.payoutPosition).map((member) => <li key={member.id}><span>{member.payoutPosition}</span><div><b>{member.name}</b><small>{member.role === "organizer" ? "Organizer" : "Member"}</small></div><strong>£{pot}</strong></li>)}</ol></section>
        </div>
        {account ? <JoinCircleAction code={circle.inviteCode} circleId={circle.id} alreadyJoined={alreadyJoined} /> : <section className="join-action guest-join-action"><div><b>Create an account before accepting</b><p>Your invitation will be waiting after the four-step setup. Nothing is charged when you join.</p></div><div className="button-row"><Link className="button button-light" href={`/onboarding?next=${encodeURIComponent(`/join/${circle.inviteCode}`)}`}>Create account to join</Link><Link className="button button-secondary" href={`/sign-in?next=${encodeURIComponent(`/join/${circle.inviteCode}`)}`}>Sign in</Link></div></section>}
      </main>
    </div>
  );
}
