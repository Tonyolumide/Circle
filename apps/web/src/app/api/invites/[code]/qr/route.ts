import QRCode from "qrcode";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const inviteUrl = new URL(`/join/${encodeURIComponent(code)}`, request.url).toString();
  const svg = await QRCode.toString(inviteUrl, { type: "svg", margin: 1, width: 220, color: { dark: "#073f39", light: "#ffffff" } });
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
