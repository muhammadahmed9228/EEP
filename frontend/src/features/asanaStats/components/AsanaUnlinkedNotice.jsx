import { Link2Off } from "lucide-react";

const AsanaUnlinkedNotice = ({ message, employeeName, canManage = false }) => {
  return (
    <div className="bg-white border border-amber-200 rounded-xl p-6 shadow-sm">
      <div className="flex items-start gap-3.5">
        <div className="h-10 w-10 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
          <Link2Off className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-slate-900">
            Asana Account Not Linked
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {message ||
              (employeeName
                ? `${employeeName} does not have a linked Asana account for workspace task statistics.`
                : "Your account is not currently linked to an Asana workspace.")}
          </p>
          <p className="text-xs text-slate-500 pt-1">
            {canManage
              ? "Run Asana Workspace Synchronization from the Employees module to link matching accounts by email."
              : "Please ask HR or an administrator to link your profile via Asana Workspace Synchronization."}
          </p>
        </div>
      </div>
    </div>
  );
};

export default AsanaUnlinkedNotice;