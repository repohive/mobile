import * as Linking from "expo-linking";
import { useEffect, useState } from "react";

import { PLATFORM_HOME_URL } from "./config";
import { resolveDeepLink } from "./linking";

/**
 * Resolves cold-start (initial URL) and warm-start (url events) deep links to
 * canonical control-plane URLs. Unrecognised links fall back to the home page.
 */
export function useDeepLinks(): { url: string | null } {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Linking.getInitialURL()
      .then((initial) => {
        if (cancelled) return;
        const resolved = initial ? resolveDeepLink(initial) : null;
        setUrl(resolved?.url ?? PLATFORM_HOME_URL);
      })
      .catch(() => {
        if (!cancelled) setUrl(PLATFORM_HOME_URL);
      });

    const subscription = Linking.addEventListener("url", ({ url: incoming }) => {
      const resolved = resolveDeepLink(incoming);
      if (resolved) setUrl(resolved.url);
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  return { url };
}
