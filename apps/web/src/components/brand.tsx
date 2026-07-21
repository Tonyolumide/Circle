import Link from "next/link";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="The Circle home">
      <span className="brand-mark" aria-hidden="true">
        <span />
      </span>
      <span>The Circle</span>
    </Link>
  );
}
