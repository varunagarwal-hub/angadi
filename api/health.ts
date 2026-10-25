// Reports whether AI and the database are configured. Never exposes secrets.
import type { VercelRequest, VercelResponse } from "@vercel/node";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  const ai = !!(process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_2);
  res.status(200).json({ ok: true, ai, db: false });
}
