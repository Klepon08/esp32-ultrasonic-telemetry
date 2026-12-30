/**
 * Vercel Serverless Proxy for Gemini API
 * Keeps GEMINI_API_KEY on the server via environment variables.
 */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "Missing GEMINI_API_KEY environment variable on server." });
    return;
  }

  const { question, distanceCm, zone, historyCount } = req.body || {};
  if (typeof question !== "string" || !question.trim() || question.length > 400) {
    res.status(400).json({ error: "Invalid question payload." });
    return;
  }

  const hasNumericDistance = distanceCm !== null && distanceCm !== undefined && distanceCm !== "";
  const safeDistance = hasNumericDistance && Number.isFinite(Number(distanceCm))
    ? Math.max(0, Math.min(400, Number(distanceCm))).toFixed(1)
    : "0.0";
  const safeZone = typeof zone === "string" ? zone.slice(0, 40) : "Unknown";
  const safeSamples = Number.isInteger(historyCount) && historyCount >= 0 ? historyCount : 0;

  const prompt = [
    `Telemetry context: HC-SR04 ultrasonic sensor on ESP32 (Trig GPIO 5, Echo GPIO 18).`,
    `Current distance: ${safeDistance} cm (${safeZone}), samples buffered: ${safeSamples}.`,
    `Answer in concise, natural Indonesian (2-3 sentences) with accurate electronics context.`,
    `User question: ${question.trim()}`,
  ].join("\n");

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    if (!upstream.ok) {
      res.status(upstream.status).json({ error: `Upstream Gemini error (${upstream.status})` });
      return;
    }

    const data = await upstream.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No text returned.";
    res.status(200).json({ reply });
  } catch (err) {
    res.status(502).json({ error: "Failed to reach Gemini API." });
  }
}
