const Loader = ({ fullScreen = false, label = "Loading..." }) => (
  <div
    className={`flex items-center justify-center gap-3 ${fullScreen ? "min-h-screen" : "py-10"}`}
    role="status"
    aria-live="polite"
  >
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
    {label && <p className="text-sm text-slate-600">{label}</p>}
  </div>
);

export default Loader;
