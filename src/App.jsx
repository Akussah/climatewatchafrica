import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, Clock3, Heart,
  Leaf, MapPin, Megaphone, MoveUpRight, Sprout, TreePine, Users, HandHeart,
  BookOpen, Lightbulb, ShieldCheck, Globe2, MessageCircle, Target, Recycle, Youtube
} from "lucide-react";
import { SiteLayout } from "./SiteChrome.jsx";
import { pageContent, programDetails, SITE_NAME, YOUTUBE_CHANNEL_URL, YOUTUBE_LIVE_EMBED_URL } from "./data.js";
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
const iconBySlug = {
  "environmental-education": BookOpen,
  "climate-advocacy": Megaphone,
  "tree-planting-restoration": TreePine,
  "youth-empowerment": Users,
  "community-sustainability": Recycle,
  "green-innovation": Lightbulb
};
const impactDefaults = [
  { value: 10000, suffix: "+", label: "Youth reached", confirmed: false },
  { value: 1000000, suffix: "+", label: "Trees for tomorrow", confirmed: false },
  { value: 50, suffix: "+", label: "Climate projects", confirmed: false },
  { value: 100, suffix: "+", label: "Active volunteers", confirmed: false }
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

function Photo({ src, alt, className = "", position }) {
  return <div className={`photo-frame ${className}`}><img src={src} alt={alt} loading="lazy" style={position ? { objectPosition: position } : undefined} /></div>;
}

function PageHero({ eyebrow, title, copy, photo = image.landscape, compact = false }) {
  return (
    <section className={`page-hero${compact ? " page-hero-compact" : ""}`}>
      <img className="page-hero-image" src={photo} alt="" fetchPriority="high" />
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

function ProgramCard({ item, index = 0 }) {
  const slug = item.slug || "";
  const Icon = iconBySlug[slug] || Sprout;
  const fallbackImages = [image.learning, image.advocacy, image.restoration, image.youth, image.community, image.landscape];
  return (
    <article className="program-card" id={slug}>
      <Link to={`/programs/${slug}`} className="program-image" aria-label={`Learn about ${item.title}`}>
        <img src={item.image || fallbackImages[index % fallbackImages.length]} alt={`Illustrative image for ${item.title}`} loading="lazy" />
        <span className="program-card-icon"><Icon size={20} /></span>
      </Link>
      <div className="program-card-body"><span className="card-overline">Climate action</span><h3><Link to={`/programs/${slug}`}>{item.title}</Link></h3><p>{item.excerpt}</p><Link className="card-link" to={`/programs/${slug}`}>Explore program <ArrowRight size={15} /></Link></div>
    </article>
  );
}

function StoryCard({ item, kind = "article" }) {
  const date = item.event_date || item.created_at;
  const dateLabel = date ? new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  const externalUrl = kind === "article" ? item.source_url : "";
  const href = externalUrl || (kind === "event" ? `/events/${item.slug}` : kind === "project" ? `/projects/${item.slug}` : `/news/${item.slug}`);
  const StoryLink = externalUrl ? "a" : Link;
  const linkProps = externalUrl ? { href, target: "_blank", rel: "noopener noreferrer" } : { to: href };
  return (
    <article className="story-card">
      <StoryLink className="story-image" {...linkProps}>{item.image ? <img src={item.image} alt={`Photo accompanying ${item.title}`} loading="lazy" /> : externalUrl ? <span className="story-image-placeholder"><Leaf size={30} aria-hidden="true" /></span> : <img src={image.youth} alt={`Illustrative image for ${item.title}`} loading="lazy" />}
        {kind === "event" && <span className="story-image-date"><CalendarDays size={14} />{dateLabel || "Date to be announced"}</span>}
      </StoryLink>
      <div className="story-body">
        <div className="story-meta">{kind === "event" ? <><MapPin size={13} />{item.event_location || "Location to be announced"}</> : kind === "project" ? <><MapPin size={13} />{item.event_location || "Climate Watch Africa project"}</> : externalUrl ? <><BookOpen size={13} />Climate Watch Online · {dateLabel}</> : <><BookOpen size={13} />{dateLabel || "Climate Watch Africa update"}</>}</div>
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
  return <div className="story-grid">{items.slice(0, limit).map((item) => <StoryCard key={item.id} item={item} kind={type} />)}</div>;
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
      {!item.confirmed && <span className="target-label">PROPOSED TARGET</span>}
      {item.confirmed && <span className="target-label target-confirmed">REPORTED IMPACT</span>}
      <strong>{value}{item.suffix || "+"}</strong><span>{item.label}</span>
    </div>
  );
}

function ImpactStrip({ settings }) {
  const impacts = settings?.impacts?.length ? settings.impacts : impactDefaults;
  return (
    <section className="impact-section" aria-label="Climate Watch Africa impact figures">
      <div className="wave-divider" aria-hidden="true"><svg viewBox="0 0 1440 96" preserveAspectRatio="none"><path d="M0 37C217 92 348 86 570 49c218-36 393-42 602-11 110 16 195 36 268 32V96H0Z" fill="currentColor" /></svg></div>
      <div className="site-container impact-inner">
        <div className="impact-heading"><Eyebrow>Our ambition</Eyebrow><h2>Small actions.<br />A powerful movement.</h2><p>We believe local action can grow into lasting change.</p></div>
        <div className="impact-stats">{impacts.map((item) => <ImpactCounter key={item.label} item={item} />)}</div>
        {impacts.some((item) => !item.confirmed) && <p className="impact-disclaimer">Illustrative targets supplied for planning only — not verified organisational statistics. Figures remain labelled as proposed targets until confirmed by an administrator.</p>}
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
  const programs = useCollection("program");
  const home = settings?.home || {
    heroEyebrow: "Independent African climate journalism",
    headline: "Evidence for action.",
    headlineHighlight: "Africa at the centre.",
    heroDescription: "Advancing climate accountability, environmental justice and informed public participation through credible journalism, knowledge, training and partnerships.",
    handwritten: "African voices. Sustainable solutions.",
    aboutTitle: "Independent journalism for a climate-resilient Africa.",
    aboutDescription: "Climate Watch Africa is an independent African climate media, journalism, storytelling, research and public engagement organisation.",
    heroImage: ""
  };
  return (
    <>
      <Meta title="Evidence for action" description="Climate Watch Africa advances climate accountability, environmental justice and informed public participation through credible African journalism, research and engagement." />
      <section className="home-hero">
        <img className="home-hero-photo" src={home.heroImage || "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=2200&q=88"} alt="Young volunteers working together outdoors" fetchPriority="high" />
        <div className="home-hero-shade" />
        <div className="site-container home-hero-content">
          <div className="home-copy">
            <Eyebrow light>{home.heroEyebrow}</Eyebrow>
            <h1>{home.headline} <em>{home.headlineHighlight}</em></h1>
            <p>{home.heroDescription}</p>
            <div className="hero-buttons"><ButtonLink to="/get-involved">Get involved</ButtonLink><Link className="button button-glass" to="/about">Learn more <ArrowRight size={16} /></Link></div>
          </div>
          <div className="hero-handwritten"><span className="handwritten-mark">✳</span><span>{home.handwritten}</span><svg viewBox="0 0 118 18" aria-hidden="true"><path d="M2 12C26 4 52 4 78 9c14 3 26 3 38-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></div>
          <div className="hero-scroll"><span /> Rooted in community. Growing through action.</div>
        </div>
      </section>
      <ImpactStrip settings={settings} />
      <section className="section-space about-home" id="about">
        <div className="site-container about-home-grid">
          <div className="about-photo-stack">
            <Photo src={image.youth} alt="Young people gathered to share ideas" className="about-main-photo" />
            <div className="photo-caption"><span><Leaf size={15} /></span><div><strong>Young people at the centre</strong><small>Climate action starts with us.</small></div></div>
            <span className="photo-decoration" aria-hidden="true">GROW<br />TOGETHER</span>
          </div>
          <div className="about-home-copy">
            <SectionTitle eyebrow="Who we are" title={home.aboutTitle} copy={home.aboutDescription} />
            <p className="body-copy">We bring people together to learn, speak up and explore practical ways to care for our environment. Our work is grounded in youth empowerment, community collaboration and the belief that every voice can help shape a more sustainable future.</p>
            <div className="values-row">
              <span><Leaf size={16} />Climate action</span><span><Users size={16} />Youth leadership</span><span><Sprout size={16} />Sustainable solutions</span>
            </div>
            <ButtonLink to="/mission" outline>Explore our mission</ButtonLink>
          </div>
        </div>
      </section>
      <section className="section-space programs-home">
        <div className="site-container">
          <div className="section-head-row">
            <SectionTitle eyebrow="What we do" title="From climate learning to local action." copy="Explore the ways we create space for young people and communities to shape a greener future." />
            <Link className="arrow-link" to="/programs">All our programs <ArrowUpRight size={15} /></Link>
          </div>
          {programs.loading ? <LoadingState label="Loading programs…" /> : programs.error ? <ErrorState error={programs.error} /> :
            <div className="program-grid">{programs.items.slice(0, 4).map((item, index) => <ProgramCard key={item.id} item={item} index={index} />)}</div>}
        </div>
      </section>
      <section className="section-space event-section">
        <div className="site-container">
          <div className="section-head-row"><SectionTitle eyebrow="Come along" title="Meet us where change is happening." copy="Workshops, conversations and community gatherings are a chance to learn together and turn ideas into action." /><Link className="arrow-link" to="/events">View all events <ArrowUpRight size={15} /></Link></div>
          <StoryGrid type="event" emptyTitle="The next gathering is taking shape." emptyCopy="No events have been announced yet. Check back here for upcoming activities, dates and registration details." />
        </div>
      </section>
      <section className="section-space news-section">
        <div className="site-container">
          <div className="section-head-row"><SectionTitle eyebrow="From the field" title="Stories that move us forward." copy="Reflections, ideas and updates from people working towards a greener tomorrow." /><Link className="arrow-link" to="/news">More stories <ArrowUpRight size={15} /></Link></div>
          <StoryGrid type="article" emptyTitle="Our first stories are on their way." emptyCopy="News and articles will appear here once they are reviewed and published by the Climate Watch Africa team." />
        </div>
      </section>
      <CTASection title="Get involved today!" copy="Volunteer. Partner. Share an idea. Help make climate action part of everyday life." button="Join us" />
    </>
  );
}

function AboutPage() {
  const blocks = [
    ["who-we-are", "Who We Are", "Climate Watch Africa is an independent African climate media, journalism, storytelling, research and public engagement organisation advancing climate accountability, environmental justice, informed public participation and sustainable development."],
    ["vision", "Our Vision", "A just, sustainable and climate-resilient Africa informed by credible journalism, empowered communities, accountable institutions and inclusive climate action."],
    ["mission", "Our Mission", "To advance climate awareness, environmental accountability and public participation across Africa through independent journalism, research, storytelling, media capacity development, community engagement and strategic partnerships."],
    ["purpose", "Institutional Purpose", "Climate Watch Africa bridges climate information, environmental accountability, public understanding, community participation and policy action by placing African voices, evidence and solutions at the centre of climate communication and engagement."],
    ["values", "Our Core Values", "Editorial independence; integrity and accountability; environmental justice; inclusion and equity; evidence-based journalism; African perspectives and solutions; collaboration; innovation; and public interest."],
    ["history", "Our History", "Our story is shaped by the growing determination of young people to be heard and to take part in building the future they want. Climate Watch Africa's founding story and milestones have not yet been provided for publication."],
    ["team", "Our Team", "Climate Watch Africa brings together journalists, researchers, communicators and partners committed to credible reporting and public-interest climate action. Team names and biographies will be added when confirmed."],
    ["leadership", "Board & Leadership", "Good leadership means listening, learning and being accountable to the communities we serve. Board and leadership details will be shared when confirmed by the organisation."],
    ["partners", "Partners & Supporters", "Climate Watch Africa partners with organisations committed to independent climate journalism, environmental accountability and public participation. Our Memorandum of Understanding with Green Advocacy Ghana advances a shared approach to climate communication and sustainable development."]
  ];
  return (
    <>
      <Meta title="About us" description={pageContent.about.summary} />
      <PageHero eyebrow={`About ${SITE_NAME}`} title={pageContent.about.title} copy={pageContent.about.summary} photo={pageContent.about.image} />
      <section className="section-space about-detail"><div className="site-container about-detail-grid"><Photo src={image.youth} alt="Young people taking part in a community conversation" /><div><Eyebrow>Our approach</Eyebrow><h2>Listen locally.<br />Report credibly.<br /><span>Act for justice.</span></h2><p>We connect climate information, journalism, research and public engagement. Our work honours African evidence and lived experience while advancing accountability, inclusion and sustainable development.</p><ButtonLink to="/mission">Discover our mission</ButtonLink></div></div></section>
      <section className="section-space bg-soft"><div className="site-container anchored-content">{blocks.map(([id, title, text], index) => <article id={id} className="about-anchor-card" key={id}><span className="anchor-index">0{index + 1}</span><div><h2>{title}</h2><p>{text}</p></div><ChevronRight size={18} /></article>)}</div></section>
      <CTASection />
    </>
  );
}

function MissionPage() {
  const pillars = [
    [BookOpen, "Independent journalism", "Produce credible news, investigations, features and evidence-based storytelling."],
    [Users, "Media capacity development", "Train, mentor and equip journalists and climate communicators through the Climate Academy."],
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

function ProgramsPage() {
  const programs = useCollection("program");
  return (
    <>
      <Meta title="Our programs" description="Explore Climate Watch Africa programs in environmental education, climate advocacy, restoration, youth empowerment, community sustainability and green innovation." />
      <PageHero eyebrow="Learning into action" title="Programs that grow leadership and possibility." copy="Explore the areas where Climate Watch Africa brings young people and communities together for environmental education and practical climate action." photo={image.landscape} compact />
      <section className="section-space"><div className="site-container"><SectionTitle eyebrow="Our programs" title="A connected approach to climate action." copy="Each program creates opportunities to learn, lead and take part in building a more sustainable future." />{programs.loading ? <LoadingState label="Loading programs…" /> : programs.error ? <ErrorState error={programs.error} /> : programs.items.length ? <div className="program-grid program-grid-large">{programs.items.map((item, i) => <ProgramCard key={item.id} item={item} index={i} />)}</div> : <EmptyState title="Programs are being updated." copy="Check back soon for the latest Climate Watch Africa programs." />}</div></section>
      <CTASection title="Have an idea for your community?" copy="Let's explore what climate action could look like where you are." button="Share your idea" to="/get-involved#start-initiative" />
    </>
  );
}

function ProgramDetailPage() {
  const { slug } = useParams();
  const programs = useCollection("program");
  const item = programs.items.find((program) => program.slug === slug);
  const detail = programDetails[slug];
  if (programs.loading) return <PageHero eyebrow={`${SITE_NAME} programs`} title="Loading program…" compact />;
  if (programs.error) return <main className="section-space site-container"><ErrorState error={programs.error} /></main>;
  if (!item) return <Navigate to="/programs" replace />;
  return (
    <>
      <Meta title={item.title} description={item.excerpt} />
      <PageHero eyebrow={`${SITE_NAME} program`} title={item.title} copy={item.excerpt} photo={item.image || detail?.image || image.landscape} compact />
      <section className="section-space"><div className="site-container detail-content-grid"><div><Eyebrow>Why this matters</Eyebrow><h2>{item.title} starts with people.</h2><p>{item.body || detail?.body || item.excerpt}</p><ButtonLink to="/volunteer">Get involved</ButtonLink></div><Photo src={item.image || detail?.image || image.landscape} alt={`Illustrative image for ${item.title}`} /></div></section>
      <CTASection title="Help bring this work to life." button="Volunteer with us" to="/volunteer" />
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
          <section id="impact"><Eyebrow>Our impact</Eyebrow><h2>Honest reporting matters.</h2><p>Impact figures on this site are clearly marked as proposed targets until confirmed. Verified reporting will include context and learning, not just numbers.</p><Link className="card-link" to="/contact">Ask us about our approach <ArrowRight size={15} /></Link></section>
          <section id="stories"><Eyebrow>Success stories</Eyebrow><h2>People make change possible.</h2><p>Community stories and project reflections will be published here once reviewed and approved.</p></section>
          <section id="gallery" className="project-gallery"><Eyebrow>Media gallery</Eyebrow><h2>Moments from the movement.</h2><p>Images from published Climate Watch Africa projects appear here.</p>{projects.loading ? <LoadingState label="Loading the gallery…" /> : projects.error ? <ErrorState error={projects.error} /> : projects.items.filter((item) => item.image).length ? <div className="mini-gallery">{projects.items.filter((item) => item.image).map((item) => <Link key={item.id} to={`/projects/${item.slug}`} aria-label={`View ${item.title}`}><img src={item.image} alt={item.title} loading="lazy" /><span>{item.title}<ArrowUpRight size={13} /></span></Link>)}</div> : <EmptyState title="The gallery is growing." copy="Images will be added as project stories are published." />}</section>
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
  const news = useCollection("article", category);
  const title = category === "blog" ? "Ideas and perspectives" : category === "press" ? "Statements & press releases" : category === "publication" ? "Reports & publications" : `Stories from ${SITE_NAME}`;
  return (
    <>
      <Meta title={title} description={`Read climate action stories, reflections and updates from ${SITE_NAME}.`} />
      <PageHero eyebrow="News & blog" title={title} copy="Ideas, reflections and updates from people working towards a greener tomorrow." photo={image.youth} compact />
      <section className="section-space"><div className="site-container"><div className="news-filter-row"><Link className={!category ? "filter-chip filter-active" : "filter-chip"} to="/news">All stories</Link><Link className={category === "blog" ? "filter-chip filter-active" : "filter-chip"} to="/news?type=blog">Blog</Link><Link className={category === "press" ? "filter-chip filter-active" : "filter-chip"} to="/news?type=press">Press releases</Link><Link className={category === "publication" ? "filter-chip filter-active" : "filter-chip"} to="/news?type=publication">Publications</Link></div>{news.loading ? <LoadingState label="Loading stories…" /> : news.error ? <ErrorState error={news.error} /> : news.items.length ? <div className="story-grid">{news.items.map((item) => <StoryCard key={item.id} item={item} />)}</div> : <EmptyState title="Fresh stories are on their way." copy="Approved news, blog articles, press releases and publications will appear here." />}</div></section>
      <CTASection title="Have a story worth sharing?" button="Get in touch" to="/contact" />
    </>
  );
}

function EventsPage() {
  const events = useCollection("event");
  return (
    <>
      <Meta title="Events & activities" description={`Join ${SITE_NAME} workshops, community gatherings and youth-led climate activities.`} />
      <PageHero eyebrow="Events & activities" title="Make room for ideas to take root." copy="Gather, learn and connect with others who care about a greener, more resilient future." photo={image.community} compact />
      <section className="section-space"><div className="site-container"><SectionTitle eyebrow="Upcoming" title="Find your next moment to take part." copy={`Explore upcoming ${SITE_NAME} activities and opportunities to connect.`} />{events.loading ? <LoadingState label="Loading events…" /> : events.error ? <ErrorState error={events.error} /> : events.items.length ? <div className="story-grid">{events.items.map((item) => <StoryCard key={item.id} item={item} kind="event" />)}</div> : <EmptyState title="No upcoming events just yet." copy="New events will be announced here when dates and locations are confirmed. Sign up for updates so you don't miss out." />}</div></section>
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
  const subjectLabel = subject === "initiative" ? "Start a climate initiative" : subject === "campaigns" ? "Support a campaign" : "";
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
      <section className="section-space"><div className="site-container legal-copy"><h2>{isPrivacy ? "Your information matters." : "Using this website."}</h2><p>{isPrivacy ? `When you submit a form, ${SITE_NAME} stores the details you provide so the team can respond to your enquiry. Newsletter sign-ups are stored as contact requests. Access to these records is restricted to authorised website administrators.` : `The ${SITE_NAME} website shares information about the organisation's mission, programs and climate action. Please contact us if you need permission to reuse any original content.`}</p><h3>{isPrivacy ? "Information and contact" : "Accuracy and updates"}</h3><p>{isPrivacy ? `We do not ask for sensitive personal information in our public forms. Optional Google Analytics is only loaded if it is configured and you opt in; you can change that choice through Cookie preferences in the footer. If you have a question about a submission or would like it removed, please contact ${SITE_NAME} using the contact form.` : "Program information, event details and impact figures are maintained by authorised administrators. Proposed targets are labelled and should not be treated as verified results."}</p><Link className="card-link" to="/contact">Contact {SITE_NAME} <ArrowRight size={15} /></Link></div></section>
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

function PublicSite({ settings, settingsError }) {
  return (
    <>
    <Analytics />
    <SiteLayout settings={settings} settingsError={settingsError}>
      <Routes>
        <Route path="/" element={<HomePage settings={settings} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/mission" element={<MissionPage />} />
        <Route path="/programs" element={<ProgramsPage />} />
        <Route path="/programs/:slug" element={<ProgramDetailPage />} />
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
