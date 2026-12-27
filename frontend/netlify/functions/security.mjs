import { createHmac } from "node:crypto";

/**
 * Netlify supplies x-nf-client-connection-ip at the edge. Do not trust
 * arbitrary X-Forwarded-For values: clients can forge them.
 */
export async function consumeIpRateLimit({
  event, supabaseUrl, serviceRoleKey, apiKey,
  maxRequests = 60, windowSeconds = 600
}) {
  const headers = event?.headers || {};
  const ip = headers["x-nf-client-connection-ip"] ||
    headers["X-Nf-Client-Connection-Ip"];

  if (typeof ip !== "string" || !ip.trim()) {
    return { ok: false, statusCode: 503, error: "No se pudo identificar el origen de la solicitud." };
  }

  // The HMAC key must be a dedicated server-side secret, never the public anon key.
  const secret = process.env.IP_RATE_LIMIT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32 || !serviceRoleKey) {
    return { ok: false, statusCode: 503, error: "El control de abuso no está configurado." };
  }

  const ipHash = createHmac("sha256", secret).update(ip.trim()).digest("hex");

  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/rpc/consume_ip_rate_limit`,
      {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_ip_hash: ipHash,
          p_max_requests: maxRequests,
          p_window_seconds: windowSeconds
        }),
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {
      return { ok: false, statusCode: 503, error: "No se pudo verificar el límite por origen." };
    }

    const raw = await response.json();
    const result = Array.isArray(raw) ? raw[0] : raw;

    if (
      !result ||
      typeof result.allowed !== "boolean" ||
      typeof result.remaining !== "number" ||
      typeof result.reset_at !== "string" ||
      !Number.isFinite(Date.parse(result.reset_at))
    ) {
      return { ok: false, statusCode: 503, error: "La respuesta del control por origen no es válida." };
    }

    const retryAfter = Math.max(1, Math.ceil((Date.parse(result.reset_at) - Date.now()) / 1000));
    return {
      ok: true,
      allowed: result.allowed,
      remaining: result.remaining,
      resetAt: result.reset_at,
      retryAfter
    };
  } catch {
    return { ok: false, statusCode: 503, error: "El control por origen no está disponible." };
  }
}
