/** Canonical origin of the RepoHive control plane wrapped by this app. */
export const PLATFORM_ORIGIN = "https://platform.repohive.stashdev.com";
export const PLATFORM_HOST = "platform.repohive.stashdev.com";

/** Default page loaded on a plain launch. */
export const PLATFORM_HOME_URL = `${PLATFORM_ORIGIN}/`;

/** Custom URL scheme registered by the app (`repohive://...`). */
export const APP_SCHEME = "repohive";

/** Suffix appended to the platform WebView User-Agent. */
export const USER_AGENT_SUFFIX = "RepoHiveMobile/1.0";

/** Hosts that belong to the RepoHive web estate but are not the control plane. */
export const REPOHIVE_EXTERNAL_HOSTS = [
  "repohive.stashdev.com",
  "docs.repohive.stashdev.com",
] as const;
