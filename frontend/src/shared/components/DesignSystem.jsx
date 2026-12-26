import { AlertCircle, ArrowLeft, Info, Search, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { statusTone } from "../constants/status";

const buttonVariants = {
  default: "",
  primary: "ui-button-primary",
  danger: "ui-button-danger",
  "danger-quiet": "ui-button-danger-quiet",
  ghost: "ui-button-ghost",
};

export function Button({ variant = "default", type = "button", className = "", ...props }) {
  return <button type={type} className={`ui-button ${buttonVariants[variant] || ""} ${className}`} {...props} />;
}

// `children` is the band's lower edge: tabs, or controls that apply to the whole page.
export function PageHeader({ title, description, actions, back, children }) {
  return (
    <header className="page-header">
      {back && (
        <Link to={back.to} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-3.5 w-3.5" />
          {back.label}
        </Link>
      )}
      {/* Phones keep the actions beside the title; from md they sit beside title and description. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-x-6 md:gap-y-1">
        <h1 className="min-w-0 flex-[1_1_8rem]">{title}</h1>
        {actions && <div className="flex flex-wrap items-center gap-2 md:col-start-2 md:row-span-2 md:row-start-1">{actions}</div>}
        {description && <p className="max-w-[88ch] basis-full text-[13.5px] text-slate-500 md:col-start-1">{description}</p>}
      </div>
      {children}
    </header>
  );
}

export function Tabs({ items, value, onChange, label }) {
  return (
    <div className="workspace-tabs" role="group" aria-label={label}>
      {items.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="ui-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
          {option.count != null && <span className="count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchField({ label, className = "", ...props }) {
  return (
    <div className={`ui-search ${className}`}>
      <Search aria-hidden="true" />
      <input type="search" aria-label={label} className="ui-field" {...props} />
    </div>
  );
}

// Wrapping the control in the label keeps the two associated without generated ids.
// Month, employee and similar page-wide choices, seated on the header band.
export function PageControls({ children, status }) {
  return (
    <div className="page-controls flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">{children}</div>
      {status}
    </div>
  );
}

export function Field({ label, required = false, hint, error, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="ui-label">{label}{required && <span aria-hidden="true" className="text-red-600"> *</span>}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-xs text-red-700">{error}</span> : hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function FormActions({ children }) {
  return <div className="workspace-form-actions flex items-center justify-end gap-2 border-t border-slate-200 pt-4">{children}</div>;
}

export function Tag({ tone, children }) {
  return <span className="ui-tag" data-tone={tone}>{children}</span>;
}

export function StatusBadge({ status, label, tone, title }) {
  return (
    <span className="ui-status" data-tone={tone || statusTone(status)} title={title}>
      {label || status}
    </span>
  );
}

const noticeIcons = { danger: AlertCircle, warning: TriangleAlert, info: Info };

export function Notice({ tone = "neutral", action, children }) {
  const Icon = noticeIcons[tone];
  return (
    <div className="ui-notice" data-tone={tone} role={tone === "danger" || tone === "warning" ? "alert" : undefined}>
      {Icon && <Icon aria-hidden="true" />}
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

// `value` of null or undefined means "not available", which must not look like zero.
export function Metric({ label, value, note, loading = false }) {
  const empty = value == null;
  return (
    <div>
      <p className="metric-label">{label}</p>
      {loading ? (
        <Skeleton className="my-1.5 h-5 w-12" />
      ) : (
        <p className="metric-value" data-empty={empty}>{empty ? "—" : value}</p>
      )}
      {note && <p className="metric-note">{note}</p>}
    </div>
  );
}

export function ProgressBar({ value, label }) {
  const width = Math.min(100, Math.max(0, Number(value) || 0));
  return (
    <div className="ui-bar" role="img" aria-label={`${label}: ${width}%`}>
      {width > 0 && <span style={{ width: `${width}%` }} />}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-sm text-slate-500">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "This page could not load", message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-start justify-between gap-3 px-[18px] py-5">
      <div className="flex min-w-0 items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-0.5 text-sm text-slate-600">{message}</p>
        </div>
      </div>
      {onRetry && <Button onClick={() => onRetry()}>Try again</Button>}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-slate-200/70 ${className}`} />;
}

export function TableSkeleton({ label = "Loading", rows = 6 }) {
  return (
    <div role="status" className="divide-y divide-slate-100">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-[18px] py-3.5">
          <Skeleton className="h-8 w-8 shrink-0 !rounded-lg" />
          <Skeleton className={`h-3.5 ${index % 2 ? "w-1/4" : "w-1/3"}`} />
          <Skeleton className="h-3.5 w-1/6" />
          <Skeleton className="ml-auto h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}
