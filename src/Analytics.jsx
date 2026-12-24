import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Check, X } from "lucide-react";

const measurementId = import.meta.env.VITE_GA_ID || "";
const consentKey = "climate-watch-analytics-consent";
const measurementIsValid = /^G-[A-Z0-9]+$/i.test(measurementId);
export const analyticsConfigured = measurementIsValid;

export function Analytics() {
  const location = useLocation();
  const [consent, setConsent] = useState(() => localStorage.getItem(consentKey));

  useEffect(() => {
    const syncConsent = () => setConsent(localStorage.getItem(consentKey));
    window.addEventListener("climate-watch:analytics-consent", syncConsent);
    return () => window.removeEventListener("climate-watch:analytics-consent", syncConsent);
  }, []);

  useEffect(() => {
    if (measurementIsValid) window[`ga-disable-${measurementId}`] = consent !== "accepted";
    if (!measurementIsValid || consent !== "accepted") return;
    if (!window.__climateWatchAnalyticsLoaded) {
      window.__climateWatchAnalyticsLoaded = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      document.head.appendChild(script);
      window.gtag("config", measurementId, { send_page_view: false });
    }
    window.gtag("event", "page_view", {
      page_path: `${location.pathname}${location.search}${location.hash}`,
      page_title: document.title,
      page_location: window.location.href
    });
  }, [consent, location.pathname, location.search, location.hash]);

  return null;
}

export function AnalyticsConsent() {
  const [choice, setChoice] = useState(() => localStorage.getItem(consentKey));
  useEffect(() => {
    const showPreferences = () => {
      localStorage.removeItem(consentKey);
      setChoice("");
      window.dispatchEvent(new Event("climate-watch:analytics-consent"));
    };
    window.addEventListener("climate-watch:analytics-preferences", showPreferences);
    return () => window.removeEventListener("climate-watch:analytics-preferences", showPreferences);
  }, []);
  if (!measurementIsValid || choice) return null;
  const save = (value) => {
    localStorage.setItem(consentKey, value);
    setChoice(value);
    window.dispatchEvent(new Event("climate-watch:analytics-consent"));
  };
  return (
    <aside className="analytics-consent" aria-label="Optional analytics preferences">
      <div><strong>Help us understand what is useful.</strong><p>Optional anonymous website analytics help improve Climate Watch. Analytics stay off unless you agree. <a href="/privacy">Privacy details</a></p></div>
      <div className="analytics-consent-actions">
        <button type="button" className="analytics-reject" onClick={() => save("rejected")}><X size={14} />No thanks</button>
        <button type="button" className="analytics-accept" onClick={() => save("accepted")}><Check size={14} />Allow analytics</button>
      </div>
    </aside>
  );
}
