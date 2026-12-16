import type { AuthConfig } from "convex/server";

// WorkOS AuthKit JWT validation, per the Convex AuthKit integration docs.
// WORKOS_CLIENT_ID is a Convex deployment environment variable, provisioned
// automatically by the authKit section of convex.json (Convex-managed WorkOS
// team) or set manually with `npx convex env set`. Until it exists in the
// deployment, the provider list is empty and all auth tokens are rejected —
// public unauthenticated reads are unaffected either way.
const clientId = process.env.WORKOS_CLIENT_ID;

export default {
  providers: clientId
    ? [
        {
          type: "customJwt",
          issuer: "https://api.workos.com/",
          algorithm: "RS256",
          jwks: `https://api.workos.com/sso/jwks/${clientId}`,
          applicationID: clientId,
        },
        {
          type: "customJwt",
          issuer: `https://api.workos.com/user_management/${clientId}`,
          algorithm: "RS256",
          jwks: `https://api.workos.com/sso/jwks/${clientId}`,
        },
      ]
    : [],
} satisfies AuthConfig;
