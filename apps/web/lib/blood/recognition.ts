// Recognition is thanks only (ADR 0013): four badges by self-reported count and a thank-you card.
// The card holds only a first name, a count and a date.
export const BADGE_AT = { first: 1, three: 3, five: 5, ten: 10 } as const;
export type BadgeId = keyof typeof BADGE_AT;
export type Badge = { id: BadgeId; at: number };

const BADGES: Badge[] = (Object.entries(BADGE_AT) as [BadgeId, number][]).map(([id, at]) => ({ id, at }));

export const badgesFor = (donationCount: number): Badge[] => BADGES.filter((b) => donationCount >= b.at);

export type CertificateModel = { firstName: string | null; count: number; latestDate: string | null };

export const firstNameOf = (name: string | null | undefined): string | null => name?.trim().split(/\s+/)[0] || null;

export const certificateModel = (firstName: string | null, count: number, latestDate: string | null): CertificateModel => ({
  firstName,
  count,
  latestDate,
});

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type CertificateText = { title: string; name: string | null; body: string; latest: string | null; footer: string };

// Plain SVG text only: no scripts and no external references, so it renders offline as an image.
export function certificateSvg(c: CertificateText): string {
  const line = (y: number, size: number, weight: number, text: string, fill = "#172b40") =>
    `<text x="400" y="${y}" text-anchor="middle" font-family="system-ui, 'Noto Sans Malayalam', 'Noto Sans Devanagari', sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(text)}</text>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">` +
    `<rect width="800" height="560" fill="#ffffff"/><rect x="20" y="20" width="760" height="520" rx="24" fill="none" stroke="#b3261e" stroke-width="4"/>` +
    `<path d="M400 70c-22 30-40 52-40 76a40 40 0 0 0 80 0c0-24-18-46-40-76z" fill="#b3261e"/>` +
    line(250, 48, 700, c.title) +
    (c.name ? line(320, 36, 600, c.name) : "") +
    line(380, 28, 500, c.body) +
    (c.latest ? line(430, 24, 400, c.latest, "#51606f") : "") +
    line(500, 22, 600, c.footer, "#b3261e") +
    `</svg>`
  );
}

// Draws the SVG on a canvas and returns a PNG. Browser only; nothing is fetched.
export function svgToPng(svg: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 1120;
      canvas.getContext("2d")?.drawImage(img, 0, 0, 1600, 1120);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("svg"));
    };
    img.src = url;
  });
}
