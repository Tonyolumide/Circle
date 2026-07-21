import type { MemberStatus } from "@/lib/demo-data";

const labels: Record<MemberStatus, string> = {
  paid: "Paid",
  due: "Due now",
  scheduled: "Scheduled",
};

export function StatusPill({ status }: { status: MemberStatus }) {
  return <span className={`status-pill status-${status}`}>{labels[status]}</span>;
}
