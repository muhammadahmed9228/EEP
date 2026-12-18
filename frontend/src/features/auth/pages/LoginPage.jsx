import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ShieldCheck, AlertCircle, Lock, Mail } from "lucide-react";
import GoogleLoginButton from "../components/GoogleLoginButton";
import { passwordLoginThunk, devEmailLoginThunk } from "../authSlice";

const LoginPage = () => {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [devEmail, setDevEmail] = useState("");
  const [secret, setSecret] = useState("");
  const showDevLogin = import.meta.env.DEV;

  const submitPasswordLogin = (event) => {
    event.preventDefault();
    dispatch(
      passwordLoginThunk({
        email: loginEmail,
        password: loginPassword,
      })
    );
  };

  const submitDevLogin = (event) => {
    event.preventDefault();
    dispatch(devEmailLoginThunk({ email: devEmail, secret }));
  };

  return (
    <div className="auth-workspace"><aside className="auth-story"><span className="brand-mark">9X</span><p className="ui-eyebrow mt-10">9Xero People</p><h2 className="mt-4 max-w-sm text-4xl font-medium leading-tight tracking-tight">A little more clarity.<br/>Every working day.</h2><p className="mt-5 max-w-xs text-sm leading-6 text-slate-500">Your people, attendance and performance in one workspace.</p><p className="mt-auto pt-16 text-xs text-slate-400">The employee experience at 9Xero.</p></aside><section className="auth-form">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto h-12 w-12 rounded-xl bg-[#FFD600] text-slate-900 flex items-center justify-center font-bold text-lg tracking-tight">
          9X
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          9Xero People
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Employee Experience Portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-xl sm:px-10 space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">
              Sign in to your account
            </h2>
            <p className="text-xs text-slate-500">
              Use your 9Xero work email and password, or Google
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Email + Password Login */}
          <form onSubmit={submitPasswordLogin} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                <input
                  id="login-email" autoComplete="username"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@9xero.com"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                <input
                  id="login-password" autoComplete="current-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full ui-button ui-button-primary px-4 py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign in with Email"}
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-400">
                or continue with
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <GoogleLoginButton />
          </div>

          {showDevLogin && (
            <form
              onSubmit={submitDevLogin}
              className="space-y-3 border-t border-amber-200 pt-4"
            >
              <p className="text-xs font-semibold text-amber-700">
                Local development test login only
              </p>
              <input
                type="email"
                value={devEmail}
                onChange={(event) => setDevEmail(event.target.value)}
                placeholder="Provisioned user email"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                placeholder="Development test secret"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 disabled:opacity-50"
              >
                Sign in for local testing
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              First time signing in with a <code>@9xero.com</code> email? Ask HR
              or the CEO for your one-time invite link to set your password.
            </p>
          </div>
        </div>
      </div>
    </section></div>
  );
};

export default LoginPage;
