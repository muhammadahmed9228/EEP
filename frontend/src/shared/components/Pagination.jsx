import {ChevronLeft,ChevronRight} from 'lucide-react';
import {Button} from './DesignSystem';
export default function Pagination({page,totalPages,total,limit,onPageChange}){
 if(!total)return null;
 return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-4 text-xs text-slate-500"><p>{(page-1)*limit+1}–{Math.min(page*limit,total)} of {total} results</p><div className="flex items-center gap-2"><Button aria-label="Previous page" disabled={page<=1} onClick={()=>onPageChange(page-1)}><ChevronLeft className="h-4 w-4"/></Button><span>Page {page} of {Math.max(1,totalPages)}</span><Button aria-label="Next page" disabled={page>=totalPages} onClick={()=>onPageChange(page+1)}><ChevronRight className="h-4 w-4"/></Button></div></div>;
}
