const Loader = ({ fullScreen = false, label = "Loading..." }) => {
  const wrapperClass = fullScreen
    ? "min-h-screen flex flex-col items-center justify-center bg-slate-50"
    : "flex flex-col items-center justify-center py-8";

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
      {label && <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>}
    </div>
  );
};

export default Loader;