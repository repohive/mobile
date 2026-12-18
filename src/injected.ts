import { USER_AGENT_SUFFIX } from "./config";

/**
 * JavaScript injected before the page content loads. Marks the document as
 * running inside the RepoHive mobile shell, enforces a mobile viewport, and
 * prevents horizontal overflow. Also posts READY after the first paint so the
 * native loading overlay can dismiss early.
 */
export const INJECTED_JAVASCRIPT_BEFORE_CONTENT = `(function () {
  try {
    var root = document.documentElement;
    root.dataset.repohiveMobile = "1";
    root.setAttribute("data-repohive-mobile-version", "${USER_AGENT_SUFFIX}");

    var viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) {
      viewport = document.createElement("meta");
      viewport.setAttribute("name", "viewport");
      (document.head || root).appendChild(viewport);
    }
    viewport.setAttribute(
      "content",
      "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
    );

    var style = document.createElement("style");
    style.setAttribute("data-repohive-mobile", "1");
    style.appendChild(
      document.createTextNode(
        "html,body{max-width:100%;overflow-x:hidden;-webkit-tap-highlight-color:transparent;}" +
          "html[data-repohive-mobile='1']{background-color:#F7F5F0;}"
      )
    );
    (document.head || root).appendChild(style);

    var postReady = function () {
      try {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: "READY" }));
        }
      } catch (e) {}
    };
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(postReady);
      });
    } else {
      setTimeout(postReady, 50);
    }
  } catch (e) {}
  true;
})();
true;`;

/** Re-applied after load in case the page replaced <head> during hydration. */
export const INJECTED_JAVASCRIPT_AFTER_LOAD = `(function () {
  try {
    document.documentElement.dataset.repohiveMobile = "1";
  } catch (e) {}
  true;
})();
true;`;
