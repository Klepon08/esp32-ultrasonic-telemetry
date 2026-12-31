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

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const { question, distanceCm, zone, historyCount } = body;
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
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        input: prompt,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      let detail = "";
      try {
        const errBody = await upstream.json();
        const msg = errBody?.error?.message;
        if (typeof msg === "string" && msg.trim()) {
          detail = `: ${msg.trim().slice(0, 160)}`;
        }
      } catch {
        // Ignore non-JSON upstream error body
      }
      console.error(`Upstream Gemini error (${upstream.status})${detail}`);
      res.status(upstream.status).json({ error: `Upstream Gemini error (${upstream.status})${detail}` });
      return;
    }

    const data = await upstream.json();
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    const reply = steps
      .filter((step) => step?.type === "model_output" && Array.isArray(step.content))
      .flatMap((step) => step.content)
      .filter((part) => part?.type === "text" && typeof part.text === "string")
      .map((part) => part.text.trim())
      .filter(Boolean)
      .join("\n\n");
    res.status(200).json({ reply: reply || "No text returned." });
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? "Gemini API request timed out." : "Failed to reach Gemini API.",
    });
  }
}
