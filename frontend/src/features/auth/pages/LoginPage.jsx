import PasswordInput from '../../../shared/components/PasswordInput';
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button, Field, Notice } from "../../../shared/components/DesignSystem";
import AuthShell from "../components/AuthShell";
import GoogleLoginButton from "../components/GoogleLoginButton";
import { passwordLoginThunk, devEmailLoginThunk, resetSignIn } from "../authSlice";

const LoginPage = () => {
  const dispatch = useDispatch();
  const { loading, error: signInError, sessionError } = useSelector((state) => state.auth);
  const error = signInError || sessionError;
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [devEmail, setDevEmail] = useState("");
  const [secret, setSecret] = useState("");
  const showDevLogin = import.meta.env.DEV;

  useEffect(() => {
    dispatch(resetSignIn());
  }, [dispatch]);

  const submitPasswordLogin = (event) => {
    event.preventDefault();
    if (loading) return;
    dispatch(
      passwordLoginThunk({
        email: loginEmail,
        password: loginPassword,
      })
    );
  };

  const submitDevLogin = (event) => {
    event.preventDefault();
    if (loading) return;
    dispatch(devEmailLoginThunk({ email: devEmail, secret }));
  };

  return (
    <AuthShell title="Sign in" description="Use the email HR approved for you.">
        <div className="ui-panel mt-6 space-y-4 p-5 sm:p-6">
          {error && <Notice tone="danger">{error}</Notice>}

          <form onSubmit={submitPasswordLogin} className="space-y-4">
            <Field label="Email">
              <input id="login-email" autoComplete="username" type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required className="ui-field w-full" />
            </Field>
            <div>
              <label htmlFor="login-password" className="ui-label">Password</label>
              <PasswordInput id="login-password" autoComplete="current-password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required className="ui-field" />
            </div>
            <Button type="submit" variant="primary" disabled={loading} className="w-full">{loading ? "Signing in..." : "Sign in with Email"}</Button>
          </form>

          <div className="border-t border-slate-200 pt-4"><GoogleLoginButton /></div>

          {showDevLogin && (
            <form onSubmit={submitDevLogin} className="space-y-3 border-t border-slate-200 pt-4">
              <p className="text-xs font-medium text-amber-800">Local development sign-in</p>
              <input type="email" aria-label="Provisioned user email" value={devEmail} onChange={(event) => setDevEmail(event.target.value)} placeholder="Provisioned user email" required className="ui-field w-full" />
              <PasswordInput aria-label="Development test secret" value={secret} onChange={(event) => setSecret(event.target.value)} placeholder="Development test secret" required className="ui-field" />
              <Button type="submit" disabled={loading} className="w-full">Sign in for local testing</Button>
            </form>
          )}
        </div>
        <p className="mt-4 text-[12.5px] text-slate-600">First time here, or forgot your password? Ask HR or the CEO for a one-time link to set it.</p>
    </AuthShell>
  );
};

export default LoginPage;
