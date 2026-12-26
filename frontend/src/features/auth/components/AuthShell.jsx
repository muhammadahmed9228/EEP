// Frame shared by the signed-out screens and the access-denied page.
export default function AuthShell({ title, description, children }) {
  return (
    <main className="auth-workspace">
      <aside className="auth-brand">
        <div className="flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">9X</span>
          <span className="brand-name">9Xero <span>People</span></span>
        </div>
        <div className="auth-lead max-w-[22rem]">
          <p className="text-[28px] leading-[1.2] font-semibold tracking-[-0.025em] text-white">Attendance, goals and delivery, in one record.</p>
          <p className="mt-3 text-[15px] leading-relaxed text-navy-300">The employee portal for the 9Xero team.</p>
        </div>
        <span aria-hidden="true" className="auth-lead" />
      </aside>
      <div className="auth-main">
        <section className="auth-form">
          <h1>{title}</h1>
          <p className="mt-1.5 text-[13.5px] text-slate-600">{description}</p>
          {children}
        </section>
      </div>
    </main>
  );
}
