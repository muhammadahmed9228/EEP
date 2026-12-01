import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";
import Loader from "../../../shared/components/Loader";

const PublicRoute = () => {
  const { user, initialized } = useSelector((state) => state.auth);

  if (!initialized) {
    return <Loader fullScreen label="Loading..." />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default PublicRoute;