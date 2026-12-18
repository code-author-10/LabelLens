import React from "react";
import { AlertCircle, RefreshCw, Menu, X } from "lucide-react";

export function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + day;
}
export const humanDate = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
export async function api(path, method = "GET", body) {
  const response = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    let data;
    try {
      data = await response.json();
    } catch {}
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((x) => x.msg).join("; ")
          : "Request failed (" + response.status + ")",
    );
  }
  return response.json();
}
export function useResource(path) {
  const [data, setData] = React.useState(null),
    [error, setError] = React.useState(""),
    [loading, setLoading] = React.useState(true);
  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api(path));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  React.useEffect(() => {
    load();
  }, [load]);
  const mutate = async (path, method, body) => {
    setError("");
    try {
      await api(path, method, body);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };
  return { data, error, loading, load, mutate };
}
export function Shell({
  brand,
  tagline,
  Icon,
  nav,
  active,
  onNavigate,
  children,
  error,
  loading,
  onReload,
}) {
  const [mobile, setMobile] = React.useState(false);
  return (
    <div className="shell">
      <aside className={mobile ? "sidebar open" : "sidebar"}>
        <div className="brand">
          <span className="brandmark">
            <Icon size={23} />
          </span>
          <div>
            <strong>{brand}</strong>
            <small>{tagline}</small>
          </div>
        </div>
        <nav aria-label="Workspace">
          {nav.map(({ label, icon: NavIcon }) => (
            <button
              key={label}
              className={active === label ? "navlink active" : "navlink"}
              onClick={() => {
                onNavigate(label);
                setMobile(false);
              }}
            >
              <NavIcon size={18} />
              {label}
            </button>
          ))}
        </nav>
      </aside>
      <main>
        <div className="topbar">
          <button
            className="iconbutton mobiletoggle"
            aria-label={mobile ? "Close menu" : "Open menu"}
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X /> : <Menu />}
          </button>
          <span className="breadcrumb">
            {brand} <span>/</span> {active}
          </span>
          <button
            className="iconbutton"
            onClick={onReload}
            title="Reload data"
            aria-label="Reload data"
          >
            <RefreshCw size={18} className={loading ? "spin" : ""} />
          </button>
        </div>
        <div className="content">
          {error && (
            <div role="alert" className="error">
              <AlertCircle size={18} />
              {error}
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
export function Stat({ label, value, icon: Icon, note }) {
  return (
    <article className="stat">
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
      {Icon && (
        <span className="stat-icon">
          <Icon size={21} />
        </span>
      )}
    </article>
  );
}
export function Header({ eyebrow, title, description, children }) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="description">{description}</p>}
      </div>
      {children}
    </header>
  );
}
export function Panel({ title, detail, children, action }) {
  return (
    <section className="panel">
      {title && (
        <div className="panel-head">
          <div>
            <h2>{title}</h2>
            {detail && <p>{detail}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({ text = "Nothing here yet." }) {
  return <div className="empty">{text}</div>;
}
export function Badge({ children, tone = "neutral" }) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function Meter({ value }) {
  return (
    <div
      className="meter"
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div style={{ width: Math.max(0, Math.min(100, value)) + "%" }} />
    </div>
  );
}
export function Select({ label, children, ...props }) {
  return (
    <label>
      {label}
      <select {...props}>{children}</select>
    </label>
  );
}
export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input {...props} />
    </label>
  );
}
export function Loading() {
  return (
    <div className="empty">
      <RefreshCw className="spin" /> Loading…
    </div>
  );
}
