// Evaluated synchronously at app start, before the sign-in client reads and
// clears the address. Records whether this page load is a provider handing a
// fresh sign-in back to the native-return bridge. The bridge forwards a
// session to the phone app only when this is true, so a session that already
// existed in a browser can never be pushed out through a crafted link.
export const NATIVE_RETURN_PATH = "/auth/native-return";

/** The access token a provider return carries in the address, if any. */
export function arrivedAccessToken(pathname: string, hash: string): string | null {
  if (pathname !== NATIVE_RETURN_PATH) return null;
  const value = new URLSearchParams(hash.replace(/^#/, "")).get("access_token");
  return value && value.length > 0 ? value : null;
}

export const arrivedToken: string | null =
  typeof window !== "undefined"
    ? arrivedAccessToken(window.location.pathname, window.location.hash)
    : null;
