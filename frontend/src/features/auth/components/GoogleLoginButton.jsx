import { GoogleLogin } from "@react-oauth/google";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { googleLoginThunk, clearAuthError } from "../authSlice";

const GoogleLoginButton = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading } = useSelector((state) => state.auth);
  const container = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = container.current;
    const resize = () => setWidth(Math.min(320, Math.floor(node.clientWidth)));
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleSuccess = async (credentialResponse) => {
    const credential = credentialResponse?.credential;
    if (!credential) {
      toast.error("Google sign-in did not return a valid credential.");
      return;
    }

    dispatch(clearAuthError());
    const result = await dispatch(googleLoginThunk(credential));

    if (googleLoginThunk.fulfilled.match(result)) {
      toast.success(`Welcome, ${result.payload.name}`);
      navigate("/dashboard", { replace: true });
    } else if (googleLoginThunk.rejected.match(result)) {
      toast.error(result.payload || "Authentication failed.");
    }
  };

  const handleError = () => {
    toast.error("Google sign-in failed. Please try again.");
  };

  return (
    <div ref={container} className="flex w-full min-w-0 flex-col items-center">
      <div className={loading ? "pointer-events-none opacity-60" : ""}>
        {width > 0 && <GoogleLogin
          onSuccess={handleSuccess}
          onError={handleError}
          theme="outline"
          size="large"
          shape="rectangular"
          text="signin_with"
          width={String(width)}
        />}
      </div>
    </div>
  );
};

export default GoogleLoginButton;
