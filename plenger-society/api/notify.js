// Vercel Serverless Function: kirim push notification OneSignal otomatis
// Simpan ONESIGNAL_REST_API_KEY di Vercel -> Settings -> Environment Variables
// (JANGAN taruh REST API Key di config.js atau kode frontend!)

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const appId = process.env.ONESIGNAL_APP_ID || "65a6792a-b337-4da4-9003-99139eff31ec";
  const restApiKey = process.env.ONESIGNAL_REST_API_KEY;

  if (!restApiKey) {
    return res.status(500).json({
      error: "ONESIGNAL_REST_API_KEY belum diatur di Environment Variables Vercel."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const title = String(body.title || "Plenger Society").slice(0, 120);
    const message = String(body.message || "Ada pembaruan baru di Plenger Society.").slice(0, 240);
    const url = typeof body.url === "string" && body.url.startsWith("https://")
      ? body.url
      : undefined;

    const payload = {
      app_id: appId,
      target_channel: "push",
      included_segments: ["Total Subscriptions"],
      headings: { id: title, en: title },
      contents: { id: message, en: message }
    };
    if (url) payload.url = url;

    // Mendukung key format baru (os_v2_app_...) maupun legacy REST API key
    const authHeader = restApiKey.startsWith("os_v2_")
      ? `Key ${restApiKey}`
      : `Basic ${restApiKey}`;

    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        Authorization: authHeader
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({ error: data.errors || data });
    }

    return res.status(200).json({ ok: true, id: data.id || null, recipients: data.recipients || 0 });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal error" });
  }
}
