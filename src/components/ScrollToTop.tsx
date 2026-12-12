import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * On a new navigation, start at the top, or at the `#section` named in the URL
 * (e.g. "/#programs" when the registration form sends the visitor back to the program list).
 * Back/forward (POP) keeps the browser's own scroll restoration.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const firstLoad = useRef(true);

  useEffect(() => {
    const initial = firstLoad.current;
    firstLoad.current = false;
    // The first page load counts as POP too; still honour a #section in the address there.
    if (navigationType === "POP" && !(initial && hash)) return;
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    // Lazy pages render after navigation, so wait (briefly) for the target section to exist.
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    let timer = 0;
    const find = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "instant", block: "start" });
        return;
      }
      if (++tries < 40) timer = window.setTimeout(find, 50);
      else window.scrollTo({ top: 0, behavior: "instant" });
    };
    find();
    return () => window.clearTimeout(timer);
  }, [pathname, hash, navigationType]);

  return null;
}
