import { useSyncExternalStore } from "react";

export default function useIsDesktop() {
  return useSyncExternalStore(
    (callback) => {
      const mediaQuery = window.matchMedia("(min-width: 768px)");
      mediaQuery.addEventListener("change", callback);

      return () => mediaQuery.removeEventListener("change", callback);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => false,
  );
}