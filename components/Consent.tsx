"use client";
import { useEffect } from "react";
import * as CookieConsent from "vanilla-cookieconsent";
import "vanilla-cookieconsent/dist/cookieconsent.css";

type Tracked = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean | undefined>;

/** Google Analytics is only downloaded once the visitor has said yes. */
function analytics(id: string) {
  const w = window as unknown as Tracked;
  const allowed = CookieConsent.acceptedCategory("analytics");
  w[`ga-disable-${id}`] = !allowed;
  if (!allowed || document.getElementById("ga")) return;
  const layer = (w.dataLayer ??= []);
  // Google's script only understands real `arguments` objects, not arrays
  const gtag: (...args: unknown[]) => void = function () {
    layer.push(arguments);
  };
  gtag("js", new Date());
  gtag("config", id);
  const script = document.createElement("script");
  script.id = "ga";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.append(script);
}

export default function Consent({ id }: { id: string }) {
  useEffect(() => {
    CookieConsent.run({
      guiOptions: {
        consentModal: { layout: "box", position: "bottom right", equalWeightButtons: true },
        preferencesModal: { layout: "box", equalWeightButtons: true },
      },
      categories: {
        necessary: { enabled: true, readOnly: true },
        analytics: {
          enabled: false,
          // the reload also gets rid of the script that is already running
          autoClear: { cookies: [{ name: /^_ga/ }, { name: "_gid" }], reloadPage: true },
        },
      },
      onConsent: () => analytics(id),
      onChange: () => analytics(id),
      // Lenis would otherwise scroll the page behind the window
      onModalReady: ({ modal }) => modal.setAttribute("data-lenis-prevent", ""),
      language: {
        default: "en",
        translations: {
          en: {
            consentModal: {
              title: "Can I count you?",
              description: "I'd like to use Google Analytics cookies to see how people use this site. They stay off unless you accept.",
              acceptAllBtn: "Accept",
              acceptNecessaryBtn: "Reject",
              showPreferencesBtn: "Customize",
            },
            preferencesModal: {
              title: "Cookie settings",
              acceptAllBtn: "Accept all",
              acceptNecessaryBtn: "Reject all",
              savePreferencesBtn: "Save my choice",
              closeIconLabel: "Close",
              sections: [
                {
                  title: "Strictly necessary",
                  description: "One cookie that remembers what you choose here. It can't be switched off.",
                  linkedCategory: "necessary",
                },
                {
                  title: "Analytics",
                  description: "Google Analytics cookies that show which parts of the site people visit and for how long.",
                  linkedCategory: "analytics",
                },
              ],
            },
          },
        },
      },
    }).catch(console.error);
  }, [id]);

  return null;
}
