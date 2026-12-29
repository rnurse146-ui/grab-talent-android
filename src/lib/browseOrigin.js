// Remembers the last page the visitor was browsing talent on, so a performer's
// profile can send them back there instead of to whatever screen they hopped
// through in between (a chat, for example).
const KEY = 'gt_browse_origin';
const BROWSE_PATHS = ['/Discover', '/MaybeList', '/TalentList'];

export function rememberBrowseOrigin(pathname) {
  if (BROWSE_PATHS.includes(pathname)) {
    sessionStorage.setItem(KEY, pathname);
  }
}

export function getBrowseOrigin() {
  return sessionStorage.getItem(KEY);
}