// Load complete pages with bounded parallelism; publish each completed batch in page order.
export async function loadTaskDirectory(fetchPage, { isActive = () => true, onProgress = () => {} } = {}) {
 const first = await fetchPage(1);
 const total = first.data?.pagination?.totalPages || 1;
 if (!Number.isInteger(total) || total < 1 || total > 10000) throw new Error('Invalid directory pagination');
 const rows = [...(first.data?.employees || [])];
 if (!isActive()) return [];
 onProgress([...rows]);
 for (let page = 2; page <= total && isActive(); page += 2) {
  const pages = await Promise.all(Array.from({length: Math.min(2,total-page+1)},(_,offset)=>fetchPage(page+offset)));
  if (!isActive()) return [];
  for (const result of pages) {
   if (result.data?.pagination?.totalPages !== total || !Array.isArray(result.data?.employees)) throw new Error('Employee directory changed; reload to retry');
   rows.push(...result.data.employees);
  }
  onProgress([...rows]);
 }
 return rows;
}
