import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ShieldCheck, AlertCircle } from "lucide-react";
import GoogleLoginButton from "../components/GoogleLoginButton";
import { devEmailLoginThunk } from "../authSlice";

const LoginPage = () => {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");
  const showDevLogin = import.meta.env.DEV;

  const submitDevLogin = (event) => {
    event.preventDefault();
    dispatch(devEmailLoginThunk({ email, secret }));
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto h-12 w-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg tracking-tight">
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
              Use your approved organization Google account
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

          <div className="space-y-3">
            <GoogleLoginButton />
            {loading && (
              <p className="text-center text-xs font-medium text-slate-500">
                Verifying your credentials...
              </p>
            )}
          </div>

          {showDevLogin && (
            <form onSubmit={submitDevLogin} className="space-y-3 border-t border-amber-200 pt-4">
              <p className="text-xs font-semibold text-amber-700">
                Local development test login only
              </p>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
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
              Access is restricted to pre-authorized 9Xero team members. Contact
              HR if your account has not been provisioned.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
