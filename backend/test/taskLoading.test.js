const test=require('node:test'),assert=require('node:assert/strict');
const directory=()=>import('../../frontend/src/features/asanaStats/services/taskDirectory.js');
test('directory publishes first page early, bounds concurrency to two and preserves every page in order',async()=>{
 const {loadTaskDirectory}=await directory();let active=0,max=0;const progress=[];
 const rows=await loadTaskDirectory(async page=>{active++;max=Math.max(max,active);await new Promise(resolve=>setTimeout(resolve,6-page));active--;return {data:{employees:[{id:page}],pagination:{totalPages:5}}};},{onProgress:rows=>progress.push(rows.map(r=>r.id))});
 assert.equal(max,2);assert.deepEqual(rows.map(r=>r.id),[1,2,3,4,5]);assert.deepEqual(progress,[[1],[1,2,3],[1,2,3,4,5]]);
});
test('directory rejects incomplete/changing pages and stops work after unmount',async()=>{
 const {loadTaskDirectory}=await directory();await assert.rejects(loadTaskDirectory(async page=>({data:{employees:[],pagination:{totalPages:page===1?3:2}}})),/changed/);
 let active=true,calls=0;await loadTaskDirectory(async()=>{calls++;return {data:{employees:[],pagination:{totalPages:5}}};},{isActive:()=>active,onProgress:()=>{active=false;}});assert.equal(calls,1);
});
test('calculations reuse timezone dates while retaining status, month filters and all-history no-deadline tasks',t=>{
 const current=require('../src/modules/asanaStats/asanaStats.service');let conversions=0;
 const original=Intl.DateTimeFormat.prototype.formatToParts;
 t.mock.method(Intl.DateTimeFormat.prototype,'formatToParts',function(...args){conversions++;return original.apply(this,args);});
 const result=current.calculateStats([
 {gid:'1',completed:true,completed_at:'2026-12-15T20:30:00Z',due_at:'2026-12-15T19:30:00Z'},
 {gid:'2',completed:false,due_on:'2026-12-17'},
 {gid:'3',completed:true,completed_at:'2024-01-01T12:00:00Z'},
 {gid:'4',completed:true,due_on:'2026-11-01',completed_at:'2026-11-01T12:00:00Z'}
 ],'2026-12',{now:new Date('2026-12-16T00:00:00Z')});
 assert.equal(conversions,3);assert.equal(result.summary.total,2);assert.equal(result.summary.completedLate,1);assert.equal(result.summary.pending,1);assert.equal(result.summary.withoutDeadline,1);
 assert.equal(result.tasks[0].completedDate,'2026-12-16');assert.equal(result.tasks[0].dueDate,'2026-12-16');assert.equal(result.noDeadlineTasks[0].gid,'3');
});
