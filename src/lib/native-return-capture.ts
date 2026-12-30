// Evaluated synchronously at app start, before the sign-in client reads and
// clears the address. Records whether this page load is a provider handing a
// fresh sign-in back to the native-return bridge. The bridge forwards a
// session to the phone app only when this is true, so a session that already
// existed in a browser can never be pushed out through a crafted link.
export const NATIVE_RETURN_PATH = "/auth/native-return";

export function looksLikeAuthReturn(pathname: string, search: string, hash: string): boolean {
  if (pathname !== NATIVE_RETURN_PATH) return false;
  return /(^|[?&#])(access_token|refresh_token|code)=/.test(`${search}${hash}`);
}

export const arrivedWithAuth: boolean =
  typeof window !== "undefined" &&
  looksLikeAuthReturn(window.location.pathname, window.location.search, window.location.hash);
