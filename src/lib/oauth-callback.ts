export type OAuthCallbackTokens = {
  access_token: string;
  refresh_token: string;
};

export function getOAuthCallbackTokens(href: string): OAuthCallbackTokens | null {
  const url = new URL(href);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  const accessToken = url.searchParams.get("access_token") ?? hashParams.get("access_token");
  const refreshToken = url.searchParams.get("refresh_token") ?? hashParams.get("refresh_token");

  if (!accessToken || !refreshToken) return null;

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
  };
}
