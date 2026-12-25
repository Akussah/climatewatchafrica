import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, Heart, Leaf, Menu, X,
  Facebook, Instagram, Linkedin, Youtube, TreePine, Users, Megaphone, House,
  Lightbulb, Sprout, HandHeart, BookOpen, MapPin, FileText, Sparkles
} from "lucide-react";
import { dropdowns, navigation, SITE_NAME, SITE_TAGLINE } from "./data.js";
import { analyticsConfigured } from "./Analytics.jsx";

const socialItems = [
  ["facebook", Facebook, "Facebook"], ["x", () => <span className="x-social">𝕏</span>, "X"],
  ["youtube", Youtube, "YouTube"], ["linkedin", Linkedin, "LinkedIn"], ["instagram", Instagram, "Instagram"]
];
const iconMap = { leaf: Leaf, tree: TreePine, users: Users, megaphone: Megaphone, house: House, lightbulb: Lightbulb };
const aboutIcons = [Users, Sparkles, BookOpen, Heart, Sprout, HandHeart];
const projectIcons = [Sprout, FileText, MapPin, Sparkles, Users, BookOpen];
const involvedIcons = [Users, Heart, HandHeart, Megaphone, Heart, Lightbulb];
const platformUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

function Logo({ onNavigate }) {
  return (
    <Link className="brand-lockup" to="/" aria-label={`${SITE_NAME} home`} onClick={onNavigate}>
      <img className="brand-logo" src="/climatewatch-africa.jpg" alt="Climate Watch Africa logo" />
      <span className="brand-name">{SITE_NAME}<small>{SITE_TAGLINE}</small></span>
    </Link>
  );
}

function SocialLinks({ settings, compact = false }) {
  const socials = settings?.socials || {};
  return (
    <div className={`social-links${compact ? " social-links-compact" : ""}`} aria-label="Social media">
      {socialItems.map(([key, Icon, label]) => {
        const href = platformUrl(socials[key]);
        return href ? (
          <a href={href} key={key} aria-label={`Climate Watch on ${label}`} target="_blank" rel="noopener noreferrer">
            <Icon size={15} />
          </a>
        ) : (
          <span key={key} aria-label={`${label} profile not configured`} title={`${label} profile not configured`}>
            <Icon size={15} />
          </span>
        );
      })}
    </div>
  );
}

function MegaPanel({ name, close, panelRef }) {
  const menu = dropdowns[name];
  if (!menu) return null;
  const items = menu.items.map((item, index) => {
    const Icon = name === "programs" ? iconMap[item[3]] || BookOpen : name === "involved" ? involvedIcons[index] || BookOpen : name === "projects" ? projectIcons[index] || BookOpen : aboutIcons[index] || BookOpen;
    return (
      <Link className={name === "programs" ? "mega-program" : "mega-link"} key={item[2]} to={item[2]} onClick={close}>
        {name === "programs" && <span className="mega-icon"><Icon size={18} /></span>}
        {name !== "programs" && <Icon className="mega-link-icon" size={16} />}
        <span><strong>{item[0]}</strong><small>{item[1]}</small></span>
        <ArrowUpRight className="mega-arrow" size={14} />
      </Link>
    );
  });
  return (
    <div className={`mega-panel${menu.image || menu.feature ? " mega-panel-featured" : ""}`} ref={panelRef} role="region" aria-label={`${menu.title} menu`} onPointerEnter={() => {}}>
      <div className="mega-main">
        <div className="mega-heading">
          <span className="mega-eyebrow">Explore Climate Watch</span>
          <h2>{menu.title}</h2>
          <p>{menu.intro}</p>
        </div>
        <div className={`mega-items ${name === "programs" ? "mega-items-programs" : ""}`}>{items}</div>
      </div>
      {(menu.image || menu.feature) && (
        <Link className="mega-feature" to={menu.feature?.to || "/about#who-we-are"} onClick={close}>
          <img src={menu.feature?.image || menu.image} alt={menu.feature?.title || menu.imageAlt} />
          <span className="mega-feature-shade" />
          <span className="mega-feature-copy">
            <small>{menu.feature?.eyebrow || "Our story"}</small>
            <strong>{menu.feature?.title || "A movement with young people at its heart."}</strong>
            <span>{menu.feature?.text || "Get to know the people and purpose behind Climate Watch."} <ArrowRight size={14} /></span>
          </span>
        </Link>
      )}
    </div>
  );
}

function MobileDrawer({ settings, close, drawerRef }) {
  const [expanded, setExpanded] = useState("");
  return (
    <div className="mobile-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <nav className="mobile-drawer" id="mobile-navigation" ref={drawerRef} aria-label="Mobile navigation">
        <div className="drawer-heading">
          <Logo onNavigate={close} />
          <button type="button" className="drawer-close" onClick={close} aria-label="Close navigation"><X size={21} /></button>
        </div>
        <div className="drawer-links">
          {navigation.map((item) => {
            const menu = dropdowns[item.key];
            return menu ? (
              <div className="drawer-group" key={item.key}>
                <button className="drawer-accordion" type="button" aria-expanded={expanded === item.key} onClick={() => setExpanded(expanded === item.key ? "" : item.key)}>
                  {item.label}<ChevronDown size={16} className={expanded === item.key ? "rotate-chevron" : ""} />
                </button>
                {expanded === item.key && (
                  <div className="drawer-submenu">
                    {menu.items.map((link) => <Link key={link[2]} to={link[2]} onClick={close}>{link[0]}<ArrowUpRight size={13} /></Link>)}
                  </div>
                )}
              </div>
            ) : <Link className="drawer-link" key={item.key} to={item.to} onClick={close}>{item.label}</Link>;
          })}
        </div>
        <Link to="/donations" className="button button-lime drawer-donate" onClick={close}><Heart size={16} fill="currentColor" /> Donate</Link>
        <div className="drawer-bottom">
          <span>Follow the movement</span>
          <SocialLinks settings={settings} compact />
        </div>
      </nav>
    </div>
  );
}

export function Header({ settings }) {
  const [open, setOpen] = useState("");
  const [drawer, setDrawer] = useState(false);
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const closeTimer = useRef(null);
  const location = useLocation();

  const closeMenu = () => {
    setOpen("");
    window.clearTimeout(closeTimer.current);
  };
  const openMenu = (key) => {
    window.clearTimeout(closeTimer.current);
    setOpen(key);
  };
  const deferClose = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(closeMenu, 180);
  };
  const hoverMenu = (key) => {
    window.clearTimeout(closeTimer.current);
    if (open && open !== key) {
      closeTimer.current = window.setTimeout(() => setOpen(key), 140);
    } else {
      setOpen(key);
    }
  };

  useEffect(() => {
    setDrawer(false);
    closeMenu();
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!drawer) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") {
        setDrawer(false);
        window.setTimeout(() => menuButtonRef.current?.focus(), 0);
      }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(drawerRef.current.querySelectorAll("a[href], button:not([disabled]), input:not([disabled])"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.setTimeout(() => drawerRef.current?.querySelector(".drawer-close")?.focus(), 0);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [drawer]);

  useEffect(() => {
    const outside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) closeMenu();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const handleTriggerKey = (event, key) => {
    if (event.key === "Escape") closeMenu();
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openMenu(key);
      window.setTimeout(() => panelRef.current?.querySelector("a")?.focus(), 0);
    }
  };

  return (
    <>
      <div className="announcement">
        <div className="site-container announcement-inner">
          <span className="announcement-message"><Leaf size={15} fill="currentColor" /> Informing. Engaging. Inspiring Action.</span>
          <div className="announcement-right"><SocialLinks settings={settings} /><Link to="/get-involved" className="community-link">Join Our Community <ArrowUpRight size={13} /></Link></div>
        </div>
      </div>
      <header className="site-header" ref={rootRef}>
        <div className="site-container nav-row">
          <Logo />
          <nav className="desktop-nav" aria-label="Main navigation">
            <ul className="nav-list">
              {navigation.map((item) => {
                const hasMenu = Boolean(dropdowns[item.key]);
                return (
                  <li
                    className={`nav-item${hasMenu && open === item.key ? " nav-item-open" : ""}`}
                    key={item.key}
                    onPointerEnter={hasMenu ? () => hoverMenu(item.key) : deferClose}
                    onPointerLeave={hasMenu ? deferClose : undefined}
                  >
                    {hasMenu ? (
                      <>
                        <button
                          className="nav-trigger"
                          type="button"
                          aria-haspopup="true"
                          aria-expanded={open === item.key}
                          aria-controls={`mega-${item.key}`}
                          onClick={() => open === item.key ? closeMenu() : openMenu(item.key)}
                          onKeyDown={(event) => handleTriggerKey(event, item.key)}
                        >
                          {item.label}<ChevronDown size={13} className={open === item.key ? "rotate-chevron" : ""} />
                        </button>
                        {open === item.key && (
                          <div id={`mega-${item.key}`} className="mega-wrap" onPointerEnter={() => openMenu(item.key)} onPointerLeave={deferClose} onKeyDown={(event) => {
                            if (event.key === "Escape") {
                              closeMenu();
                              rootRef.current?.querySelector(`[aria-controls="mega-${item.key}"]`)?.focus();
                              return;
                            }
                            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                            const links = Array.from(event.currentTarget.querySelectorAll("a"));
                            const index = links.indexOf(document.activeElement);
                            const next = event.key === "ArrowDown" ? Math.min(index + 1, links.length - 1) : Math.max(index - 1, 0);
                            event.preventDefault();
                            links[next]?.focus();
                          }}>
                            <MegaPanel name={item.key} close={closeMenu} panelRef={panelRef} />
                          </div>
                        )}
                      </>
                    ) : (
                      <Link className={`nav-direct${location.pathname === item.to ? " nav-direct-active" : ""}`} to={item.to}>{item.label}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <Link to="/donations" className="button button-donate nav-donate"><Heart size={15} fill="currentColor" /> Donate</Link>
          <button ref={menuButtonRef} className="mobile-menu-button" type="button" onClick={() => setDrawer(true)} aria-label="Open navigation menu" aria-expanded={drawer} aria-controls="mobile-navigation"><Menu size={23} /></button>
        </div>
      </header>
      {drawer && <MobileDrawer settings={settings} drawerRef={drawerRef} close={() => { setDrawer(false); window.setTimeout(() => menuButtonRef.current?.focus(), 0); }} />}
    </>
  );
}

export function Footer({ settings }) {
  const contact = settings?.contact || {};
  return (
    <footer className="site-footer">
      <div className="footer-main site-container">
        <div className="footer-about">
          <Logo />
          <p>Climate Watch Africa is an African climate media and public-engagement organisation advancing climate awareness, environmental accountability and sustainable development.</p>
          <SocialLinks settings={settings} />
        </div>
        <div className="footer-column"><h3>Explore</h3><Link to="/about">About us</Link><Link to="/work">Our work</Link><Link to="/programs">Proposed programmes</Link><Link to="/research">Research &amp; policy</Link><Link to="/resources">Resources</Link></div>
        <div className="footer-column"><h3>Newsroom</h3><Link to="/news">Latest stories</Link><Link to="/news?type=press">Press releases</Link><Link to="/research#publications">Reports &amp; publications</Link><Link to="/events">Events &amp; dialogue</Link><Link to="/live">Watch live</Link></div>
        <div className="footer-column"><h3>Get involved</h3><Link to="/volunteer">Volunteer</Link><Link to="/partnerships">Partner with us</Link><Link to="/donations">Support our work</Link><Link to="/contact">Contact us</Link></div>
        <div className="footer-column footer-contact"><h3>Say hello</h3>
          {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : <span>We'd love to hear from you.</span>}
          {contact.phone && <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a>}
          {contact.location && <span>{contact.location}</span>}
          <Link className="footer-contact-link" to="/contact">Send us a message <ArrowRight size={13} /></Link>
          <NewsletterForm />
        </div>
      </div>
      <div className="footer-bottom">
        <div className="site-container footer-bottom-inner">
          <span>© {new Date().getFullYear()} Climate Watch Africa. Informing. Engaging. Inspiring Action.</span>
          <div><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms &amp; Conditions</Link>{analyticsConfigured && <button type="button" className="footer-preferences" onClick={() => window.dispatchEvent(new Event("climate-watch:analytics-preferences"))}>Cookie preferences</button>}<Link to="/admin">Admin</Link></div>
        </div>
      </div>
    </footer>
  );
}

export function NewsletterForm() {
  const [state, setState] = useState({ busy: false, message: "", error: false });
  const inputId = useId();
  const nameId = `${inputId}-name`;
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form).entries());
    setState({ busy: true, message: "", error: false });
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "newsletter", payload: fields })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Subscription could not be saved.");
      form.reset();
      setState({ busy: false, message: "Thanks — your request has been received.", error: false });
    } catch (error) {
      setState({ busy: false, message: error.message || "Please try again.", error: true });
    }
  }
  return (
    <form className="newsletter-form" onSubmit={submit}>
      <label htmlFor={nameId}>Name</label>
      <input id={nameId} name="name" type="text" placeholder="Your name" required maxLength={120} autoComplete="name" />
      <label htmlFor={inputId}>Email address</label>
      <div><input id={inputId} name="email" type="email" placeholder="Your email address" required maxLength={254} autoComplete="email" /><button type="submit" disabled={state.busy} aria-label="Subscribe to updates"><ArrowRight size={16} /></button></div>
      <label className="newsletter-consent"><input name="consent" type="checkbox" value="yes" required /> I agree to receive Climate Watch updates.</label>
      <p className="newsletter-disclosure">Your details are stored as a request. Automated email updates are not currently configured.</p>
      <p className="newsletter-preferences"><Link to="/privacy">Privacy notice</Link><Link to="/contact?subject=newsletter-unsubscribe">Withdraw consent</Link></p>
      {state.message && <span className={state.error ? "form-note form-note-error" : "form-note"} role="status">{state.message}</span>}
    </form>
  );
}

export function SiteLayout({ children, settings, settingsError }) {
  return (
    <div className="app-shell" id="top">
      <Header settings={settings} />
      {settingsError && <div className="site-notice" role="status">{settingsError}</div>}
      {children}
      <Footer settings={settings} />
      <a className="back-to-top" href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label="Back to top"><ArrowDown size={16} /></a>
    </div>
  );
}
