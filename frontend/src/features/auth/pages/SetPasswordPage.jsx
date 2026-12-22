import PasswordInput from '../../../shared/components/PasswordInput';
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AlertCircle, Lock, KeyRound } from "lucide-react";
import { setPasswordThunk } from "../authSlice";

const SetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [localError, setLocalError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    setLocalError("");

    if (!token) {
      setLocalError("Missing invite token. Please use the full link sent to you.");
      return;
    }

    if (password.length < 8) {
      setLocalError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    dispatch(setPasswordThunk({ token, password }));
  };

  const displayError = localError || error;

  return (
    <div className="auth-workspace"><aside className="auth-story"><span className="brand-mark">9X</span><p className="ui-eyebrow mt-10">9Xero People</p><h2 className="mt-4 max-w-sm text-4xl font-medium leading-tight tracking-tight">A little more clarity.<br/>Every working day.</h2><p className="mt-5 max-w-xs text-sm leading-6 text-slate-500">Your people, attendance and performance in one workspace.</p><p className="mt-auto pt-16 text-xs text-slate-400">The employee experience at 9Xero.</p></aside><section className="auth-form">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto h-12 w-12 rounded-xl bg-[#FFD600] text-slate-900 flex items-center justify-center font-bold text-lg tracking-tight">
          9X
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Set Your Password
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create a password to access 9Xero People
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-xl sm:px-10 space-y-5">
          {displayError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{displayError}</span>
            </div>
          )}

          {!token ? (
            <div className="text-center space-y-4 py-2">
              <KeyRound className="h-8 w-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">
                This invite link is incomplete or missing a token. Please ask HR
                or the CEO for a new invite link.
              </p>
              <Link
                to="/login"
                className="inline-block px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                Back to Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  New Password (min. 8 characters)
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                  <PasswordInput
                    id="new-password"

                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                  <PasswordInput
                    id="confirm-password"

                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full ui-button ui-button-primary px-4 py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? "Saving..." : "Set Password & Sign In"}
              </button>

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Back to Login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </section></div>
  );
};

export default SetPasswordPage;
