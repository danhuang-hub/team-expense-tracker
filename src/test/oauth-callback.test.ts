import { describe, expect, it } from "vitest";

import { getOAuthCallbackTokens } from "@/lib/oauth-callback";

describe("OAuth callback token restoration", () => {
  it("reads both tokens returned in the query string", () => {
    expect(getOAuthCallbackTokens("https://example.com/auth/callback?access_token=access&refresh_token=refresh")).toEqual({
      access_token: "access",
      refresh_token: "refresh",
    });
  });

  it("reads both tokens returned in the URL fragment", () => {
    expect(getOAuthCallbackTokens("https://example.com/auth/callback#access_token=access&refresh_token=refresh")).toEqual({
      access_token: "access",
      refresh_token: "refresh",
    });
  });

  it("does not restore a session when either token is missing", () => {
    expect(getOAuthCallbackTokens("https://example.com/auth/callback?access_token=access")).toBeNull();
    expect(getOAuthCallbackTokens("https://example.com/auth/callback#refresh_token=refresh")).toBeNull();
  });
});
