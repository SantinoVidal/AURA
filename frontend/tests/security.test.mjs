import test from "node:test";
import assert from "node:assert/strict";

import { handler as dataAnalysisHandler } from "../netlify/functions/data-analysis.mjs";
import { handler as translationHandler } from "../netlify/functions/translation.mjs";
import { handler as deleteAccountHandler } from "../netlify/functions/delete-account.mjs";
import { consumeIpRateLimit } from "../netlify/functions/security.mjs";

const originalEnv = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  IP_RATE_LIMIT_SECRET: process.env.IP_RATE_LIMIT_SECRET
};

function configureEnvironment() {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.IP_RATE_LIMIT_SECRET = "test-ip-rate-limit-secret-0123456789abcdef";
}

function restoreEnvironment() {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

function request(body, authorization = "Bearer test-user-token") {
  return {
    httpMethod: "POST",
    headers: authorization ? { authorization } : {},
    body: JSON.stringify(body)
  };
}

test("data analysis: if the rate limit is reached, Gemini is never called", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url) => {
    calls.push(String(url));

    if (String(url).endsWith("/auth/v1/user")) {
      return jsonResponse(200, { id: "user-test-id" });
    }

    if (String(url).endsWith("/rpc/consume_data_analysis_rate_limit")) {
      return jsonResponse(200, [{
        allowed: false,
        remaining: 0,
        reset_at: new Date(Date.now() + 600000).toISOString()
      }]);
    }

    throw new Error("Unexpected external request: " + url);
  };

  try {
    const response = await dataAnalysisHandler(
      request({ dataset: [{ value: 1 }] })
    );

    assert.equal(response.statusCode, 429);
    assert.equal(JSON.parse(response.body).remaining, 0);
    assert.equal(
      calls.some(url => url.includes("generativelanguage.googleapis.com")),
      false,
      "Gemini must not be called after a denied rate-limit result"
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

test("translation: if the rate limit is reached, Gemini is never called", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url) => {
    calls.push(String(url));

    if (String(url).endsWith("/auth/v1/user")) {
      return jsonResponse(200, { id: "user-test-id" });
    }

    if (String(url).endsWith("/rpc/consume_data_analysis_rate_limit")) {
      return jsonResponse(200, [{
        allowed: false,
        remaining: 0,
        reset_at: new Date(Date.now() + 600000).toISOString()
      }]);
    }

    throw new Error("Unexpected external request: " + url);
  };

  try {
    const response = await translationHandler(
      request({
        company_name: "Empresa de prueba",
        industry: "Comercio",
        challenge: "Las ventas han disminuido durante los últimos meses.",
        desired_outcome: "Comprender las causas y definir acciones."
      })
    );

    assert.equal(response.statusCode, 429);
    assert.equal(JSON.parse(response.body).remaining, 0);
    assert.equal(
      calls.some(url => url.includes("generativelanguage.googleapis.com")),
      false,
      "Gemini must not be called after a denied rate-limit result"
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

test("translation: una solicitud sin sesión se rechaza antes de llamar servicios externos", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error("No external call should be made");
  };

  try {
    const response = await translationHandler(
      request({
        company_name: "Empresa de prueba",
        industry: "Comercio",
        challenge: "Las ventas han disminuido durante los últimos meses.",
        desired_outcome: "Comprender las causas y definir acciones."
      }, "")
    );

    assert.equal(response.statusCode, 401);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

test("translation: rechaza tokens inválidos sin consumir límites ni llamar a Gemini", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return jsonResponse(401, {}); };
  try {
    const response = await translationHandler(request({
      company_name: "Empresa de prueba",
      industry: "Comercio",
      challenge: "Las ventas han disminuido durante los últimos meses.",
      desired_outcome: "Comprender las causas y definir acciones."
    }));
    assert.equal(response.statusCode, 401);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("data analysis: falla cerrado si Supabase Auth no está disponible", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("network down"); };
  try {
    const response = await dataAnalysisHandler(request({ dataset: [{ value: 1 }] }));
    assert.equal(response.statusCode, 503);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("translation: falla cerrado si el RPC de límite por usuario falla", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    return jsonResponse(500, {});
  };
  try {
    const response = await translationHandler(request({
      company_name: "Empresa de prueba",
      industry: "Comercio",
      challenge: "Las ventas han disminuido durante los últimos meses.",
      desired_outcome: "Comprender las causas y definir acciones."
    }));
    assert.equal(response.statusCode, 503);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("translation: el límite compartido por IP bloquea Gemini", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    if (String(url).endsWith("/rpc/consume_data_analysis_rate_limit")) {
      return jsonResponse(200, [{ allowed: true, remaining: 8, reset_at: new Date(Date.now()+600000).toISOString() }]);
    }
    if (String(url).endsWith("/rpc/consume_ip_rate_limit")) {
      return jsonResponse(200, [{ allowed: false, remaining: 0, reset_at: new Date(Date.now()+600000).toISOString() }]);
    }
    throw new Error("Gemini must not be called");
  };
  try {
    const req = request({
      company_name: "Empresa de prueba",
      industry: "Comercio",
      challenge: "Las ventas han disminuido durante los últimos meses.",
      desired_outcome: "Comprender las causas y definir acciones."
    });
    req.headers["x-nf-client-connection-ip"] = "203.0.113.10";
    const response = await translationHandler(req);
    assert.equal(response.statusCode, 429);
    assert.equal(calls.some(url => url.includes("generativelanguage.googleapis.com")), false);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("translation: falla cerrado si Netlify no entrega IP de origen", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    if (String(url).endsWith("/rpc/consume_data_analysis_rate_limit")) {
      return jsonResponse(200, [{ allowed: true, remaining: 8, reset_at: new Date(Date.now()+600000).toISOString() }]);
    }
    throw new Error("IP limiter must not be bypassed");
  };
  try {
    const response = await translationHandler(request({
      company_name: "Empresa de prueba",
      industry: "Comercio",
      challenge: "Las ventas han disminuido durante los últimos meses.",
      desired_outcome: "Comprender las causas y definir acciones."
    }));
    assert.equal(response.statusCode, 503);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("data analysis: rechaza métodos distintos de POST", async () => {
  configureEnvironment();
  const response = await dataAnalysisHandler({ httpMethod: "GET", headers: {}, body: "" });
  assert.equal(response.statusCode, 405);
  restoreEnvironment();
});

test("translation: aplica el límite de tamaño en bytes UTF-8", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => jsonResponse(200, { id: "user-test-id" });
  try {
    const body = JSON.stringify({
      company_name: "Empresa",
      industry: "Comercio",
      challenge: "á".repeat(7000),
      desired_outcome: "Comprender las causas y definir acciones."
    });
    const response = await translationHandler({
      httpMethod: "POST",
      headers: { authorization: "Bearer test-user-token" },
      body
    });
    assert.equal(response.statusCode, 413);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("translation: falla cerrado ante una respuesta malformada del límite por IP", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    if (String(url).endsWith("/rpc/consume_data_analysis_rate_limit")) {
      return jsonResponse(200, [{ allowed: true, remaining: 8, reset_at: new Date(Date.now()+600000).toISOString() }]);
    }
    if (String(url).endsWith("/rpc/consume_ip_rate_limit")) return jsonResponse(200, [{ allowed: "yes" }]);
    throw new Error("Gemini must not be called");
  };
  try {
    const req = request({
      company_name: "Empresa de prueba",
      industry: "Comercio",
      challenge: "Las ventas han disminuido durante los últimos meses.",
      desired_outcome: "Comprender las causas y definir acciones."
    });
    req.headers["x-nf-client-connection-ip"] = "203.0.113.11";
    const response = await translationHandler(req);
    assert.equal(response.statusCode, 503);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("account deletion: rejects methods other than POST", async () => {
  const response = await deleteAccountHandler({ httpMethod: "GET", headers: {}, body: "" });
  assert.equal(response.statusCode, 405);
});

test("account deletion: rejects a session that is not recently authenticated", async () => {
  const originalFetch = globalThis.fetch;
  process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
  process.env.VITE_SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  process.env.IP_RATE_LIMIT_SECRET = "test-ip-rate-limit-secret-0123456789abcdef";
  const payload = Buffer.from(JSON.stringify({ sub: "user-test-id", auth_time: Math.floor(Date.now() / 1000) - 3600 })).toString("base64url");
  const token = "e30." + payload + ".signature";
  globalThis.fetch = async () => jsonResponse(200, { id: "user-test-id" });
  try {
    const response = await deleteAccountHandler({
      httpMethod: "POST",
      headers: { origin: "https://aura-bi-consultant.netlify.app", authorization: "Bearer " + token },
      body: JSON.stringify({ confirmation: "ELIMINAR" })
    });
    assert.equal(response.statusCode, 403);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

test("account deletion: removes the authenticated user only after explicit confirmation and IP limit", async () => {
  const originalFetch = globalThis.fetch;
  process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
  process.env.VITE_SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  process.env.IP_RATE_LIMIT_SECRET = "test-ip-rate-limit-secret-0123456789abcdef";
  const payload = Buffer.from(JSON.stringify({ sub: "user-test-id", auth_time: Math.floor(Date.now() / 1000) })).toString("base64url");
  const token = "e30." + payload + ".signature";
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    if (String(url).endsWith("/rpc/consume_ip_rate_limit")) {
      return jsonResponse(200, [{ allowed: true, remaining: 4, reset_at: new Date(Date.now() + 3600000).toISOString() }]);
    }
    if (String(url).includes("/auth/v1/admin/users/user-test-id")) return jsonResponse(200, { id: "user-test-id" });
    throw new Error("Unexpected request: " + url);
  };
  try {
    const response = await deleteAccountHandler({
      httpMethod: "POST",
      headers: {
        origin: "https://aura-bi-consultant.netlify.app",
        authorization: "Bearer " + token,
        "x-nf-client-connection-ip": "203.0.113.20"
      },
      body: JSON.stringify({ confirmation: "ELIMINAR" })
    });
    assert.equal(response.statusCode, 200);
    assert.equal(calls.some(call => call.url.includes("/auth/v1/admin/users/user-test-id")), true);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});

async function deleteWithClaims(claims) {
  const originalFetch = globalThis.fetch;
  process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
  process.env.VITE_SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  process.env.IP_RATE_LIMIT_SECRET = "test-ip-rate-limit-secret-0123456789abcdef";
  const token = "e30." + Buffer.from(JSON.stringify({ sub: "user-test-id", ...claims })).toString("base64url") + ".signature";
  globalThis.fetch = async (url) => jsonResponse(200, String(url).endsWith("/auth/v1/user")
    ? { id: "user-test-id" } : [{ allowed: true, remaining: 4, reset_at: new Date(Date.now() + 3600000).toISOString() }]);
  try {
    return await deleteAccountHandler({
      httpMethod: "POST",
      headers: { origin: "https://aura-bi-consultant.netlify.app", authorization: "Bearer " + token, "x-nf-client-connection-ip": "203.0.113.20" },
      body: JSON.stringify({ confirmation: "ELIMINAR" })
    });
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
}

test("account deletion: accepts a recent interactive login reported in amr", async () => {
  const now = Math.floor(Date.now() / 1000);
  const response = await deleteWithClaims({ amr: [{ method: "oauth", timestamp: now - 60 }] });
  assert.equal(response.statusCode, 200);
});

test("account deletion: a token refresh does not count as a recent login", async () => {
  const now = Math.floor(Date.now() / 1000);
  const response = await deleteWithClaims({ amr: [{ method: "oauth", timestamp: now - 3600 }, { method: "token_refresh", timestamp: now }] });
  assert.equal(response.statusCode, 403);
});

test("account deletion: rejects a token without any login time", async () => {
  const response = await deleteWithClaims({});
  assert.equal(response.statusCode, 403);
});


test("IP rate limit: fails closed without a dedicated 32-byte secret", async () => {
  const previousSecret = process.env.IP_RATE_LIMIT_SECRET;
  const originalFetch = globalThis.fetch;
  let called = false;
  delete process.env.IP_RATE_LIMIT_SECRET;
  globalThis.fetch = async () => { called = true; return jsonResponse(200, {}); };
  try {
    const result = await consumeIpRateLimit({
      event: { headers: { "x-nf-client-connection-ip": "203.0.113.1" } },
      supabaseUrl: "https://example.supabase.co",
      serviceRoleKey: "test-service-role-key",
      apiKey: "public-anon-key"
    });
    assert.equal(result.ok, false);
    assert.equal(result.statusCode, 503);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousSecret === undefined) delete process.env.IP_RATE_LIMIT_SECRET;
    else process.env.IP_RATE_LIMIT_SECRET = previousSecret;
  }
});


test("data analysis: rejects samples above the 100-row consent limit before rate limiting or Gemini", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith("/auth/v1/user")) {
      return jsonResponse(200, { id: "user-test-id" });
    }
    throw new Error("No rate-limit or Gemini request should occur for an oversized sample");
  };
  try {
    const response = await dataAnalysisHandler(
      request({ dataset: Array.from({ length: 101 }, (_, index) => ({ row: index + 1 })) })
    );
    assert.equal(response.statusCode, 400);
    assert.match(JSON.parse(response.body).error, /100 filas/);
    assert.equal(calls.length, 1);
    assert.equal(calls.some(url => url.includes("generativelanguage.googleapis.com")), false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironment();
  }
});


test("data analysis: rejects unsupported HTTP methods before contacting dependencies", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("Unexpected network request"); };
  try {
    const response = await dataAnalysisHandler({ httpMethod: "GET", headers: {}, body: "" });
    assert.equal(response.statusCode, 405);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("data analysis: rejects malformed JSON after authentication without consuming rate limits", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    throw new Error("Malformed JSON must be rejected before rate limiting");
  };
  try {
    const response = await dataAnalysisHandler({
      httpMethod: "POST",
      headers: { authorization: "Bearer test-user-token" },
      body: "{invalid-json"
    });
    assert.equal(response.statusCode, 400);
    assert.equal(calls.length, 1);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});

test("data analysis: rejects oversized request bodies before parsing", async () => {
  configureEnvironment();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/auth/v1/user")) return jsonResponse(200, { id: "user-test-id" });
    throw new Error("Oversized body must be rejected before rate limiting");
  };
  try {
    const response = await dataAnalysisHandler({
      httpMethod: "POST",
      headers: { authorization: "Bearer test-user-token" },
      body: " ".repeat(100001)
    });
    assert.equal(response.statusCode, 413);
  } finally { globalThis.fetch = originalFetch; restoreEnvironment(); }
});
