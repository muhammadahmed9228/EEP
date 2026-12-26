import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";

const UnauthorizedPage = () => (
  <AuthShell title="You don't have access to this page" description="Your role does not include it. If you need it for your work, ask HR or the CEO to update your access.">
    <Link to="/dashboard" className="ui-button mt-6">Back to dashboard</Link>
  </AuthShell>
);

export default UnauthorizedPage;
