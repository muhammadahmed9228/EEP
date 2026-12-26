import PasswordInput from '../../../shared/components/PasswordInput';
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Button, Notice } from "../../../shared/components/DesignSystem";
import AuthShell from "../components/AuthShell";
import { setPasswordThunk, resetSignIn } from "../authSlice";

const SetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    dispatch(resetSignIn());
  }, [dispatch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (loading) return;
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
    <AuthShell title="Set your password" description="You will be signed in as soon as it is saved.">
        <div className="ui-panel mt-6 space-y-4 p-5 sm:p-6">
          {displayError && <Notice tone="danger">{displayError}</Notice>}

          {!token ? (
            <p className="text-sm text-slate-600">This link is incomplete. Open the full link you were sent, or ask HR or the CEO for a new one.</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="new-password" className="ui-label">New password</label>
                <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} className="ui-field" />
                <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
              </div>
              <div>
                <label htmlFor="confirm-password" className="ui-label">Confirm password</label>
                <PasswordInput id="confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} className="ui-field" />
              </div>
              <Button type="submit" variant="primary" disabled={loading} className="w-full">{loading ? "Saving" : "Set password and sign in"}</Button>
            </form>
          )}
        </div>
        <Link to="/login" className="ui-link mt-4 inline-block">Back to sign in</Link>
    </AuthShell>
  );
};

export default SetPasswordPage;
