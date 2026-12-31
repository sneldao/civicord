// WorkOS AuthKit OAuth flow for the Civicord steward sign-in, hand-rolled for
// the advanced-mode Pages worker (no framework SDK exists for this stack).
// Endpoint shapes verified against the environment's own OIDC discovery
// document at /user_management/<clientId>/.well-known/openid-configuration.
//
// Required worker environment variables:
//   WORKOS_CLIENT_ID        — public AuthKit client id
//   WORKOS_API_KEY          — server secret, never exposed to the browser
//   WORKOS_COOKIE_PASSWORD  — server secret sealing the session cookie

const AUTHORIZE_URL = "https://api.workos.com/user_management/authorize";
const AUTHENTICATE_URL = "https://api.workos.com/user_management/authenticate";
const SESSION_COOKIE = "civicord_session";
const STATE_COOKIE = "civicord_oauth_state";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const STATE_MAX_AGE = 60 * 10; // 10 minutes
const ACCESS_TOKEN_REFRESH_LEEWAY_S = 60;

function base64urlEncode(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64urlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sealingKey(secret) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function seal(value, secret) {
  const key = await sealingKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext));
  const packed = new Uint8Array(iv.length + ciphertext.length);
  packed.set(iv, 0);
  packed.set(ciphertext, iv.length);
  return base64urlEncode(packed);
}

async function unseal(token, secret) {
  try {
    const key = await sealingKey(secret);
    const packed = base64urlDecode(token);
    const iv = packed.slice(0, 12);
    const ciphertext = packed.slice(12);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    return null;
  }
}

function parseCookies(request) {
  const header = request.headers.get("cookie") || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

function serializeCookie(name, value, { maxAge, secure, path = "/" }) {
  const parts = [`${name}=${value}`, `Path=${path}`, "HttpOnly", "SameSite=Lax", `Max-Age=${maxAge}`];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function clearCookie(name, secure) {
  return serializeCookie(name, "", { maxAge: 0, secure });
}

function isHttps(request) {
  return new URL(request.url).protocol === "https:";
}

function randomToken() {
  return base64urlEncode(crypto.getRandomValues(new Uint8Array(24)));
}

function decodeJwtExp(token) {
  try {
    const payload = token.split(".")[1];
    const decoded = JSON.parse(new TextDecoder().decode(base64urlDecode(payload)));
    return typeof decoded.exp === "number" ? decoded.exp : 0;
  } catch {
    return 0;
  }
}

async function workosAuthenticate(env, body) {
  const res = await fetch(AUTHENTICATE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: env.WORKOS_CLIENT_ID,
      client_secret: env.WORKOS_API_KEY,
      ...body,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.message || data?.error || `workos authenticate failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

function sessionPayload(authResult) {
  const user = authResult.user || {};
  return {
    rt: authResult.refresh_token,
    at: authResult.access_token,
    exp: decodeJwtExp(authResult.access_token),
    user: {
      id: user.id || null,
      email: user.email || null,
      name: [user.first_name, user.last_name].filter(Boolean).join(" ") || null,
    },
  };
}

function jsonResponse(data, status, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}

function missingConfig(env) {
  return !env.WORKOS_CLIENT_ID || !env.WORKOS_API_KEY || !env.WORKOS_COOKIE_PASSWORD;
}

// GET /api/auth/login?return=/watch — start the hosted AuthKit flow.
export async function handleAuthLogin(request, env, url) {
  if (missingConfig(env)) return jsonResponse({ error: "auth is not configured on this deployment" }, 503);
  const secure = isHttps(request);
  const state = randomToken();
  const returnTo = url.searchParams.get("return") || "/watch";
  const safeReturn = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/watch";
  const callback = `${url.origin}/api/auth/callback`;
  const authorize = new URL(AUTHORIZE_URL);
  authorize.searchParams.set("client_id", env.WORKOS_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", callback);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("state", state);
  // Without this hint the authorize endpoint errors with
  // invalid-connection-selector instead of showing the hosted AuthKit UI.
  authorize.searchParams.set("provider", "authkit");
  const stateValue = base64urlEncode(new TextEncoder().encode(JSON.stringify({ state, returnTo: safeReturn })));
  return new Response(null, {
    status: 302,
    headers: {
      location: authorize.toString(),
      "set-cookie": serializeCookie(STATE_COOKIE, stateValue, { maxAge: STATE_MAX_AGE, secure }),
      "cache-control": "no-store",
    },
  });
}

// GET /api/auth/callback?code=...&state=... — exchange, seal session, return to app.
export async function handleAuthCallback(request, env, url) {
  if (missingConfig(env)) return jsonResponse({ error: "auth is not configured on this deployment" }, 503);
  const secure = isHttps(request);
  const cookies = parseCookies(request);
  const stateRaw = cookies[STATE_COOKIE];
  let stateCookie = null;
  try {
    stateCookie = JSON.parse(new TextDecoder().decode(base64urlDecode(stateRaw || "")));
  } catch {
    stateCookie = null;
  }
  const clearState = clearCookie(STATE_COOKIE, secure);
  const fail = (message, status = 400) =>
    jsonResponse({ error: message }, status, { "set-cookie": clearState });
  if (!stateCookie || !url.searchParams.get("state") || url.searchParams.get("state") !== stateCookie.state) {
    return fail("oauth state mismatch — start sign-in again");
  }
  if (url.searchParams.get("error")) {
    return fail(`identity provider returned an error: ${url.searchParams.get("error")}`);
  }
  const code = url.searchParams.get("code");
  if (!code) return fail("missing authorization code");
  let authResult;
  try {
    authResult = await workosAuthenticate(env, {
      grant_type: "authorization_code",
      code,
      ip_address: request.headers.get("cf-connecting-ip") || undefined,
      user_agent: request.headers.get("user-agent") || undefined,
    });
  } catch (err) {
    return fail(`code exchange failed: ${err.message}`, 502);
  }
  const sealed = await seal(sessionPayload(authResult), env.WORKOS_COOKIE_PASSWORD);
  const returnTo = stateCookie.returnTo || "/watch";
  const headers = new Headers();
  headers.set("location", returnTo);
  headers.set("cache-control", "no-store");
  // Headers.append is required here: an object/array value can collapse two
  // Set-Cookie fields into one comma-joined header, which browsers do not
  // reliably parse as separate cookies.
  headers.append("set-cookie", clearState);
  headers.append("set-cookie", serializeCookie(SESSION_COOKIE, sealed, { maxAge: SESSION_MAX_AGE, secure }));
  return new Response(null, { status: 302, headers });
}

async function loadSession(request, env) {
  const cookies = parseCookies(request);
  const sealed = cookies[SESSION_COOKIE];
  if (!sealed) return null;
  return unseal(sealed, env.WORKOS_COOKIE_PASSWORD);
}

// GET /api/auth/token — short-lived WorkOS access token for the Convex client.
// Refreshes (and rotates the sealed cookie) only when the cached token is
// near expiry, so concurrent tabs rarely race the refresh-token rotation.
export async function handleAuthToken(request, env) {
  if (missingConfig(env)) return jsonResponse({ error: "auth is not configured on this deployment" }, 503);
  const secure = isHttps(request);
  const session = await loadSession(request, env);
  if (!session || !session.rt) {
    return jsonResponse({ error: "not authenticated" }, 401);
  }
  const nowS = Math.floor(Date.now() / 1000);
  if (session.at && session.exp && session.exp - ACCESS_TOKEN_REFRESH_LEEWAY_S > nowS) {
    return jsonResponse({ accessToken: session.at, expiresAt: session.exp });
  }
  let authResult;
  try {
    authResult = await workosAuthenticate(env, {
      grant_type: "refresh_token",
      refresh_token: session.rt,
      ip_address: request.headers.get("cf-connecting-ip") || undefined,
      user_agent: request.headers.get("user-agent") || undefined,
    });
  } catch (err) {
    return jsonResponse(
      { error: `session refresh failed: ${err.message}` },
      401,
      { "set-cookie": clearCookie(SESSION_COOKIE, secure) },
    );
  }
  const next = sessionPayload(authResult);
  if (!next.rt) next.rt = session.rt;
  const sealed = await seal(next, env.WORKOS_COOKIE_PASSWORD);
  return jsonResponse(
    { accessToken: next.at, expiresAt: next.exp },
    200,
    { "set-cookie": serializeCookie(SESSION_COOKIE, sealed, { maxAge: SESSION_MAX_AGE, secure }) },
  );
}

// GET /api/auth/session — non-secret session details for rendering the UI.
export async function handleAuthSession(request, env) {
  if (missingConfig(env)) return jsonResponse({ error: "auth is not configured on this deployment" }, 503);
  const session = await loadSession(request, env);
  if (!session || !session.user) {
    return jsonResponse({ authenticated: false }, 401);
  }
  return jsonResponse({ authenticated: true, user: session.user });
}

// /api/auth/logout — clear the session cookie.
export async function handleAuthLogout(request, env) {
  const secure = isHttps(request);
  const wantsJson = new URL(request.url).searchParams.get("json") === "1" || request.method === "POST";
  const headers = { "set-cookie": clearCookie(SESSION_COOKIE, secure), "cache-control": "no-store" };
  if (wantsJson) {
    return jsonResponse({ ok: true }, 200, headers);
  }
  return new Response(null, { status: 302, headers: { ...headers, location: "/watch" } });
}
