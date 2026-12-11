// Which link hosts are accepted for each platform's packages.
const HOSTS: Record<string, string[]> = {
  tiktok: ["tiktok.com"],
  instagram: ["instagram.com", "instagr.am"],
  facebook: ["facebook.com", "fb.com", "fb.watch"],
  youtube: ["youtube.com", "youtu.be"],
  telegram: ["t.me", "telegram.me"],
};

/** Returns a cleaned https URL if it belongs to the platform, otherwise null. */
export function cleanTarget(platform: string, input: string): string | null {
  const allowed = HOSTS[platform];
  if (!allowed) return null;
  let raw = (input || "").trim();
  if (!raw || raw.length > 500) return null;
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  const ok = allowed.some((h) => host === h || host.endsWith("." + h));
  if (!ok) return null;
  if (url.pathname === "/" || url.pathname === "") return null; // needs a profile/post path
  url.protocol = "https:";
  return url.toString();
}

/** Email, or a mobile number (PH 09xx / +639xx, or international). Returns cleaned value or null. */
export function cleanContact(input: string): string | null {
  const c = (input || "").trim();
  if (!c || c.length > 120) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) return c.toLowerCase();
  const digits = c.replace(/[\s\-()]/g, "");
  if (/^09\d{9}$/.test(digits)) return "+63" + digits.slice(1);
  if (/^\+?639\d{9}$/.test(digits)) return "+" + digits.replace(/^\+/, "");
  if (/^\+\d{10,15}$/.test(digits)) return digits;
  return null;
}

export const PLATFORM_HINT: Record<string, string> = {
  tiktok: "https://www.tiktok.com/@username",
  instagram: "https://www.instagram.com/username",
  facebook: "https://www.facebook.com/yourpage",
  youtube: "https://www.youtube.com/@channel",
  telegram: "https://t.me/yourchannel",
};
