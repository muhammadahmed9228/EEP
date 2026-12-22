import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
export default function PasswordInput({ className = '', ...props }) {
 const [visible,setVisible] = useState(false);
 return <span className="relative block min-w-0"><input {...props} type={visible?'text':'password'} className={className+' w-full pr-12'}/><button type="button" aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-600" onMouseDown={event=>event.preventDefault()} onClick={()=>setVisible(value=>!value)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span>;
}
