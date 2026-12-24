import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, CircleCheck,
  Clock3, FilePlus2, FileText, ImagePlus, LayoutDashboard, LogOut, MessageSquare,
  Pencil, Settings, Shield, Sparkles, Trash2, Upload, Users, X
} from "lucide-react";
import { SITE_NAME } from "./data.js";

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => null);
  if (response.status === 401 && (url === "/api/auth/me" || url === "/api/auth/logout" || url.startsWith("/api/admin/"))) {
    window.dispatchEvent(new Event("climate-watch:admin-session-expired"));
  }
  if (!response.ok) {
    const message = data && typeof data.error === "string" ? data.error : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  if (data === null) {
    throw new Error("The admin API returned an invalid response. Check that the deployed server is routing /api requests.");
  }
  return data;
}

const blankItem = () => ({
  id: "",
  type: "article",
  category: "news",
  title: "",
  slug: "",
  excerpt: "",
  body: "",
  image: "",
  event_date: "",
  event_location: "",
  published: false,
  featured: false
});
const slugify = (text) => text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function AdminLogin({ onLogin, message }) {
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form).entries());
    setBusy(true);
    setFormError("");
    try {
      await onLogin(fields);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="admin-login-page">
      <Link to="/" className="admin-back-link"><ArrowLeft size={15} /> Back to {SITE_NAME}</Link>
      <div className="admin-login-card">
        <span className="admin-login-icon"><Shield size={23} /></span>
        <p className="admin-kicker">CLIMATE WATCH · CONTENT MANAGEMENT</p>
        <h1>Welcome back.</h1>
        <p>Sign in with an authorised administrator or editor account.</p>
        <form className="admin-login-form" onSubmit={submit}>
          <label>Email address<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={200} /></label>
          {(formError || message) && <div className="admin-alert" role="alert">{formError || message}</div>}
          <button type="submit" className="button button-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<ArrowRight size={16} /></button>
        </form>
        <small className="admin-login-footnote">Admin access is configured on the server. It is not created by this page.</small>
      </div>
    </main>
  );
}

function AdminContent({ data, onRefresh }) {
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const filtered = data.content.filter((item) => filter === "all" || item.type === filter);

  function startCreate(type = "article") {
    setError("");
    setNotice("");
    setEditing({ ...blankItem(), type, category: type === "article" ? "news" : "" });
  }
  function changeField(name, value) {
    setEditing((current) => ({ ...current, [name]: value }));
  }
  async function save(event) {
    event.preventDefault();
    const value = { ...editing, slug: editing.slug || slugify(editing.title) };
    if (!value.slug) return setError("Add a title to create a URL slug.");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(value.id ? `/api/admin/content/${value.id}` : "/api/admin/content", {
        method: value.id ? "PUT" : "POST",
        body: JSON.stringify(value)
      });
      setEditing(null);
      setNotice("Content saved.");
      await onRefresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}”? This cannot be undone.`)) return;
    setError("");
    setNotice("");
    try {
      await api(`/api/admin/content/${item.id}`, { method: "DELETE" });
      setNotice("Content deleted.");
      if (editing?.id === item.id) setEditing(null);
      await onRefresh();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }
  async function uploadImage(file) {
    if (!file) return;
    const data = new FormData();
    data.append("image", file);
    setUploading(true);
    setError("");
    try {
      const result = await api("/api/admin/upload", { method: "POST", body: data });
      changeField("image", result.url);
      setNotice("Image uploaded.");
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="admin-content-view">
      <div className="admin-view-head"><div><p className="admin-kicker">PUBLISHING</p><h1>Content</h1><p>Create, update and publish programs, projects, stories and events.</p></div><button className="button button-primary" onClick={() => startCreate()}><FilePlus2 size={16} /> New content</button></div>
      {(error || notice) && <div className={error ? "admin-alert" : "admin-success"} role={error ? "alert" : "status"}>{error || notice}</div>}
      <div className="admin-toolbar"><label>Filter content<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All content</option><option value="program">Programs</option><option value="project">Projects</option><option value="article">News &amp; articles</option><option value="event">Events</option></select></label><span>{filtered.length} item{filtered.length === 1 ? "" : "s"}</span></div>
      <div className="admin-item-list">
        {filtered.map((item) => <article className="admin-item-row" key={item.id}>
          <div className="admin-item-image">{item.image ? <img src={item.image} alt="" /> : <FileText size={19} />}</div>
          <div className="admin-item-copy"><span>{item.type}{item.category ? ` · ${item.category}` : ""} · {item.published ? "Published" : "Draft"}</span><strong>{item.title}</strong><small>/{item.type === "program" ? "programs" : item.type === "event" ? "events" : item.type === "project" ? "projects" : "news"}/{item.slug}</small></div>
          <div className="admin-item-actions"><button title={`Edit ${item.title}`} aria-label={`Edit ${item.title}`} onClick={() => { setError(""); setEditing({ ...item }); }}><Pencil size={16} /></button><button className="danger-icon" title={`Delete ${item.title}`} aria-label={`Delete ${item.title}`} onClick={() => remove(item)}><Trash2 size={16} /></button></div>
        </article>)}
        {!filtered.length && <div className="admin-empty">No content matches this filter.</div>}
      </div>
      {editing && <div className="admin-editor-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
        <form className="admin-editor" onSubmit={save}>
          <div className="admin-editor-head"><div><p className="admin-kicker">{editing.id ? "EDIT CONTENT" : "NEW CONTENT"}</p><h2>{editing.id ? "Update content" : "Create content"}</h2></div><button type="button" className="admin-icon-button" onClick={() => setEditing(null)} aria-label="Close editor"><X size={20} /></button></div>
          <div className="admin-editor-scroll">
            <div className="admin-form-grid">
              <label>Content type<select value={editing.type} onChange={(event) => changeField("type", event.target.value)}><option value="program">Program</option><option value="project">Project</option><option value="article">News / article</option><option value="event">Event</option></select></label>
              {editing.type === "article" && <label>Article category<select value={editing.category || "news"} onChange={(event) => changeField("category", event.target.value)}><option value="news">News</option><option value="blog">Blog article</option><option value="press">Press release</option><option value="publication">Publication / report</option></select></label>}
              <label className="admin-wide">Title<input required maxLength={180} value={editing.title} onChange={(event) => { const title = event.target.value; setEditing((current) => ({ ...current, title, slug: current.id ? current.slug : current.slug ? current.slug : slugify(title) })); }} /></label>
              <label className="admin-wide">URL slug<input required maxLength={180} value={editing.slug} onChange={(event) => changeField("slug", slugify(event.target.value))} /><small>Lowercase letters, numbers and dashes.</small></label>
              <label className="admin-wide">Short description<textarea rows="2" maxLength={800} value={editing.excerpt} onChange={(event) => changeField("excerpt", event.target.value)} /></label>
              <label className="admin-wide">Full text<textarea rows="7" maxLength={12000} value={editing.body} onChange={(event) => changeField("body", event.target.value)} /></label>
              <label className="admin-wide">Image URL<input value={editing.image} placeholder="Upload an image or use an https image URL" onChange={(event) => changeField("image", event.target.value)} /></label>
              <label className="upload-field admin-wide"><span><ImagePlus size={16} />{uploading ? "Uploading…" : "Upload image (JPEG, PNG, WebP or GIF, up to 8 MB)"}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(event) => uploadImage(event.target.files?.[0])} /></label>
              {editing.type === "event" && <label>Event date<input type="datetime-local" value={editing.event_date ? editing.event_date.slice(0, 16) : ""} onChange={(event) => changeField("event_date", event.target.value ? new Date(event.target.value).toISOString() : "")} /></label>}
              {(editing.type === "event" || editing.type === "project") && <label>{editing.type === "event" ? "Event location" : "Project location"}<input maxLength={180} value={editing.event_location} onChange={(event) => changeField("event_location", event.target.value)} /></label>}
              <label className="check-label"><input type="checkbox" checked={editing.published} onChange={(event) => changeField("published", event.target.checked)} /> Publish this item</label>
              <label className="check-label"><input type="checkbox" checked={editing.featured} onChange={(event) => changeField("featured", event.target.checked)} /> Feature this item</label>
            </div>
            {error && <div className="admin-alert" role="alert">{error}</div>}
          </div>
          <div className="admin-editor-footer"><button type="button" className="button button-outline" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="button button-primary" disabled={busy || uploading}>{busy ? "Saving…" : "Save content"}<Check size={16} /></button></div>
        </form>
      </div>}
    </div>
  );
}

function AdminSubmissions({ data, onRefresh }) {
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const submissions = data.submissions.filter((item) => filter === "all" || item.type === filter);
  async function changeStatus(id, status) {
    setError("");
    try {
      await api(`/api/admin/submissions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await onRefresh();
    } catch (statusError) {
      setError(statusError.message);
    }
  }
  return (
    <div>
      <div className="admin-view-head"><div><p className="admin-kicker">INBOX</p><h1>Applications &amp; enquiries</h1><p>Review incoming messages, volunteer and membership applications, and partner enquiries.</p></div></div>
      {error && <div className="admin-alert" role="alert">{error}</div>}
      <div className="admin-toolbar"><label>Filter requests<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All requests</option><option value="contact">Contact</option><option value="volunteer">Volunteer</option><option value="membership">Membership</option><option value="partnership">Partnership</option><option value="donation">Donation interest</option><option value="newsletter">Newsletter</option></select></label><span>{submissions.length} request{submissions.length === 1 ? "" : "s"}</span></div>
      <div className="submission-list">
        {submissions.map((item) => <details className="submission-card" key={item.id}>
          <summary><span className={`submission-status status-${item.status}`}>{item.status}</span><span className="submission-kind">{item.type}</span><strong>{item.payload.name || item.payload.email}</strong><span className="submission-date">{new Date(item.created_at).toLocaleString()}</span><ChevronDown size={16} /></summary>
          <div className="submission-details">
            {Object.entries(item.payload).map(([key, value]) => <div key={key}><strong>{key.replace(/_/g, " ")}</strong><p>{value}</p></div>)}
            <label>Review status<select value={item.status} onChange={(event) => changeStatus(item.id, event.target.value)}><option value="new">New</option><option value="reviewing">Reviewing</option><option value="closed">Closed</option></select></label>
          </div>
        </details>)}
        {!submissions.length && <div className="admin-empty">No enquiries received yet.</div>}
      </div>
    </div>
  );
}

function AdminSettings({ data, onRefresh, isAdmin }) {
  const [settings, setSettings] = useState(data.settings);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  useEffect(() => setSettings(data.settings), [data.settings]);
  function setNested(group, key, value) {
    setSettings((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
  }
  function setImpact(index, key, value) {
    setSettings((current) => ({ ...current, impacts: current.impacts.map((item, i) => i === index ? { ...item, [key]: value } : item) }));
  }
  async function uploadHero(file) {
    if (!file) return;
    const formData = new FormData();
    formData.append("image", file);
    setUploadingHero(true);
    setError("");
    try {
      const result = await api("/api/admin/upload", { method: "POST", body: formData });
      setNested("home", "heroImage", result.url);
      setNotice("Homepage image uploaded. Save settings to publish it.");
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploadingHero(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(settings) });
      setSettings(result);
      setNotice("Website settings saved.");
      await onRefresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-settings-view">
      <div className="admin-view-head"><div><p className="admin-kicker">SITE-WIDE DETAILS</p><h1>Website settings</h1><p>Manage public contact details, social profiles and the status of impact figures.</p></div></div>
      {error && <div className="admin-alert" role="alert">{error}</div>}{notice && <div className="admin-success" role="status">{notice}</div>}
      {!isAdmin && <div className="admin-alert">Only administrators can update site-wide settings.</div>}
      <form className="settings-form" onSubmit={save}>
        <section className="settings-card"><h2>Homepage content</h2><p>Update the hero message, introduction and supporting image.</p><div className="admin-form-grid">
          <label>Hero eyebrow<input maxLength={100} value={settings.home.heroEyebrow} onChange={(event) => setNested("home", "heroEyebrow", event.target.value)} /></label>
          <label>Handwritten supporting message<input maxLength={120} value={settings.home.handwritten} onChange={(event) => setNested("home", "handwritten", event.target.value)} /></label>
          <label>Headline<input maxLength={100} value={settings.home.headline} onChange={(event) => setNested("home", "headline", event.target.value)} /></label>
          <label>Highlighted headline<input maxLength={100} value={settings.home.headlineHighlight} onChange={(event) => setNested("home", "headlineHighlight", event.target.value)} /></label>
          <label className="admin-wide">Hero description<textarea rows="3" maxLength={500} value={settings.home.heroDescription} onChange={(event) => setNested("home", "heroDescription", event.target.value)} /></label>
          <label>About section title<input maxLength={120} value={settings.home.aboutTitle} onChange={(event) => setNested("home", "aboutTitle", event.target.value)} /></label>
          <label className="admin-wide">About section description<textarea rows="3" maxLength={700} value={settings.home.aboutDescription} onChange={(event) => setNested("home", "aboutDescription", event.target.value)} /></label>
          <label className="admin-wide">Homepage hero image URL<input value={settings.home.heroImage} placeholder="Upload an image or use an https Unsplash URL" onChange={(event) => setNested("home", "heroImage", event.target.value)} /></label>
          <label className="upload-field admin-wide"><span><ImagePlus size={16} />{uploadingHero ? "Uploading…" : "Upload homepage image (JPEG, PNG, WebP or GIF, up to 8 MB)"}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploadingHero} onChange={(event) => uploadHero(event.target.files?.[0])} /></label>
        </div></section>
        <section className="settings-card"><h2>Contact information</h2><p>Only enter details approved for public display.</p><div className="admin-form-grid">
          <label>Email address<input type="email" value={settings.contact.email} onChange={(event) => setNested("contact", "email", event.target.value)} /></label>
          <label>Phone<input value={settings.contact.phone} onChange={(event) => setNested("contact", "phone", event.target.value)} /></label>
          <label className="admin-wide">Location or postal address<input value={settings.contact.location} onChange={(event) => setNested("contact", "location", event.target.value)} /></label>
        </div></section>
        <section className="settings-card"><h2>Social media profiles</h2><p>Paste a public profile link. The corresponding header and footer icon will link to it.</p><div className="admin-form-grid">
          {Object.entries({ facebook: "Facebook", x: "X", youtube: "YouTube", linkedin: "LinkedIn", instagram: "Instagram" }).map(([key, label]) => <label key={key}>{label} profile URL<input type="url" placeholder={`https://${key === "x" ? "x.com" : `${key}.com`}/your-profile`} value={settings.socials[key] || ""} onChange={(event) => setNested("socials", key, event.target.value)} /></label>)}
        </div></section>
        <section className="settings-card"><h2>Impact statistics</h2><p>Suggested figures start as draft targets and must be confirmed before being shown as reported impact.</p>
          <div className="impact-editor-list">{settings.impacts.map((item, index) => <div className="impact-editor-row" key={`${index}-${item.label}`}>
            <label>Figure<input type="number" min="0" max="1000000000" value={item.value} onChange={(event) => setImpact(index, "value", Number(event.target.value))} /></label>
            <label>Suffix<input maxLength="8" value={item.suffix} onChange={(event) => setImpact(index, "suffix", event.target.value)} /></label>
            <label>Label<input maxLength="80" value={item.label} onChange={(event) => setImpact(index, "label", event.target.value)} /></label>
            <label className="check-label"><input type="checkbox" checked={item.confirmed} onChange={(event) => setImpact(index, "confirmed", event.target.checked)} /> Confirmed and verified</label>
          </div>)}</div>
        </section>
        {isAdmin && <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save website settings"}<Check size={16} /></button>}
      </form>
    </div>
  );
}

function AdminUsers({ data, onRefresh }) {
  const [state, setState] = useState({ error: "", notice: "", busy: false });
  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form).entries());
    setState({ busy: true, error: "", notice: "" });
    try {
      await api("/api/admin/users", { method: "POST", body: JSON.stringify(fields) });
      form.reset();
      setState({ busy: false, error: "", notice: "Editor account created." });
      await onRefresh();
    } catch (error) {
      setState({ busy: false, error: error.message, notice: "" });
    }
  }
  return <div><div className="admin-view-head"><div><p className="admin-kicker">ACCESS CONTROL</p><h1>Team access</h1><p>Administrators manage settings and accounts. Editors manage published site content.</p></div></div>
    {state.error && <div className="admin-alert" role="alert">{state.error}</div>}{state.notice && <div className="admin-success" role="status">{state.notice}</div>}
    <div className="user-list">{data.users.map((user) => <div className="user-row" key={user.id}><span className="user-avatar">{user.email.slice(0, 1).toUpperCase()}</span><div><strong>{user.email}</strong><small>{user.role}</small></div></div>)}</div>
    <form className="settings-card editor-account-form" onSubmit={create}><h2>Add an editor</h2><p>Create a content-editor account. Share its one-time password securely with the new editor.</p><div className="admin-form-grid"><label>Email address<input type="email" name="email" required maxLength={254} /></label><label>Temporary password<input type="password" name="password" required minLength={14} maxLength={200} autoComplete="new-password" /><small>Use 14–200 characters.</small></label></div><button type="submit" className="button button-primary" disabled={state.busy}>{state.busy ? "Creating…" : "Create editor account"}<Users size={16} /></button></form>
  </div>;
}

function AdminOverview({ data, counts, role, onNavigate }) {
  const isAdmin = role === "admin";
  const content = data.content || [];
  const drafts = content.filter((item) => !item.published);
  const impacts = Array.isArray(data.settings?.impacts) ? data.settings.impacts : [];
  const unconfirmedImpacts = impacts.filter((item) => !item.confirmed).length;
  const typeLabels = { program: "Programs", project: "Projects", article: "Stories", event: "Events" };
  const contentByType = Object.entries(typeLabels).map(([type, label]) => ({
    type,
    label,
    total: content.filter((item) => item.type === type).length
  }));
  const maxTypeCount = Math.max(1, ...contentByType.map((item) => item.total));
  const recentContent = [...content]
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, 4);
  const recentSubmissions = isAdmin
    ? [...(data.submissions || [])].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 4)
    : [];
  const attention = [
    ...(isAdmin && counts.newSubmissions > 0 ? [{
      label: `${counts.newSubmissions} new ${counts.newSubmissions === 1 ? "enquiry" : "enquiries"}`,
      detail: "Community requests are waiting for review.",
      section: "submissions",
      icon: MessageSquare
    }] : []),
    ...(drafts.length > 0 ? [{
      label: `${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"}`,
      detail: "Finish and publish your content when ready.",
      section: "content",
      icon: FileText
    }] : []),
    ...(isAdmin && unconfirmedImpacts > 0 ? [{
      label: `${unconfirmedImpacts} impact ${unconfirmedImpacts === 1 ? "figure" : "figures"} to verify`,
      detail: "Confirm figures before presenting them as reported results.",
      section: "settings",
      icon: Shield
    }] : [])
  ];

  return (
    <div className="admin-overview">
      <section className="admin-overview-hero">
        <div className="admin-overview-hero-copy">
          <span className="admin-workspace-status"><span /> Workspace ready</span>
          <p className="admin-overview-eyebrow">CLIMATE WATCH · {isAdmin ? "ADMIN WORKSPACE" : "EDITOR WORKSPACE"}</p>
          <h1>Your work, at a glance.</h1>
          <p>Manage stories, keep the website current, and stay on top of community activity.</p>
        </div>
        <button type="button" className="admin-hero-action" onClick={() => onNavigate("content")}>
          <FilePlus2 size={17} /> Manage content <ArrowRight size={16} />
        </button>
        <Sparkles className="admin-hero-sparkle" size={88} strokeWidth={0.8} aria-hidden="true" />
      </section>

      <section className="admin-metric-grid" aria-label="Website summary">
        <article className="admin-metric-card">
          <span className="admin-metric-icon"><FileText size={17} /></span>
          <span className="admin-metric-label">Total content</span>
          <strong>{counts.content}</strong>
          <small>Across all content types</small>
        </article>
        <article className="admin-metric-card">
          <span className="admin-metric-icon metric-icon-live"><CircleCheck size={17} /></span>
          <span className="admin-metric-label">Published</span>
          <strong>{counts.published}</strong>
          <small>Visible on the website</small>
        </article>
        <article className="admin-metric-card">
          <span className="admin-metric-icon metric-icon-draft"><Clock3 size={17} /></span>
          <span className="admin-metric-label">Drafts</span>
          <strong>{drafts.length}</strong>
          <small>Content not yet published</small>
        </article>
        {isAdmin ? (
          <article className="admin-metric-card">
            <span className="admin-metric-icon metric-icon-inbox"><MessageSquare size={17} /></span>
            <span className="admin-metric-label">New enquiries</span>
            <strong>{counts.newSubmissions}</strong>
            <small>Awaiting an administrator review</small>
          </article>
        ) : (
          <article className="admin-metric-card">
            <span className="admin-metric-icon metric-icon-team"><Users size={17} /></span>
            <span className="admin-metric-label">Workspace role</span>
            <strong className="admin-role-value">Editor</strong>
            <small>Content publishing access</small>
          </article>
        )}
      </section>

      <div className="admin-overview-main-grid">
        <section className="admin-overview-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-panel-kicker">RECENT WORK</p><h2>Recently updated</h2></div>
            <button type="button" className="admin-panel-link" onClick={() => onNavigate("content")}>All content <ArrowRight size={14} /></button>
          </div>
          {recentContent.length ? (
            <div className="admin-recent-list">
              {recentContent.map((item) => (
                <button type="button" className="admin-recent-row" key={item.id} onClick={() => onNavigate("content")}>
                  <span className="admin-recent-thumb">{item.image ? <img src={item.image} alt="" /> : <FileText size={17} />}</span>
                  <span className="admin-recent-copy">
                    <strong>{item.title}</strong>
                    <small>{typeLabels[item.type] || item.type} · Updated {new Date(item.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>
                  </span>
                  <span className={`admin-publish-state${item.published ? " is-published" : ""}`}>{item.published ? "Published" : "Draft"}</span>
                  <ArrowUpRight size={15} className="admin-recent-arrow" />
                </button>
              ))}
            </div>
          ) : (
            <div className="admin-overview-empty"><FileText size={22} /><strong>Your content space is ready</strong><span>Create your first story, program, project, or event.</span><button type="button" onClick={() => onNavigate("content")}>Create content <ArrowRight size={14} /></button></div>
          )}
        </section>

        <section className="admin-overview-panel admin-attention-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-panel-kicker">NEXT STEPS</p><h2>Needs attention</h2></div>
            <span className="admin-attention-count">{attention.length}</span>
          </div>
          {attention.length ? (
            <div className="admin-attention-list">
              {attention.map((item) => {
                const Icon = item.icon;
                return (
                  <button type="button" className="admin-attention-row" key={item.section} onClick={() => onNavigate(item.section)}>
                    <span className="admin-attention-icon"><Icon size={16} /></span>
                    <span><strong>{item.label}</strong><small>{item.detail}</small></span>
                    <ArrowRight size={15} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="admin-all-clear"><span><Check size={17} /></span><strong>You’re all caught up</strong><small>No pending drafts or requests need your attention.</small></div>
          )}
        </section>
      </div>

      <div className="admin-overview-bottom-grid">
        <section className="admin-overview-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-panel-kicker">CONTENT PORTFOLIO</p><h2>What you publish</h2></div>
            <button type="button" className="admin-panel-link" onClick={() => onNavigate("content")}>Manage <ArrowRight size={14} /></button>
          </div>
          <div className="admin-content-mix">
            {contentByType.map((item) => (
              <button type="button" className="admin-content-mix-row" key={item.type} onClick={() => onNavigate("content")}>
                <span className="admin-content-mix-label">{item.label}<small>{item.total} {item.total === 1 ? "item" : "items"}</small></span>
                <span className="admin-content-mix-track"><span style={{ width: `${(item.total / maxTypeCount) * 100}%` }} /></span>
              </button>
            ))}
          </div>
        </section>

        {isAdmin ? (
          <section className="admin-overview-panel">
            <div className="admin-panel-heading">
              <div><p className="admin-panel-kicker">COMMUNITY</p><h2>Latest enquiries</h2></div>
              <button type="button" className="admin-panel-link" onClick={() => onNavigate("submissions")}>Open inbox <ArrowRight size={14} /></button>
            </div>
            {recentSubmissions.length ? (
              <div className="admin-inbox-list">
                {recentSubmissions.map((item) => (
                  <button type="button" className="admin-inbox-row" key={item.id} onClick={() => onNavigate("submissions")}>
                    <span className="admin-inbox-icon"><MessageSquare size={15} /></span>
                    <span><strong>{item.type}</strong><small><CalendarDays size={12} /> {new Date(item.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</small></span>
                    <span className={`admin-publish-state submission-state-${item.status}`}>{item.status}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="admin-overview-empty compact"><MessageSquare size={20} /><strong>Your inbox is clear</strong><span>New community requests will appear here.</span></div>
            )}
          </section>
        ) : (
          <section className="admin-overview-panel admin-editor-note">
            <span className="admin-metric-icon"><Shield size={17} /></span>
            <p className="admin-panel-kicker">YOUR WORKSPACE</p>
            <h2>Focused on publishing</h2>
            <p>Use the content area to prepare and maintain Climate Watch stories. Site-wide settings and enquiries are managed by an administrator.</p>
          </section>
        )}
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [user, setUser] = useState(undefined);
  const [data, setData] = useState(null);
  const [section, setSection] = useState("overview");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const isLoginPath = location.pathname === "/admin/login";

  useEffect(() => {
    const expireSession = () => {
      setUser(null);
      setData(null);
      setLoading(false);
      if (location.pathname !== "/admin/login") navigate("/admin/login", { replace: true });
    };
    window.addEventListener("climate-watch:admin-session-expired", expireSession);
    return () => window.removeEventListener("climate-watch:admin-session-expired", expireSession);
  }, [location.pathname, navigate]);

  async function refreshDashboard() {
    const result = await api("/api/admin/dashboard");
    setData(result);
    setUser(result.user);
    setLoadError("");
    return result;
  }
  useEffect(() => {
    let active = true;
    api("/api/auth/me")
      .then(async (currentUser) => {
        if (!active) return;
        setUser(currentUser);
        const result = await api("/api/admin/dashboard");
        if (active) { setData(result); setUser(result.user); setLoadError(""); }
      })
      .catch((error) => {
        if (active) {
          if (error.message !== "Please sign in to continue.") setLoadError(error.message);
          setUser(null);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function login(fields) {
    const result = await api("/api/auth/login", { method: "POST", body: JSON.stringify(fields) });
    setUser(result);
    const dashboard = await api("/api/admin/dashboard");
    setData(dashboard);
    setLoadError("");
    navigate("/admin/dashboard", { replace: true });
  }
  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST", body: "{}" });
      setUser(null);
      setData(null);
      navigate("/admin/login", { replace: true });
    } catch (error) {
      setLoadError(error.message);
    }
  }
  const counts = useMemo(() => ({
    content: data?.content.length || 0,
    published: data?.content.filter((item) => item.published).length || 0,
    newSubmissions: data?.submissions.filter((item) => item.status === "new").length || 0
  }), [data]);
  const navigateToSection = (nextSection) => {
    setSection(nextSection);
    navigate("/admin/dashboard", { replace: true });
  };

  if (loading) return <main className="admin-loading"><span className="loading-dot" />Checking administrator access…</main>;
  if (!user || isLoginPath) {
    if (user && isLoginPath) return <Navigate to="/admin/dashboard" replace />;
    return <AdminLogin onLogin={login} message={loadError} />;
  }
  if (!data) return <main className="admin-login-page"><div className="admin-login-card"><h1>Dashboard unavailable</h1><p>{loadError || "The admin dashboard could not be loaded."}</p><button className="button button-primary" onClick={() => refreshDashboard().catch((error) => setLoadError(error.message))}>Try again</button></div></main>;

  const sections = [
    ["overview", LayoutDashboard, "Overview"],
    ["content", FileText, "Content"],
    ...(user.role === "admin" ? [
      ["submissions", MessageSquare, "Submissions"],
      ["settings", Settings, "Website settings"],
      ["users", Users, "Team access"]
    ] : [])
  ];
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/"><img className="brand-logo" src="/climatewatch-africa.jpg" alt="Climate Watch Africa logo" /><span>{SITE_NAME}<small>ADMIN CONSOLE</small></span></Link>
        <div className="admin-sidebar-label">WORKSPACE</div>
        <nav className="admin-side-nav" aria-label="Admin sections">{sections.map(([key, Icon, label]) => <button key={key} className={section === key ? "admin-nav-active" : ""} onClick={() => { setSection(key); navigate("/admin/dashboard", { replace: true }); }}><Icon size={17} />{label}{key === "submissions" && counts.newSubmissions > 0 && <span className="nav-count">{counts.newSubmissions}</span>}</button>)}</nav>
        <div className="admin-sidebar-bottom"><Link to="/" className="admin-public-link"><ArrowLeft size={15} /> View public website</Link><div className="admin-user"><span className="user-avatar">{user.email.slice(0, 1).toUpperCase()}</span><div><strong>{user.email}</strong><small>{user.role}</small></div><button onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={16} /></button></div></div>
      </aside>
      <main className="admin-main">
        <div className="admin-topbar"><span>{SITE_NAME} / {sections.find(([key]) => key === section)?.[2] || "Overview"}</span><Link to="/" target="_blank">View website <ArrowUpRight size={14} /></Link></div>
        {loadError && <div className="admin-alert admin-main-alert" role="alert">{loadError}<button onClick={() => setLoadError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
        {section === "overview" && <AdminOverview data={data} counts={counts} role={user.role} onNavigate={navigateToSection} />}
        {section === "content" && <AdminContent data={data} onRefresh={refreshDashboard} />}
        {section === "submissions" && user.role === "admin" && <AdminSubmissions data={data} onRefresh={refreshDashboard} />}
        {section === "settings" && user.role === "admin" && <AdminSettings data={data} onRefresh={refreshDashboard} isAdmin />}
        {section === "users" && user.role === "admin" && <AdminUsers data={data} onRefresh={refreshDashboard} />}
      </main>
    </div>
  );
}
