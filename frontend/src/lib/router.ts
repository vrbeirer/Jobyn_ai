export type Route = "landing" | "app";

export function getRoute(): Route {
  if (typeof window === "undefined") return "landing";
  const path = window.location.pathname.replace(/\/+$/, "");
  return path === "/app" ? "app" : "landing";
}

export function navigate(path: string, options: { replace?: boolean; keepScroll?: boolean } = {}) {
  if (options.replace) {
    window.history.replaceState(null, "", path);
  } else {
    window.history.pushState(null, "", path);
  }
  window.dispatchEvent(new PopStateEvent("popstate"));
  if (!options.keepScroll) {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }
}
