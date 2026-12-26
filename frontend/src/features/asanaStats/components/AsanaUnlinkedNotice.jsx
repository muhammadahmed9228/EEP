import { Link } from "react-router-dom";
import { EmptyState } from "../../../shared/components/DesignSystem";

const AsanaUnlinkedNotice = ({ message, employeeName, canManage = false }) => (
  <div className="ui-panel">
    <EmptyState title="Asana account not linked" action={canManage && <Link to="/employees" className="ui-button">Open People to sync Asana</Link>}>
      {message || (employeeName ? `${employeeName} has no linked Asana account, so their tasks cannot be counted.` : "Your account is not linked to an Asana workspace.")}{" "}
      {canManage
        ? "Sync Asana from People tools to link accounts by email."
        : "Ask HR to link your account. Your tasks will appear here afterwards."}
    </EmptyState>
  </div>
);

export default AsanaUnlinkedNotice;
