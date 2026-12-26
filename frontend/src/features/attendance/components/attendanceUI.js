export const todayPKT=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const shiftDate=(value,days)=>{const d=new Date(`${value}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
export const shiftMonth=(value,months)=>{const [y,m]=value.split('-').map(Number);return new Date(Date.UTC(y,m-1+months,1)).toISOString().slice(0,7);};
export const monthLabel=value=>new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${value}-01T12:00:00Z`));
export const dateLabel=value=>new Intl.DateTimeFormat('en',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(`${value}T12:00:00Z`));
export const yes=value=>value===true||String(value).trim().toLowerCase()==='yes';
export const workMode=record=>record?.workStatus==='Work-from-home'?'Work from home':record?.workStatus||null;
