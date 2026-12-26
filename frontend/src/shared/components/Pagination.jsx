import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./DesignSystem";

// First, last and the pages around the current one; null marks a gap.
function pageList(page, pages) {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((value) => value >= 1 && value <= pages);
  return shown.flatMap((value, index) => (index && value - shown[index - 1] > 1 ? [null, value] : [value]));
}

// Sits at the foot of a table panel.
export default function Pagination({ page, totalPages, total, limit, onPageChange, onLimitChange, limits = [10, 20, 50], loading = false }) {
  if (!total) return null;
  const pages = Math.max(1, totalPages || 1);
  return (
    <div className="flex flex-wrap items-center justify-between ui-panel-footer gap-3 px-[18px] py-2.5 text-[12.5px] text-slate-600 tabular-nums">
      <div className="flex items-center gap-4">
        <p><strong className="font-semibold text-slate-900">{(page - 1) * limit + 1}–{Math.min(page * limit, total)}</strong> of {total}</p>
        {onLimitChange && (
          <label className="flex items-center gap-2">
            Rows
            <select className="ui-field" value={limit} onChange={(event) => onLimitChange(Number(event.target.value))}>
              {limits.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="mr-1">Page {page} of {pages}</span>
        <Button className="ui-button-icon" aria-label="Previous page" disabled={loading || page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        {pages > 1 && (
          <div className="hidden items-center gap-0.5 md:flex">
            {pageList(page, pages).map((value, index) => value === null
              ? <span key={`gap-${index}`} aria-hidden="true" className="w-6 text-center">…</span>
              : <button key={value} type="button" aria-label={`Page ${value}`} aria-current={value === page ? "page" : undefined} disabled={loading || value === page} onClick={() => onPageChange(value)} className="page-number">{value}</button>)}
          </div>
        )}
        <Button className="ui-button-icon" aria-label="Next page" disabled={loading || page >= pages} onClick={() => onPageChange(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
