import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, Clock3, Heart,
  Leaf, MapPin, Megaphone, MoveUpRight, Sprout, TreePine, Users, HandHeart,
  BookOpen, Lightbulb, ShieldCheck, Globe2, MessageCircle, Target, Recycle, Youtube
} from "lucide-react";
import { NewsletterForm, SiteLayout } from "./SiteChrome.jsx";
import { pageContent, SITE_NAME, YOUTUBE_CHANNEL_URL, YOUTUBE_LIVE_EMBED_URL } from "./data.js";
import { Analytics, AnalyticsConsent } from "./Analytics.jsx";

const AdminApp = lazy(() => import("./Admin.jsx"));

const image = {
  hands: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=1400&q=85",
  youth: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1400&q=85",
  learning: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=82",
  advocacy: "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=82",
  restoration: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=82",
  community: "https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=900&q=82",
  landscape: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1400&q=85"
};
const workAreas = [
  {
    id: "journalism",
    icon: BookOpen,
    image: "/cwa-media/IMG_0360.jpg",
    title: "Climate Journalism and Media Development",
    summary: "Credible reporting that makes climate issues accessible, investigates environmental challenges and highlights solutions.",
    details: ["Climate and environmental reporting", "Investigations, features and explainers", "Multimedia storytelling and media collaboration"]
  },
  {
    id: "capacity",
    icon: Users,
    image: "/cwa-media/IMG_0361.jpg",
    title: "Education, Training and Capacity Development",
    summary: "Knowledge and communication skills for journalists, young people and other climate stakeholders.",
    details: ["Climate reporting workshops", "Mentorship and professional development", "Training resources and learning opportunities"]
  },
  {
    id: "dialogue",
    icon: MessageCircle,
    image: "/cwa-media/IMG_0383.jpg",
    title: "Climate Dialogue and Policy Engagement",
    summary: "Constructive conversations that connect communities, policymakers, researchers and civil society.",
    details: ["Policy dialogues and roundtables", "Public forums and community consultations", "Youth engagement and policy communication"]
  },
  {
    id: "research",
    icon: ShieldCheck,
    image: "/cwa-media/IMG_0395.jpg",
    title: "Research, Knowledge and Accountability",
    summary: "Evidence-based analysis and public-interest reporting on climate and environmental governance.",
    details: ["Research and analysis", "Climate finance and accountability", "Knowledge products for informed decisions"]
  },
  {
    id: "inclusion",
    icon: Globe2,
    image: "/cwa-media/IMG_0423.jpg",
    title: "Youth, Community and Inclusive Climate Action",
    summary: "African perspectives and the experiences of communities, young people and underrepresented groups.",
    details: ["Community storytelling and local knowledge", "Youth and gender inclusion", "Public participation in climate conversations"]
  },
  {
    id: "partnerships",
    icon: HandHeart,
    image: "/cwa-media/IMG_0424.jpg",
    title: "Institutional Development and Partnerships",
    summary: "Strategic relationships and sustainable ways to strengthen climate communication and action.",
    details: ["Media and research partnerships", "Organisational development", "Collaboration with communities and institutions"]
  }
];
const proposedProgrammes = [
  ["climate-accountability-watch", "Climate Accountability Watch", Megaphone, "Investigative and accountability journalism on climate governance, environmental protection, climate finance, pollution and the energy transition.", "/cwa-media/IMG_0362.jpg"],
  ["african-climate-stories", "African Climate Stories", BookOpen, "Community-centred storytelling that foregrounds local knowledge, adaptation and African climate solutions.", "/cwa-media/IMG_0363.jpg"],
  ["climate-media-academy", "Climate Media Academy", Users, "A proposed training and mentoring initiative for journalists and media professionals.", "/cwa-media/IMG_0364.jpg"],
  ["climate-watch-dialogue", "Climate Watch Dialogue", MessageCircle, "A proposed platform for conversations and knowledge exchange on climate priorities.", "/cwa-media/IMG_0365.jpg"],
  ["research-and-policy", "Climate Watch Research and Policy", ShieldCheck, "A proposed research and policy initiative for evidence-informed decisions and accountability.", "/cwa-media/IMG_0395.jpg"],
  ["community-voices", "Climate Watch Community Voices", Globe2, "A proposed initiative to include community members, women and young people in climate conversations.", "/cwa-media/IMG_0423.jpg"],
  ["green-futures-africa", "Green Futures Africa", Sprout, "A proposed initiative. Its scope, activities and implementation status require confirmation.", "/cwa-media/IMG_0424.jpg"],
  ["climate-stories-to-policy", "Climate Stories to Policy", Lightbulb, "A proposed initiative connecting climate storytelling with policy engagement; activities are to be confirmed.", "/cwa-media/IMG_0425.jpg"]
];

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

function useCollection(type, category = "") {
  const [state, setState] = useState({ items: [], loading: true, error: "" });
  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, loading: true, error: "" }));
    requestJson(`/api/content?type=${encodeURIComponent(type)}${category ? `&category=${encodeURIComponent(category)}` : ""}`)
      .then((items) => { if (active) setState({ items, loading: false, error: "" }); })
      .catch((error) => { if (active) setState({ items: [], loading: false, error: error.message }); });
    return () => { active = false; };
  }, [type, category]);
  return state;
}

function Meta({ title, description }) {
  const location = useLocation();
  useEffect(() => {
    document.title = `${title} | ${SITE_NAME}`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", description);
    const setProperty = (property, value) => {
      let tag = document.querySelector(`meta[property="${property}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute("property", property);
        document.head.appendChild(tag);
      }
      tag.setAttribute("content", value);
    };
    setProperty("og:title", `${title} | ${SITE_NAME}`);
    setProperty("og:description", description);

    let canonical;
    try {
      const configuredUrl = new URL(import.meta.env.VITE_SITE_URL || "");
      if (configuredUrl.protocol === "https:" && !configuredUrl.username && !configuredUrl.password && configuredUrl.pathname === "/" && !configuredUrl.search && !configuredUrl.hash) {
        canonical = `${configuredUrl.origin}${location.pathname}`;
      }
    } catch {
      canonical = "";
    }

    let canonicalTag = document.querySelector('link[rel="canonical"]');
    let openGraphUrl = document.querySelector('meta[property="og:url"]');
    if (canonical) {
      if (!canonicalTag) {
        canonicalTag = document.createElement("link");
        canonicalTag.setAttribute("rel", "canonical");
        document.head.appendChild(canonicalTag);
      }
      canonicalTag.setAttribute("href", canonical);
      setProperty("og:url", canonical);
    } else {
      canonicalTag?.remove();
      openGraphUrl?.remove();
    }
  }, [title, description, location.pathname]);
  return null;
}

function Eyebrow({ children, light = false }) {
  return <div className={`eyebrow${light ? " eyebrow-light" : ""}`}><span />{children}</div>;
}

function SectionTitle({ eyebrow, title, copy, light = false, centered = false }) {
  return (
    <div className={`section-title-block${centered ? " text-center" : ""}${light ? " section-title-light" : ""}`}>
      {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
      <h2>{title}</h2>
      {copy && <p>{copy}</p>}
    </div>
  );
}

function ButtonLink({ to, children, light = false, outline = false, className = "" }) {
  return <Link className={`button ${light ? "button-white" : outline ? "button-outline" : "button-primary"} ${className}`} to={to}>{children}<ArrowRight size={16} /></Link>;
}

function FallbackImage({ src, alt = "", className = "", loading = "lazy", fetchPriority, style, fallbackSrc = "", fallbackAlt }) {
  const [failed, setFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    setFallbackFailed(false);
  }, [src, fallbackSrc]);
  const showingFallback = (!src || failed) && Boolean(fallbackSrc) && !fallbackFailed;
  const imageSrc = showingFallback ? fallbackSrc : src;
  if (!imageSrc || (failed && !showingFallback) || fallbackFailed) {
    return <span className={`image-fallback ${className}`} role={alt ? "img" : undefined} aria-label={alt ? `${alt} (image unavailable)` : undefined}><Leaf size={32} aria-hidden="true" /></span>;
  }
  return <img className={className} src={imageSrc} alt={showingFallback ? fallbackAlt || alt : alt} loading={loading} fetchPriority={fetchPriority} style={style} onError={() => { if (showingFallback) setFallbackFailed(true); else setFailed(true); }} />;
}

function parseEventDate(value) {
  if (typeof value !== "string" || !value) return NaN;
  return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
}

function Photo({ src, alt, className = "", position }) {
  return <div className={`photo-frame ${className}`}><FallbackImage src={src} alt={alt} style={position ? { objectPosition: position } : undefined} /></div>;
}

function PageHero({ eyebrow, title, copy, photo = image.landscape, compact = false }) {
  return (
    <section className={`page-hero${compact ? " page-hero-compact" : ""}`}>
      <FallbackImage className="page-hero-image" src={photo} alt="" loading="eager" fetchPriority="high" />
      <div className="page-hero-overlay" />
      <div className="site-container page-hero-content">
        <Eyebrow light>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        {copy && <p>{copy}</p>}
      </div>
    </section>
  );
}

function LoadingState({ label = "Loading…" }) {
  return <div className="content-state" role="status"><span className="loading-dot" />{label}</div>;
}

function EmptyState({ title, copy }) {
  return <div className="empty-state"><span className="empty-icon"><Leaf size={22} /></span><strong>{title}</strong><p>{copy}</p></div>;
}

function ErrorState({ error, retry }) {
  return <div className="error-state" role="alert"><p>{error}</p>{retry && <button className="text-button" onClick={retry}>Try again</button>}</div>;
}

function StoryCard({ item, kind = "article" }) {
  const date = kind === "event" ? item.event_date : item.created_at || item.updated_at;
  const timestamp = kind === "event" ? parseEventDate(date) : Date.parse(date);
  const dateLabel = Number.isFinite(timestamp) ? new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  const externalUrl = kind === "article" ? item.source_url : "";
  const href = externalUrl || (kind === "event" ? `/events/${item.slug}` : kind === "project" ? `/projects/${item.slug}` : `/news/${item.slug}`);
  const storyImageAlt = item.image ? `Photo accompanying ${item.title}` : `Illustrative Climate Watch Africa photograph for ${item.title}`;
  const StoryLink = externalUrl ? "a" : Link;
  const linkProps = externalUrl ? { href, target: "_blank", rel: "noopener noreferrer" } : { to: href };
  return (
    <article className="story-card">
      <StoryLink className="story-image" {...linkProps}><FallbackImage src={item.image || (externalUrl ? "" : image.youth)} alt={storyImageAlt} fallbackSrc="/cwa-media/IMG_0423.jpg" fallbackAlt={`Illustrative Climate Watch Africa photograph for ${item.title}`} />
        {kind === "event" && <span className="story-image-date"><CalendarDays size={14} />{dateLabel || "Date to be announced"}</span>}
        {kind === "article" && !item.image && <span className="story-image-note">Illustrative photo</span>}
      </StoryLink>
      <div className="story-body">
        <div className="story-meta">{kind === "event" ? <><MapPin size={13} />{item.event_location || "Location to be announced"}</> : kind === "project" ? <><MapPin size={13} />{item.event_location || "Climate Watch Africa project"}</> : <><span className="story-category">{item.category && item.category !== "news" ? item.category : "Climate & environment"}</span><BookOpen size={13} />{externalUrl ? "Climate Watch Online" : SITE_NAME}{dateLabel && ` · ${dateLabel}`}</>}</div>
        <h3><StoryLink {...linkProps}>{item.title}</StoryLink></h3><p>{item.excerpt}</p>
        <StoryLink className="card-link" {...linkProps}>{externalUrl ? "Read on Climate Watch Online" : kind === "event" ? "Event details" : "Read story"} <ArrowRight size={15} /></StoryLink>
      </div>
    </article>
  );
}

function StoryGrid({ type, category = "", emptyTitle, emptyCopy, limit = 3 }) {
  const { items, loading, error } = useCollection(type, category);
  if (loading) return <LoadingState label="Loading stories…" />;
  if (error) return <ErrorState error={error} />;
  if (!items.length) return <EmptyState title={emptyTitle} copy={emptyCopy} />;
  const sorted = [...items].sort((left, right) => (Date.parse(right.created_at || right.updated_at) || 0) - (Date.parse(left.created_at || left.updated_at) || 0));
  return <div className="story-grid">{sorted.slice(0, limit).map((item) => <StoryCard key={item.id} item={item} kind={type} />)}</div>;
}

function ImpactCounter({ item }) {
  const [count, setCount] = useState(0);
  const ref = useMemo(() => ({ current: null }), []);
  useEffect(() => {
    if (!ref.current) return undefined;
    const node = ref.current;
    let frame = 0;
    let started = false;
    const animate = () => {
      const start = performance.now();
      const duration = 1500;
      const tick = (time) => {
        const progress = Math.min(1, (time - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setCount(Math.floor(Number(item.value || 0) * eased));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !started) {
        started = true;
        animate();
        observer.disconnect();
      }
    }, { threshold: .35 });
    observer.observe(node);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [item.value, ref]);
  const value = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 0 }).format(count);
  return (
    <div className="impact-stat" ref={(node) => { ref.current = node; }}>
      <span className="target-label target-confirmed">VERIFIED IMPACT</span>
      <strong>{value}{item.suffix || "+"}</strong><span>{item.label}</span>
    </div>
  );
}

function ImpactStrip({ settings }) {
  const impacts = (settings?.impacts || []).filter((item) => item.confirmed && item.label && Number.isFinite(Number(item.value)));
  return (
    <section className="impact-section" aria-label="Climate Watch Africa impact figures">
      <div className="wave-divider" aria-hidden="true"><svg viewBox="0 0 1440 96" preserveAspectRatio="none"><path d="M0 37C217 92 348 86 570 49c218-36 393-42 602-11 110 16 195 36 268 32V96H0Z" fill="currentColor" /></svg></div>
      <div className="site-container impact-inner">
        <div className="impact-heading"><Eyebrow>Our impact</Eyebrow><h2>Evidence matters.<br />So does accountability.</h2><p>We share progress with context, and publish figures only when they have been verified.</p><Link className="card-link" to="/projects#impact">Explore Our Impact <ArrowRight size={15} /></Link></div>
        {impacts.length
          ? <div className="impact-stats">{impacts.map((item) => <ImpactCounter key={item.label} item={item} />)}</div>
          : <p className="impact-empty">Verified impact indicators will appear here when approved data is available.</p>}
      </div>
    </section>
  );
}

function CTASection({ title = "The future is something we build together.", copy = "Bring your ideas, your voice and your energy. There is a place for you in climate action.", button = "Get involved", to = "/get-involved" }) {
  return (
    <section className="cta-section">
      <div className="cta-orb" aria-hidden="true" />
      <div className="site-container cta-inner">
        <div><Eyebrow light>Let's make it happen</Eyebrow><h2>{title}</h2><p>{copy}</p></div>
        <ButtonLink to={to} light>{button}</ButtonLink>
      </div>
    </section>
  );
}

function HomePage({ settings }) {
  const home = {
    heroEyebrow: "Informing. Engaging. Inspiring Action.",
    headline: "Harnessing Communication",
    headlineHighlight: "to Drive Climate Action",
    heroDescription: "Climate Watch Africa is an African climate media and public-engagement organisation advancing climate awareness, environmental accountability and sustainable development through credible journalism, research, storytelling, training and partnerships.",
    handwritten: "Informing. Engaging. Inspiring Action.",
    aboutTitle: "Credible information. African voices. Public action.",
    aboutDescription: "We work at the intersection of journalism, research, communication and public engagement to make climate issues more accessible, amplify overlooked voices and strengthen accountability.",
    heroImage: "/cwa-media/IMG_0423.jpg",
    ...settings?.home
  };
  return (
    <>
      <Meta title="Harnessing Communication to Drive Climate Action" description="Climate Watch Africa advances climate awareness, environmental accountability and sustainable development through credible journalism, research, storytelling, training and partnerships." />
      <section className="home-hero">
        <FallbackImage className="home-hero-photo" src={home.heroImage || "/cwa-media/IMG_0423.jpg"} alt="Climate Watch Africa and Green Advocacy Ghana representatives at a partnership gathering" loading="eager" fetchPriority="high" />
        <div className="home-hero-shade" />
        <div className="site-container home-hero-content">
          <div className="home-copy">
            <Eyebrow light>{home.heroEyebrow}</Eyebrow>
            <h1>{home.headline} <em>{home.headlineHighlight}</em></h1>
            <p>{home.heroDescription}</p>
            <div className="hero-buttons"><ButtonLink to="/work">Explore Our Work <ArrowRight size={16} /></ButtonLink><Link className="button button-glass" to="/news">Read Our Stories <ArrowUpRight size={16} /></Link><Link className="button button-glass" to="/partnerships">Partner With Us <ArrowRight size={16} /></Link></div>
          </div>
          <div className="hero-handwritten"><span className="handwritten-mark">✳</span><span>Climate Action Now.</span><svg viewBox="0 0 118 18" aria-hidden="true"><path d="M2 12C26 4 52 4 78 9c14 3 26 3 38-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></div>
          <div className="hero-scroll"><span /> African perspectives. Evidence for action.</div>
        </div>
      </section>
      <ImpactStrip settings={settings} />
      <section className="section-space about-home" id="about">
        <div className="site-container about-home-grid">
          <div className="about-photo-stack">
            <Photo src="/cwa-media/IMG_0383.jpg" alt="Climate Watch Africa and Green Advocacy Ghana representatives in dialogue" className="about-main-photo" />
            <div className="photo-caption"><span><Leaf size={15} /></span><div><strong>Information can move action</strong><small>African voices. Shared purpose.</small></div></div>
            <span className="photo-decoration" aria-hidden="true">EVIDENCE<br />TO ACTION</span>
          </div>
          <div className="about-home-copy">
            <SectionTitle eyebrow="Who we are" title="Climate communication for a just, sustainable and resilient Africa." copy="Climate change shapes the environment, economies, livelihoods and development. Addressing it requires credible information, informed citizens, accountable institutions and meaningful public participation." />
            <p className="body-copy">{home.aboutDescription} Through independent reporting, investigations, storytelling, capacity development and strategic partnerships, we seek to connect information with action.</p>
            <div className="values-row">
              <span><ShieldCheck size={16} />Editorial independence</span><span><Globe2 size={16} />African perspectives</span><span><Users size={16} />Inclusive participation</span>
            </div>
            <ButtonLink to="/about" outline>Learn More About Us</ButtonLink>
          </div>
        </div>
      </section>
      <section className="section-space programs-home">
        <div className="site-container">
          <div className="section-head-row">
            <SectionTitle eyebrow="What we do" title="Six connected areas of work." copy="Our work connects journalism, research, learning and public engagement to strengthen climate communication, accountability and inclusive action." />
            <Link className="arrow-link" to="/work">Explore All Our Work <ArrowUpRight size={15} /></Link>
          </div>
          <div className="work-card-grid">{workAreas.map((area, index) => {
            const Icon = area.icon;
            return <Link className="work-card" to={`/work/${area.id}`} key={area.id}><FallbackImage className="work-card-image" src={area.image} alt="Climate Watch Africa organisational photograph from a partnership gathering" /><span className="work-card-icon"><Icon size={21} /></span><small>0{index + 1}</small><h3>{area.title}</h3><p>{area.summary}</p><span className="card-link">Explore this area <ArrowRight size={15} /></span></Link>;
          })}</div>
        </div>
      </section>
      <section className="section-space bg-soft">
        <div className="site-container">
          <div className="section-head-row"><SectionTitle eyebrow="Proposed initiatives" title="Turning our mission into action." copy="These programme concepts are under development. We will confirm their status and announce activities when they are approved." /><Link className="arrow-link" to="/programs">Discover Our Programmes <ArrowUpRight size={15} /></Link></div>
          <div className="programme-grid">{proposedProgrammes.slice(0, 3).map(([id, title, Icon, summary, photo]) => <article className="programme-card" key={id}><div className="programme-card-visual"><FallbackImage src={photo} alt="Climate Watch Africa organisational photograph; this programme is proposed." /><span><Icon size={22} /></span></div><span className="programme-status">PROPOSED · IN DEVELOPMENT</span><h3>{title}</h3><p>{summary}</p><Link className="card-link" to={`/programs#${id}`}>View status <ArrowRight size={15} /></Link></article>)}</div>
        </div>
      </section>
      <section className="section-space event-section">
        <div className="site-container">
          <div className="section-head-row"><SectionTitle eyebrow="The newsroom" title="Climate and environment through our lens." copy="Explore recent reporting, investigations, features and analysis. Stories from Climate Watch Online link to their original publisher." /><Link className="arrow-link" to="/news">Visit the Newsroom <ArrowUpRight size={15} /></Link></div>
          <StoryGrid type="article" limit={6} emptyTitle="Stories will appear here when published." emptyCopy="The newsroom will share reporting and analysis as it becomes available." />
        </div>
      </section>
      <section className="section-space bg-soft">
        <div className="site-container">
          <article className="institution-feature">
            <div><Eyebrow>Investigations & accountability</Eyebrow><h2>Asking the questions that matter.</h2><p>Climate and environmental challenges require scrutiny, transparency and accountability. Our public-interest approach examines decisions, policies and commitments affecting Africa’s environment and climate future.</p><Link className="card-link" to="/news?topic=investigations">Explore newsroom reporting <ArrowRight size={15} /></Link></div>
            <Photo src="/cwa-media/IMG_0423.jpg" alt="Climate Watch Africa representatives at a partnership gathering" />
          </article>
        </div>
      </section>
      <section className="section-space research-home">
        <div className="site-container research-home-grid"><div><Eyebrow>Research & policy</Eyebrow><h2>Evidence for better decisions.</h2><p>Research and policy work can strengthen public understanding and inform climate and environmental decisions. Published reports and policy materials will be listed as they are approved for sharing.</p><ButtonLink to="/research">Explore Research and Publications</ButtonLink></div><span className="research-home-mark"><ShieldCheck size={52} /></span></div>
      </section>
      <section className="section-space bg-soft">
        <div className="site-container academy-home-grid">
          <div><Eyebrow>Climate Media Academy</Eyebrow><h2>Building the next generation of climate storytellers.</h2><p>The proposed Climate Media Academy is intended to support climate journalism through training, mentoring and professional development. It is under development; no active courses or fellowships are currently announced.</p><div className="hero-buttons"><ButtonLink to="/academy">Explore the Academy</ButtonLink><Link className="arrow-link" to="/contact?subject=training">Ask about opportunities <ArrowRight size={15} /></Link></div></div>
          <Photo src="/cwa-media/IMG_0360.jpg" alt="Climate Watch Africa and Green Advocacy Ghana representatives during a partnership discussion" />
        </div>
      </section>
      <section className="section-space">
        <div className="site-container">
          <div className="section-head-row"><SectionTitle eyebrow="Events & dialogue" title="Bringing people together for climate action." copy="We seek to connect policymakers, researchers, journalists, civil society, young people and communities in conversations about climate priorities." /><Link className="arrow-link" to="/events">Explore Events and Dialogue <ArrowUpRight size={15} /></Link></div>
          <StoryGrid type="event" limit={3} emptyTitle="No events are currently announced." emptyCopy="Dates, locations and event details will be shared once confirmed." />
        </div>
      </section>
      <section className="section-space bg-soft">
        <div className="site-container partner-home-grid"><Photo src="/cwa-media/IMG_0423.jpg" alt="Climate Watch Africa and Green Advocacy Ghana representatives at the memorandum signing" /><div><Eyebrow>Partners & collaborators</Eyebrow><h2>Working together for a sustainable Africa.</h2><p>Climate Watch Africa and Green Advocacy Ghana have entered a Memorandum of Understanding to advance shared commitments to climate awareness, environmental advocacy and public engagement.</p><ButtonLink to="/partnerships" outline>Become a Partner</ButtonLink></div></div>
      </section>
      <section className="newsletter-home">
        <div className="site-container newsletter-home-grid"><div><Eyebrow light>Stay informed. Stay engaged.</Eyebrow><h2>Climate stories, research and opportunities—straight to your inbox.</h2><p>Register your interest in future email updates. Sign-ups are stored as requests; an automated mailing service is not currently configured. You can request withdrawal of consent at any time.</p><Link to="/privacy">Read our privacy notice</Link></div><NewsletterForm /></div>
      </section>
      <section className="cta-section home-cta">
        <div className="cta-orb" aria-hidden="true" />
        <div className="site-container cta-inner home-cta-inner"><div><Eyebrow light>Join the conversation</Eyebrow><h2>Be part of the climate conversation.</h2><p>Whether you are a journalist, researcher, policymaker, young person, organisation or community advocate, there is a role you can play.</p></div><div className="home-cta-buttons"><ButtonLink to="/get-involved" light>Work With Us</ButtonLink><Link className="button button-glass" to="/donations">Support Our Mission <ArrowRight size={16} /></Link><Link className="button button-glass" to="/contact">Contact Us <ArrowRight size={16} /></Link></div></div>
      </section>
    </>
  );
}

function AboutPage() {
  const values = [
    ["Integrity and Editorial Independence", "We uphold truth, accuracy, fairness and transparency in everything we do. We are committed to credible, evidence-based journalism and independent reporting free from undue political, commercial or institutional influence."],
    ["Climate Justice and Equity", "We champion fairness, inclusion and equal representation in climate and environmental conversations. We amplify the voices of communities and populations most affected by climate change, particularly women, children, young people and vulnerable groups."],
    ["African Voices and Perspectives", "We place African experiences, knowledge, priorities and solutions at the centre of climate and environmental discourse. We believe African communities must have the opportunity to shape the decisions that affect their environment and future."],
    ["Accountability and Transparency", "We promote responsible leadership, good environmental governance and accountability in the management of natural resources and the implementation of climate commitments. We believe transparency is essential to building public trust and driving change."],
    ["Excellence and Innovation", "We strive for excellence in journalism, research, communication and programme delivery. We embrace innovation, technology, data and creative approaches to make climate information accessible, relevant and impactful."],
    ["Collaboration and Partnership", "We believe lasting environmental progress requires collective action. We build meaningful partnerships with media organisations, civil society, governments, academia, development institutions, businesses and local communities while safeguarding our independence."],
    ["Sustainability and Responsibility", "We promote environmental stewardship, responsible resource management and sustainable development. We are committed to advancing solutions that protect ecosystems, strengthen communities and safeguard the interests of future generations."],
    ["Action and Impact", "We believe information should inspire action. Through journalism, storytelling, research, engagement and advocacy, we seek to transform awareness into informed participation, accountability and meaningful environmental change."]
  ];
  const blocks = [
    ["who-we-are", "Who We Are", "Climate Watch Africa is an independent African climate media, journalism, storytelling, research and public engagement organisation advancing climate accountability, environmental justice, informed public participation and sustainable development."],
    ["vision", "Our Vision", "A just, sustainable and climate-resilient Africa informed by credible journalism, empowered communities, accountable institutions and inclusive climate action."],
    ["mission", "Our Mission", "To advance climate awareness, environmental accountability and public participation across Africa through independent journalism, research, storytelling, media capacity development, community engagement and strategic partnerships."],
    ["purpose", "Institutional Purpose", "Climate Watch Africa bridges climate information, environmental accountability, public understanding, community participation and policy action by placing African voices, evidence and solutions at the centre of climate communication and engagement."],
    ["history", "Our Story & Institutional Journey", "Climate Watch Africa's founding story, establishment circumstances, key milestones and institutional journey have not yet been provided for publication. These details will be added after the organisation confirms and approves its history."],
    ["team", "Our Team", "Team names, roles and biographies will be added when confirmed and approved for publication."],
    ["leadership", "Board & Leadership", "Good leadership means listening, learning and being accountable to the communities we serve. Board and leadership details will be shared when confirmed by the organisation."],
    ["partners", "Partners & Supporters", "Climate Watch Africa partners with organisations committed to independent climate journalism, environmental accountability and public participation. Our Memorandum of Understanding with Green Advocacy Ghana advances a shared approach to climate communication and sustainable development."]
  ];
  return (
    <>
      <Meta title="About us" description={pageContent.about.summary} />
      <PageHero eyebrow={`About ${SITE_NAME}`} title={pageContent.about.title} copy={pageContent.about.summary} photo={pageContent.about.image} />
      <section className="section-space about-detail" id="approach"><div className="site-container about-detail-grid"><Photo src="/cwa-media/IMG_0383.jpg" alt="Climate Watch Africa representatives at a partnership discussion" /><div><Eyebrow>Our approach</Eyebrow><h2>Listen locally.<br />Report credibly.<br /><span>Act for justice.</span></h2><p>We connect climate information, journalism, research and public engagement. Our work honours African evidence and lived experience while advancing accountability, inclusion and sustainable development.</p><ButtonLink to="/mission">Discover our mission</ButtonLink></div></div></section>
      <section className="section-space bg-soft"><div className="site-container anchored-content">{blocks.map(([id, title, text], index) => <article id={id} className="about-anchor-card" key={id}><span className="anchor-index">0{index + 1}</span><div><h2>{title}</h2><p>{text}</p></div><ChevronRight size={18} /></article>)}</div></section>
      <section className="section-space" id="values"><div className="site-container"><SectionTitle eyebrow="Our core values" title="The principles that guide us." copy="Our values define who we are, guide how we work and shape the impact we seek to create. They reflect our commitment to credible journalism, environmental protection, climate justice and sustainable development across Africa." /><p className="values-intro">These principles inform our storytelling, research, programmes, partnerships and engagement with the communities we serve.</p><div className="values-grid">{values.map(([title, copy], index) => <article className="value-card" key={title}><small>0{index + 1}</small><h2>{title}</h2><p>{copy}</p></article>)}</div><div className="values-commitment"><Eyebrow light>Our commitment</Eyebrow><h2>These values are more than institutional principles.</h2><p>They are the foundation of our identity and the standards by which we measure our work.</p><p>At Climate Watch Africa, we are committed to informing the public, amplifying African voices, strengthening accountability and advancing solutions for a more sustainable and climate-resilient Africa.</p><strong>CLIMATE ACTION NOW.</strong></div></div></section>
      <CTASection />
    </>
  );
}

function MissionPage() {
  const pillars = [
    [BookOpen, "Independent journalism", "Produce credible news, investigations, features and evidence-based storytelling."],
    [Users, "Media capacity development", "The proposed Climate Media Academy is intended to support journalists and climate communicators through training and mentoring."],
    [Sprout, "Community engagement", "Advance public understanding, participation and locally grounded climate solutions."],
    [Globe2, "Accountability and justice", "Strengthen environmental accountability and equitable, inclusive climate action."]
  ];
  return (
    <>
      <Meta title="Our mission" description={pageContent.mission.summary} />
      <PageHero eyebrow="Our purpose" title={pageContent.mission.title} copy={pageContent.mission.summary} photo={pageContent.mission.image} />
      <section className="section-space mission-section"><div className="site-container"><SectionTitle eyebrow="Why we exist" title="Climate information must lead to public understanding and action." copy="Africa needs credible journalism that connects evidence, lived experience and policy with empowered communities and accountable institutions." centered /><div className="pillar-grid">{pillars.map(([Icon, title, copy], i) => <article key={title} className="pillar-card"><span className="pillar-icon"><Icon size={21} /></span><small>0{i + 1}</small><h3>{title}</h3><p>{copy}</p></article>)}</div></div></section>
      <section className="mission-quote"><div className="site-container"><span>“</span><blockquote>A just, sustainable and climate-resilient Africa informed by credible journalism, empowered communities, accountable institutions and inclusive climate action.</blockquote><cite>— The Climate Watch Africa vision</cite></div></section>
      <CTASection title="The change we want begins with all of us." button="Be part of it" />
    </>
  );
}

function OurWorkPage() {
  return (
    <>
      <Meta title="Our work" description="Explore Climate Watch Africa's six connected areas of climate journalism, research, media development and public engagement." />
      <PageHero eyebrow="Our work" title="Communication, evidence and participation for climate action." copy="Our strategic work brings journalism, research, learning and public engagement together to advance climate awareness, accountability and inclusive action." photo="/cwa-media/IMG_0383.jpg" />
      <section className="section-space"><div className="site-container work-detail-grid">{workAreas.map((area, index) => {
        const Icon = area.icon;
        return <article id={area.id} className="work-detail-card" key={area.id}><FallbackImage className="work-detail-image" src={area.image} alt="Climate Watch Africa organisational photograph from a partnership gathering" /><div className="work-detail-heading"><span className="work-card-icon"><Icon size={21} /></span><small>0{index + 1}</small></div><h2>{area.title}</h2><p>{area.summary}</p><ul>{area.details.map((detail) => <li key={detail}>{detail}</li>)}</ul><Link className="card-link" to={`/work/${area.id}`}>Explore this area <ArrowRight size={15} /></Link></article>;
      })}</div></section>
      <CTASection title="Connect with our work." copy="We welcome enquiries from journalists, researchers, communities and organisations interested in climate communication and public engagement." button="Start a conversation" to="/contact" />
    </>
  );
}

function WorkAreaPage() {
  const { slug } = useParams();
  const area = workAreas.find((item) => item.id === slug);
  if (!area) return <Navigate to="/work" replace />;
  const Icon = area.icon;
  return (
    <>
      <Meta title={area.title} description={area.summary} />
      <PageHero eyebrow="Our work" title={area.title} copy={area.summary} photo={area.image} compact />
      <section className="section-space"><div className="site-container work-area-detail"><span className="work-card-icon"><Icon size={22} /></span><SectionTitle eyebrow="Focus areas" title="How this area contributes" copy="These strategic priorities describe Climate Watch Africa's institutional direction; they do not claim that every activity is currently underway." /><ul>{area.details.map((detail) => <li key={detail}>{detail}</li>)}</ul><Link className="card-link" to="/contact?subject=work">Enquire about this area <ArrowRight size={15} /></Link></div></section>
      <CTASection title="Connect with this area of work." button="Contact us" to="/contact?subject=work" />
    </>
  );
}

function ResearchPage() {
  const publications = useCollection("article", "publication");
  return (
    <>
      <Meta title="Research & policy" description="Research, policy analysis and publications from Climate Watch Africa." />
      <PageHero eyebrow="Research & policy" title="Evidence for better decisions." copy="We support research, evidence-based analysis and public-interest reporting on climate governance, environmental accountability, climate finance, energy transitions, adaptation and sustainable development." photo="/cwa-media/IMG_0395.jpg" compact />
      <section className="section-space"><div className="site-container"><div className="knowledge-focus-grid">
        <article><span><BookOpen size={20} /></span><h2>Research and analysis</h2><p>Research partnerships and analysis are intended to strengthen public understanding of climate and environmental priorities.</p></article>
        <article id="climate-finance"><span><ShieldCheck size={20} /></span><h2>Accountability</h2><p>Evidence can help communities and decision-makers assess policies, commitments and environmental outcomes, including climate finance.</p></article>
        <article><span><Globe2 size={20} /></span><h2>Policy engagement</h2><p>Accessible knowledge products can contribute to informed, inclusive public discussion and decision-making.</p></article>
      </div></div></section>
      <section className="section-space bg-soft" id="publications"><div className="site-container"><SectionTitle eyebrow="Reports & publications" title="Knowledge products" copy="Published reports and policy materials from Climate Watch Africa will be listed here once approved for public release." />{publications.loading ? <LoadingState label="Loading publications…" /> : publications.error ? <ErrorState error={publications.error} /> : publications.items.length ? <div className="story-grid">{publications.items.map((item) => <StoryCard key={item.id} item={item} />)}</div> : <EmptyState title="No publications are available yet." copy="Please check back for research reports, policy briefs and special publications." />}</div></section>
      <CTASection title="Explore a research partnership." copy="Contact us about research, policy analysis, data or knowledge-sharing collaborations." button="Discuss collaboration" to="/contact?subject=research" />
    </>
  );
}

function AcademyPage() {
  return (
    <>
      <Meta title="Climate Media Academy" description="Information about the proposed Climate Watch Africa Climate Media Academy." />
      <PageHero eyebrow="Climate Media Academy" title="Building the next generation of climate storytellers." copy="The proposed Academy is intended to strengthen climate journalism through training, mentoring, professional development and collaboration." photo="/cwa-media/IMG_0360.jpg" compact />
      <section className="section-space"><div className="site-container academy-status-panel"><span className="programme-status">PROPOSED · IN DEVELOPMENT</span><h2>Programme details are being developed.</h2><p>Training programmes, fellowships, mentorship, learning resources and opportunities will be published when they are confirmed. There are no active Academy applications announced at this time.</p><Link className="button button-primary" to="/contact?subject=training">Training enquiries <ArrowRight size={16} /></Link></div></section>
    </>
  );
}

function ResourcesPage() {
  const resources = [
    ["Annual reports", "Institutional reporting and verified organisational updates."],
    ["Policies and guidelines", "Approved policies and organisational guidance."],
    ["Media resources", "Information and materials for journalists and collaborators."],
    ["Climate information", "Accessible climate and environmental knowledge resources."]
  ];
  return (
    <>
      <Meta title="Resources" description="Institutional publications, media resources and climate information from Climate Watch Africa." />
      <PageHero eyebrow="Resources" title="Knowledge worth sharing." copy="Find institutional publications, policies, media resources and climate information as they are approved for public use." photo="/cwa-media/IMG_0383.jpg" compact />
      <section className="section-space"><div className="site-container resource-grid">{resources.map(([title, copy]) => <article className="resource-card" key={title}><span><BookOpen size={20} /></span><h2>{title}</h2><p>{copy}</p><small>Resources are being prepared for publication.</small></article>)}</div></section>
      <CTASection title="Looking for a specific resource?" copy="Contact Climate Watch Africa and tell us what you need." button="Contact us" to="/contact" />
    </>
  );
}

function ProgramsPage() {
  return (
    <>
      <Meta title="Proposed programmes" description="Proposed Climate Watch Africa programmes and their development status." />
      <PageHero eyebrow="Programmes" title="Turning our mission into action." copy="These programme names are proposed initiatives. Their activities and operational status are under development and will be confirmed before launch." photo="/cwa-media/IMG_0423.jpg" compact />
      <section className="section-space"><div className="site-container"><SectionTitle eyebrow="Programme concepts" title="Proposed initiatives" copy="We will publish details about activities, partners and opportunities only when each initiative is confirmed." /><div className="programme-grid">{proposedProgrammes.map(([id, title, Icon, summary, photo]) => <article className="programme-card" id={id} key={id}><div className="programme-card-visual"><FallbackImage src={photo} alt="Climate Watch Africa organisational photograph; this programme is proposed." /><span><Icon size={22} /></span></div><span className="programme-status">PROPOSED · IN DEVELOPMENT</span><h2>{title}</h2><p>{summary}</p><Link className="card-link" to={`/contact?subject=${encodeURIComponent(title)}`}>Enquire about this initiative <ArrowRight size={15} /></Link></article>)}</div></div></section>
      <CTASection title="Interested in a proposed initiative?" copy="Contact us to discuss the current development status." button="Contact Climate Watch Africa" to="/contact?subject=programme" />
    </>
  );
}

function ProjectsPage() {
  const projects = useCollection("project");
  const publications = useCollection("article", "publication");
  const featuredProject = projects.items.find((project) => project.featured);
  return (
    <>
      <Meta title="Projects & impact" description="Discover Climate Watch Africa projects, community climate action and impact reporting." />
      <PageHero eyebrow="Projects & impact" title="Change takes root when communities lead." copy="Explore practical climate action, shared learning and the stories behind a more resilient future." photo={image.restoration} compact />
      <section className="section-space"><div className="site-container">
        <article className="featured-project" id="ongoing"><Photo src={featuredProject?.image || image.landscape} alt={featuredProject ? `Illustrative image for ${featuredProject.title}` : "Illustrative landscape representing community-led environmental care"} /><div><span className="feature-label"><Sprout size={14} /> {featuredProject ? "Featured project" : "A featured area of work"}</span><h2>{featuredProject?.title || "Community-led climate resilience"}</h2><p>{featuredProject?.excerpt || "Local knowledge and youth leadership belong at the heart of climate solutions. Climate Watch Africa works towards a future where young people and communities can shape the environmental action that affects them."}</p><ButtonLink to={featuredProject ? `/projects/${featuredProject.slug}` : "/get-involved"}>{featuredProject ? "Explore this project" : "Be part of the work"}</ButtonLink></div></article>
        <div className="project-sections">
          <section id="completed"><Eyebrow>Completed work</Eyebrow><h2>Every step is a chance to learn.</h2><p>Completed projects and verified outcomes will be added here by the Climate Watch Africa team. We are committed to sharing progress transparently.</p></section>
          <section id="locations"><Eyebrow>Where we work</Eyebrow><h2>Rooted in community.</h2><p>Project locations will be shared as activities are confirmed. We value local knowledge and community leadership wherever we work.</p></section>
          <section id="impact"><Eyebrow>Our impact</Eyebrow><h2>Honest reporting matters.</h2><p>Impact figures will be published only when supported by verified data and appropriate context.</p><Link className="card-link" to="/contact">Ask us about our approach <ArrowRight size={15} /></Link></section>
          <section id="stories"><Eyebrow>Success stories</Eyebrow><h2>People make change possible.</h2><p>Community stories and project reflections will be published here once reviewed and approved.</p></section>
          <section id="gallery" className="project-gallery"><Eyebrow>Media gallery</Eyebrow><h2>Moments from the movement.</h2><p>Images from published Climate Watch Africa projects appear here.</p>{projects.loading ? <LoadingState label="Loading the gallery…" /> : projects.error ? <ErrorState error={projects.error} /> : projects.items.filter((item) => item.image).length ? <div className="mini-gallery">{projects.items.filter((item) => item.image).map((item) => <Link key={item.id} to={`/projects/${item.slug}`} aria-label={`View ${item.title}`}><FallbackImage src={item.image} alt={item.title} loading="lazy" /><span>{item.title}<ArrowUpRight size={13} /></span></Link>)}</div> : <EmptyState title="The gallery is growing." copy="Images will be added as project stories are published." />}</section>
          <section id="publications" className="project-publications"><Eyebrow>Reports & publications</Eyebrow><h2>Learning worth sharing.</h2><p>Reports, guides and publications from Climate Watch Africa.</p>{publications.loading ? <LoadingState label="Loading publications…" /> : publications.error ? <ErrorState error={publications.error} /> : publications.items.length ? <div className="story-grid">{publications.items.map((item) => <StoryCard key={item.id} item={item} />)}</div> : <EmptyState title="Publications are being prepared." copy="Reports and learning resources will appear here once they are ready to share." />}</section>
        </div>
        <section className="project-list"><SectionTitle eyebrow="Project updates" title="Explore current work" copy="Published projects and updates from the Climate Watch Africa team." />{projects.loading ? <LoadingState /> : projects.error ? <ErrorState error={projects.error} /> : projects.items.length ? <div className="story-grid">{projects.items.map((item) => <StoryCard key={item.id} item={item} kind="project" />)}</div> : <EmptyState title="Project updates are being prepared." copy="The team will share current and completed projects here after details are confirmed." />}</section>
      </div></section>
      <CTASection title="Build something meaningful with us." button="Explore partnerships" to="/partnerships" />
    </>
  );
}

function NewsPage() {
  const [search] = useSearchParams();
  const category = search.get("type") || "";
  const topic = search.get("topic") || "";
  const news = useCollection("article", category);
  const topics = [
    ["investigations", "Investigations", ["investigat", "accountability", "oversight", "audit", "probe"]],
    ["features", "Features & interviews", ["feature", "interview", "profile", "community voices"]],
    ["analysis", "Editorials & explainers", ["analysis", "editorial", "explainer", "opinion", "commentary"]],
    ["climate-policy", "Climate policy", ["climate policy", "policy", "legislation", "government", "governance"]],
    ["energy", "Energy", ["energy", "solar", "renewable", "electricity", "fossil fuel", "oil", "gas"]],
    ["environment", "Environment", ["environment", "environmental", "pollution", "mining", "forest", "deforestation"]],
    ["climate-finance", "Climate finance", ["climate finance", "finance", "funding", "investment", "loss and damage"]],
    ["agriculture", "Agriculture", ["agriculture", "farming", "farmer", "crops", "food system"]],
    ["water", "Water", ["water", "flood", "drought", "waterway"]],
    ["waste", "Waste & pollution", ["waste", "plastic", "pollution", "recycl", "sanitation"]],
    ["climate-justice", "Climate justice", ["justice", "equity", "gender", "women", "youth", "displacement"]],
    ["green-jobs", "Green jobs", ["green jobs", "employment", "livelihood", "green economy"]],
    ["communities", "Communities", ["community", "communities", "local people", "indigenous"]]
  ];
  const activeTopic = topics.find(([key]) => key === topic);
  const filteredItems = activeTopic
    ? news.items.filter((item) => {
      const text = [item.title, item.excerpt, item.body, item.category].filter(Boolean).join(" ").toLowerCase();
      return activeTopic[2].some((term) => text.includes(term));
    })
    : news.items;
  const title = activeTopic ? activeTopic[1] : category === "blog" ? "Ideas and perspectives" : category === "press" ? "Statements & press releases" : category === "publication" ? "Reports & publications" : "Climate and environment through our lens";
  return (
    <>
      <Meta title={title} description={`Read climate reporting, investigations, features and analysis from ${SITE_NAME}.`} />
      <PageHero eyebrow="Newsroom" title={title} copy="Explore climate and environmental reporting, investigations, features, perspectives and analysis. Stories from Climate Watch Online link to the original publisher." photo="/cwa-media/IMG_0423.jpg" compact />
      <section className="section-space"><div className="site-container">
        <div className="news-filter-group"><strong>Content type</strong><div className="news-filter-row"><Link className={!category ? "filter-chip filter-active" : "filter-chip"} to="/news">All stories</Link><Link className={category === "blog" ? "filter-chip filter-active" : "filter-chip"} to="/news?type=blog">Blog</Link><Link className={category === "press" ? "filter-chip filter-active" : "filter-chip"} to="/news?type=press">Press releases</Link><Link className={category === "publication" ? "filter-chip filter-active" : "filter-chip"} to="/news?type=publication">Publications</Link></div></div>
        <div className="news-filter-group"><strong>Browse by topic</strong><div className="news-filter-row"><Link className={!topic ? "filter-chip filter-active" : "filter-chip"} to="/news">All topics</Link>{topics.map(([key, label]) => <Link className={topic === key ? "filter-chip filter-active" : "filter-chip"} key={key} to={`/news?topic=${key}`}>{label}</Link>)}</div><small className="filter-note">Topic filters match terms in story headlines and descriptions.</small></div>
        {news.loading ? <LoadingState label="Loading stories…" /> : news.error ? <ErrorState error={news.error} /> : filteredItems.length ? <div className="story-grid">{filteredItems.map((item) => <StoryCard key={item.id} item={item} />)}</div> : <EmptyState title={activeTopic ? `No stories are tagged for ${activeTopic[1]} yet.` : "Fresh stories are on their way."} copy={activeTopic ? "Topic filters use terms in story headlines and descriptions. Browse all stories or choose another topic." : "Approved news, blog articles, press releases and publications will appear here."} />}
      </div></section>
      <CTASection title="Have a story worth sharing?" button="Get in touch" to="/contact" />
    </>
  );
}

function EventsPage() {
  const events = useCollection("event");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const datedEvents = events.items.map((item) => ({ item, date: parseEventDate(item.event_date) })).filter(({ date }) => Number.isFinite(date));
  const upcoming = datedEvents.filter(({ date }) => date >= today.getTime()).sort((left, right) => left.date - right.date).map(({ item }) => item);
  const past = datedEvents.filter(({ date }) => date < today.getTime()).sort((left, right) => right.date - left.date).map(({ item }) => item);
  const undated = events.items.filter((item) => !Number.isFinite(parseEventDate(item.event_date)));
  return (
    <>
      <Meta title="Events & dialogue" description={`Upcoming activities, past events and public-engagement updates from ${SITE_NAME}.`} />
      <PageHero eyebrow="Events & dialogue" title="Bringing people together for climate action." copy="Explore confirmed upcoming events and published reports from past dialogues. Dates and outcomes are shared when verified." photo="/cwa-media/IMG_0423.jpg" compact />
      <section className="section-space"><div className="site-container">
        {events.loading ? <LoadingState label="Loading events…" /> : events.error ? <ErrorState error={events.error} /> : <>
          <SectionTitle eyebrow="Upcoming events" title="Find your next moment to take part." copy="Dates, locations and registration details are published when confirmed." />
          {upcoming.length ? <div className="story-grid">{upcoming.map((item) => <StoryCard key={item.id} item={item} kind="event" />)}</div> : <EmptyState title="No upcoming events are currently announced." copy="Check back for confirmed events and registration information." />}
          {undated.length > 0 && <section className="event-undated"><SectionTitle eyebrow="Updates" title="Event details to be confirmed" copy="These event records do not yet have a confirmed date." /><div className="story-grid">{undated.map((item) => <StoryCard key={item.id} item={item} kind="event" />)}</div></section>}
          <section className="event-past"><SectionTitle eyebrow="Past events & reports" title="Conversations that have taken place." copy="Published event reports and past dialogue records are listed here." />{past.length ? <div className="story-grid">{past.map((item) => <StoryCard key={item.id} item={item} kind="event" />)}</div> : <EmptyState title="No past event reports are published yet." copy="Summaries and reports will appear here when they are reviewed and approved." />}</section>
        </>}
      </div></section>
      <CTASection title="Bring a climate conversation to your community." button="Start an initiative" to="/get-involved#start-initiative" />
    </>
  );
}

function EntryDetailPage({ type }) {
  const { slug } = useParams();
  const state = useCollection(type);
  const item = state.items.find((entry) => entry.slug === slug);
  if (state.loading) return <PageHero eyebrow={SITE_NAME} title="Loading…" compact />;
  if (state.error) return <main className="section-space site-container"><ErrorState error={state.error} /></main>;
  if (!item) return <Navigate to={type === "event" ? "/events" : "/news"} replace />;
  return (
    <>
      <Meta title={item.title} description={item.excerpt} />
      <PageHero eyebrow={type === "event" ? "Event" : `${SITE_NAME} story`} title={item.title} copy={item.excerpt} photo={item.image || image.youth} compact />
      <article className="section-space article-content site-container"><div className="article-meta">{type === "event" ? <><CalendarDays size={15} />{item.event_date || "Date to be announced"} <MapPin size={15} />{item.event_location || "Location to be announced"}</> : type === "project" ? <><Sprout size={15} />{SITE_NAME} project</> : <><BookOpen size={15} />{new Date(item.created_at).toLocaleDateString()}</>}</div>{item.source_url ? <><p>Originally published by Climate Watch Online.</p><a className="button button-primary" href={item.source_url} target="_blank" rel="noopener noreferrer">Read the full story on Climate Watch Online <ArrowUpRight size={16} /></a></> : <p>{item.body || item.excerpt}</p>}{type === "event" && <ButtonLink to="/contact">Ask about this event</ButtonLink>}{type === "project" && <ButtonLink to="/get-involved">Get involved</ButtonLink>}</article>
      <CTASection />
    </>
  );
}

function InquiryForm({ type, title, intro, fields, submitLabel = "Send enquiry" }) {
  const [state, setState] = useState({ status: "idle", message: "" });
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    setState({ status: "loading", message: "" });
    try {
      const response = await requestJson("/api/submissions", { method: "POST", body: JSON.stringify({ type, payload }) });
      form.reset();
      setState({ status: "success", message: response.message });
    } catch (error) {
      setState({ status: "error", message: error.message });
    }
  }
  return (
    <div className="form-panel">
      {title && <div className="form-intro"><h2>{title}</h2>{intro && <p>{intro}</p>}</div>}
      <form className="form-grid" onSubmit={submit}>
        {fields.map((field) => <FormField key={field.name} field={field} />)}
        <button className="button button-primary form-submit" type="submit" disabled={state.status === "loading"}>{state.status === "loading" ? "Sending…" : submitLabel}<ArrowRight size={16} /></button>
        {state.message && <p className={`form-message ${state.status === "error" ? "form-message-error" : "form-message-success"}`} role={state.status === "error" ? "alert" : "status"}>{state.status === "success" && <Check size={16} />}{state.message}</p>}
        <p className="form-privacy">Your information will only be used to respond to this enquiry.</p>
      </form>
    </div>
  );
}

function FormField({ field }) {
  const shared = { id: field.name, name: field.name, required: field.required !== false, maxLength: field.maxLength || 4000, placeholder: field.placeholder || "", defaultValue: field.defaultValue || "" };
  return (
    <label className={`form-field ${field.wide ? "form-field-wide" : ""}`} htmlFor={field.name}>
      <span>{field.label}{field.required === false && <small> (optional)</small>}</span>
      {field.options ? <select {...shared}><option value="" disabled>{field.placeholder || "Select an option"}</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select>
        : field.multiline ? <textarea {...shared} rows={5} />
          : <input {...shared} type={field.type || "text"} autoComplete={field.autoComplete || "off"} />}
    </label>
  );
}

const contactFields = [
  { name: "name", label: "Your name", autoComplete: "name", maxLength: 120 },
  { name: "email", label: "Email address", type: "email", autoComplete: "email", maxLength: 254 },
  { name: "subject", label: "What is this about?", wide: true, maxLength: 160 },
  { name: "message", label: "Your message", multiline: true, wide: true, maxLength: 4000 }
];
const volunteerFields = [
  { name: "name", label: "Your name", autoComplete: "name", maxLength: 120 },
  { name: "email", label: "Email address", type: "email", autoComplete: "email", maxLength: 254 },
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 40 },
  { name: "city", label: "City or community", required: false, maxLength: 120 },
  { name: "interest", label: "I'm interested in", options: ["Environmental education", "Climate advocacy", "Tree planting & restoration", "Community action", "Communications", "Other"], wide: true, maxLength: 80 },
  { name: "availability", label: "Availability", options: ["A few hours a month", "A few hours a week", "Project-based", "Let's discuss"], wide: true, maxLength: 80 }
];
const memberFields = [
  { name: "name", label: "Your name", autoComplete: "name", maxLength: 120 },
  { name: "email", label: "Email address", type: "email", autoComplete: "email", maxLength: 254 },
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 40 },
  { name: "city", label: "City or community", required: false, maxLength: 120 },
  { name: "interest", label: `What brings you to ${SITE_NAME}?`, multiline: true, wide: true, maxLength: 4000 }
];

function FormPage({ type, eyebrow, title, copy, fields, imageSrc = image.hands, formTitle, submitLabel }) {
  return (
    <>
      <Meta title={title} description={copy} />
      <PageHero eyebrow={eyebrow} title={title} copy={copy} photo={imageSrc} compact />
      <section className="section-space form-page"><div className="site-container form-page-grid"><div className="form-aside"><Eyebrow>Let's connect</Eyebrow><h2>Good things start with a conversation.</h2><p>Tell us a little about yourself and what you're interested in. A member of {SITE_NAME} will be in touch.</p><div className="form-aside-note"><ShieldCheck size={19} /><span>Your details are handled with care and used only to respond to your enquiry.</span></div><Photo src={image.youth} alt="Young people connecting through community action" /></div><InquiryForm type={type} title={formTitle} intro={copy} fields={fields} submitLabel={submitLabel} /></div></section>
    </>
  );
}

function GetInvolvedPage() {
  return (
    <>
      <Meta title="Get involved" description={`Volunteer, become a member, partner with ${SITE_NAME} or start a community climate initiative.`} />
      <PageHero eyebrow="Your place in the movement" title="There is more than one way to make a difference." copy="Bring your time, ideas, voice or support. Every contribution helps grow a culture of climate action." photo={image.hands} compact />
      <section className="section-space"><div className="site-container"><div className="involvement-grid">
        <InvolvementCard icon={Users} title="Volunteer" text="Offer your skills, time and energy to youth-led climate action." to="/volunteer" label="Become a volunteer" />
        <InvolvementCard icon={Heart} title="Become a member" text="Connect with a community that cares about climate and the future." to="/membership" label={`Join ${SITE_NAME}`} />
        <InvolvementCard icon={HandHeart} title="Partner with us" text="Explore collaborations with shared values and a lasting purpose." to="/partnerships" label="Start a conversation" />
        <InvolvementCard id="campaigns" icon={Megaphone} title="Support our campaigns" text="Help bring climate conversations and advocacy into more spaces." to="/contact?subject=campaigns" label="Support a campaign" />
      </div>
      <article className="initiative-card" id="start-initiative"><span className="initiative-icon"><Lightbulb size={24} /></span><div><Eyebrow>Have an idea?</Eyebrow><h2>Start a climate initiative.</h2><p>Have an idea for your school, neighbourhood or community? Tell us what you'd like to make happen and let's explore the next step together.</p></div><ButtonLink to="/contact?subject=initiative">Share your idea</ButtonLink></article>
      </div></section><CTASection title="Your voice belongs in this movement." button="Join our community" to="/membership" />
    </>
  );
}

function InvolvementCard({ id, icon: Icon, title, text, to, label }) {
  return <article className="involvement-card" id={id}><span className="involvement-icon"><Icon size={21} /></span><h2>{title}</h2><p>{text}</p><Link className="card-link" to={to}>{label}<ArrowRight size={15} /></Link></article>;
}

function DonationsPage() {
  return (
    <>
      <Meta title="Support climate action" description={`Ask how to support youth-led climate education and community action through ${SITE_NAME}.`} />
      <PageHero eyebrow="Support the work" title="Help young people turn climate hope into action." copy="Your support can help make space for climate learning, youth leadership and stronger community action." photo={image.restoration} compact />
      <section className="section-space"><div className="site-container donation-grid"><div className="donation-copy"><span className="donation-heart"><Heart size={20} fill="currentColor" /></span><Eyebrow>Stand with young climate leaders</Eyebrow><h2>Support should grow from trust.</h2><p>We welcome conversations with people and organisations who want to support youth-led climate action. We will share approved giving options here when a donation partner and payment process have been confirmed.</p><div className="payment-note"><ShieldCheck size={18} /><span>Online payment checkout is not yet configured. This form records your interest only; it will not collect payment details or accept funds.</span></div></div><InquiryForm type="donation" title={`Ask about supporting ${SITE_NAME}`} intro="Leave your details and our team can follow up with confirmed ways to contribute." fields={[{ name: "name", label: "Your name", autoComplete: "name", maxLength: 120 }, { name: "email", label: "Email address", type: "email", autoComplete: "email", maxLength: 254 }, { name: "amount", label: "Contribution range", options: ["I'd like to discuss", "Under GHS 500", "GHS 500–2,000", "GHS 2,000+"], wide: true, maxLength: 40 }, { name: "message", label: "Anything you'd like us to know?", multiline: true, required: false, wide: true, maxLength: 4000 }]} submitLabel="Request information" /></div></section>
      <CTASection title="Interested in a longer-term partnership?" button="Explore partnerships" to="/partnerships" />
    </>
  );
}

function PartnershipsPage() {
  const mouImages = [
    "0360","0361","0362","0363","0364","0365","0366","0367","0368","0369","0370","0371","0372","0375","0376","0378","0379","0380","0381","0382","0383","0384","0385","0386","0388","0389","0390","0393","0395","0396","0397","0399","0400","0401","0402","0403","0405","0406","0407","0408","0409","0410","0411","0412","0417","0418","0419","0421","0422","0423","0424","0425","0426","0427","0428","0429","0430","0431","0432"
  ];
  return (
    <>
      <Meta title="Partnerships" description="Climate Watch Africa partnerships and collaboration with Green Advocacy Ghana." />
      <PageHero eyebrow="Partnerships" title="Building climate action through partnership." copy="Collaborating with institutions, communities and organisations across Africa to strengthen climate communication and public participation." photo="/cwa-media/IMG_0423.jpg" />
      <section className="section-space bg-soft">
        <div className="site-container partnership-mou">
          <div className="partnership-mou-copy">
            <Eyebrow>Memorandum of Understanding</Eyebrow>
            <h2>Climate Watch Africa &amp; Green Advocacy Ghana</h2>
            <p>Climate Watch Africa has entered a Memorandum of Understanding with Green Advocacy Ghana to advance shared commitments to climate awareness, environmental advocacy, public engagement and sustainable development.</p>
          </div>
          <Photo src="/cwa-media/IMG_0423.jpg" alt="Climate Watch Africa and Green Advocacy Ghana MOU signing" />
        </div>
      </section>
      <section className="section-space">
        <div className="site-container">
          <SectionTitle eyebrow="MOU moments" title="A partnership captured in action." copy="Highlights from the Memorandum of Understanding between Green Advocacy Ghana and Climate Watch Africa." />
          <div className="mou-gallery">
            {mouImages.map((number) => (
              <figure key={number}>
                <img src={`/cwa-media/IMG_${number}.jpg`} alt={`Climate Watch Africa and Green Advocacy Ghana partnership activity — IMG ${number}`} loading="lazy" />
              </figure>
            ))}
          </div>
        </div>
      </section>
      <FormPage type="partnership" eyebrow="Work with us" title="Start a shared initiative." copy="We welcome organisations, educators, community groups and supporters who want to advance climate communication, research, media capacity and public action." formTitle="Tell us about your organisation" submitLabel="Send partnership enquiry" fields={[{ name: "name", label: "Your name", autoComplete: "name", maxLength: 120 }, { name: "email", label: "Work email", type: "email", autoComplete: "email", maxLength: 254 }, { name: "organization", label: "Organisation", autoComplete: "organization", maxLength: 180 }, { name: "role", label: "Your role", required: false, maxLength: 120 }, { name: "partnership", label: "What kind of partnership?", options: ["Program collaboration", "Funding or sponsorship", "Education and training", "Community initiative", "Media and communications", "Other"], wide: true, maxLength: 80 }, { name: "message", label: "Tell us a little more", multiline: true, wide: true, maxLength: 4000 }]} imageSrc="/cwa-media/IMG_0395.jpg" />
    </>
  );
}

function ContactPage() {
  const [search] = useSearchParams();
  const subject = search.get("subject");
  const knownSubjects = {
    initiative: "Start a climate initiative",
    campaigns: "Support a campaign",
    editorial: "Editorial or story enquiry",
    training: "Training enquiry",
    "newsletter-unsubscribe": "Request to withdraw newsletter consent",
    work: "Enquiry about our work",
    research: "Research collaboration enquiry",
    programme: "Proposed programme enquiry"
  };
  const subjectLabel = knownSubjects[subject] || (subject && subject.length <= 160 ? subject : "");
  const fields = subjectLabel ? contactFields.map((field) => field.name === "subject" ? { ...field, defaultValue: subjectLabel } : field) : contactFields;
  return <FormPage type="contact" eyebrow="Say hello" title="Let's start a conversation." copy="Questions, ideas, media enquiries or just a note of support — we'd be glad to hear from you." formTitle="Send a message" fields={fields} imageSrc={image.youth} />;
}

function LegalPage({ type }) {
  const isPrivacy = type === "privacy";
  const title = isPrivacy ? "Privacy policy" : "Terms & conditions";
  return (
    <>
      <Meta title={title} description={`${title} for the ${SITE_NAME} website.`} />
      <PageHero eyebrow="Website information" title={title} copy={`Clear information about using the ${SITE_NAME} website.`} compact />
      <section className="section-space"><div className="site-container legal-copy"><h2>{isPrivacy ? "Your information matters." : "Using this website."}</h2><p>{isPrivacy ? `When you submit a form, ${SITE_NAME} stores the details you provide so the team can respond to your enquiry. Newsletter sign-ups are stored as requests; an automated mailing service is not currently configured. Access to these records is restricted to authorised website administrators.` : `The ${SITE_NAME} website shares information about the organisation's mission, programs and climate action. Please contact us if you need permission to reuse any original content.`}</p><h3>{isPrivacy ? "Information and contact" : "Accuracy and updates"}</h3><p>{isPrivacy ? `We do not ask for sensitive personal information in our public forms. Optional Google Analytics is only loaded if it is configured and you opt in; you can change that choice through Cookie preferences in the footer. You can request withdrawal of newsletter consent or deletion of a submission by contacting ${SITE_NAME} using the contact form.` : "Program information, event details and impact figures are maintained by authorised administrators. Proposed targets are labelled and should not be treated as verified results."}</p><Link className="card-link" to="/contact">Contact {SITE_NAME} <ArrowRight size={15} /></Link></div></section>
    </>
  );
}

function NotFound() {
  return <main className="not-found"><span>404</span><h1>This path hasn't been planted yet.</h1><p>That page may have moved or isn't available.</p><ButtonLink to="/">Back to home</ButtonLink></main>;
}

function LivePage() {
  return (
    <>
      <Meta title="Watch Live" description={`Watch Climate Watch Africa's current YouTube livestream and find our latest broadcasts.`} />
      <PageHero eyebrow="Climate Watch Africa on YouTube" title="Watch us live." copy="Join the conversation when we broadcast climate stories, community voices and events." photo={image.community} compact />
      <section className="section-space bg-soft">
        <div className="site-container live-page">
          <SectionTitle eyebrow="Our YouTube channel" title="The broadcast happens here." copy="When Climate Watch Africa goes live, the current stream will appear in this player automatically. If there is no active broadcast, explore the channel and check back." />
          <div className="live-player">
            <div className="live-player-heading"><span><Youtube size={17} /> Climate Watch Africa · YouTube</span><a href={`${YOUTUBE_CHANNEL_URL}/live`} target="_blank" rel="noopener noreferrer">Open channel <ArrowUpRight size={15} /></a></div>
            <div className="live-player-frame">
              <iframe
                title="Climate Watch Africa current YouTube livestream"
                src={YOUTUBE_LIVE_EMBED_URL}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>
          <div className="live-page-actions">
            <p><strong>Not live right now?</strong> Subscribe to the channel for broadcast notifications and watch recent videos while you wait.</p>
            <div>
              <a className="button button-primary" href={`${YOUTUBE_CHANNEL_URL}?sub_confirmation=1`} target="_blank" rel="noopener noreferrer">Subscribe on YouTube <Youtube size={16} /></a>
              <a className="button button-outline" href={`${YOUTUBE_CHANNEL_URL}/videos`} target="_blank" rel="noopener noreferrer">Watch recent videos <ArrowUpRight size={15} /></a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function RouteScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (target) target.scrollIntoView({ block: "start" });
      else window.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, hash]);
  return null;
}

function PublicSite({ settings, settingsError }) {
  return (
    <>
    <Analytics />
    <SiteLayout settings={settings} settingsError={settingsError}>
      <RouteScrollManager />
      <Routes>
        <Route path="/" element={<HomePage settings={settings} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/mission" element={<MissionPage />} />
        <Route path="/work" element={<OurWorkPage />} />
        <Route path="/work/:slug" element={<WorkAreaPage />} />
        <Route path="/programs" element={<ProgramsPage />} />
        <Route path="/programs/:slug" element={<Navigate to="/programs" replace />} />
        <Route path="/academy" element={<AcademyPage />} />
        <Route path="/research" element={<ResearchPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:slug" element={<EntryDetailPage type="project" />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:slug" element={<EntryDetailPage type="article" />} />
        <Route path="/live" element={<LivePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:slug" element={<EntryDetailPage type="event" />} />
        <Route path="/get-involved" element={<GetInvolvedPage />} />
        <Route path="/volunteer" element={<FormPage type="volunteer" eyebrow={`Volunteer with ${SITE_NAME}`} title="Your time can help something grow." copy="Bring your skills, curiosity and energy to youth-led climate action. Tell us what you're interested in and we'll be in touch." formTitle="Volunteer registration" submitLabel="Send volunteer application" fields={volunteerFields} />} />
        <Route path="/membership" element={<FormPage type="membership" eyebrow="Join the community" title="Be part of a greener tomorrow." copy="Connect with people who believe in climate education, youth leadership and community action." formTitle="Membership registration" submitLabel="Request membership" fields={memberFields} />} />
        <Route path="/partnerships" element={<PartnershipsPage />} />
        <Route path="/donations" element={<DonationsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </SiteLayout>
    <AnalyticsConsent />
    </>
  );
}

export default function App() {
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");
  useEffect(() => {
    let active = true;
    requestJson("/api/public/settings")
      .then((value) => { if (active) { setSettings(value); setSettingsError(""); } })
      .catch((error) => { if (active) setSettingsError(`Site settings could not be loaded: ${error.message}`); });
    return () => { active = false; };
  }, []);
  return isAdmin
    ? <Suspense fallback={<main className="admin-loading"><span className="loading-dot" />Loading admin workspace…</main>}><AdminApp /></Suspense>
    : <PublicSite settings={settings} settingsError={settingsError} />;
}
