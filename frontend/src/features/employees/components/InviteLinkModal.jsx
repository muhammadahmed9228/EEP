import { useState } from "react";
import { toast } from "react-toastify";
import { Check, Copy, KeyRound } from "lucide-react";
import Modal from "../../../shared/components/Modal";

const InviteLinkModal = ({ isOpen, onClose, inviteData }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!inviteData?.inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteData.inviteUrl);
      setCopied(true);
      toast.success("Invite link copied to clipboard.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Could not copy automatically. Please select and copy the link.");
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="One-Time Invite / Password Reset Link"
      size="md"
    >
      {inviteData && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <KeyRound className="h-5 w-5 text-slate-700 mt-0.5 shrink-0" />
            <div className="text-xs text-slate-600 space-y-1">
              <p>
                Share this one-time link with{" "}
                <strong className="text-slate-900">
                  {inviteData.employee?.name}
                </strong>{" "}
                ({inviteData.employee?.email}) so they can set their password
                and sign in.
              </p>
              <p className="text-slate-500">
                Expires:{" "}
                {inviteData.expiresAt
                  ? new Date(inviteData.expiresAt).toLocaleString()
                  : "7 days"}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500">Share this link privately with the named employee. It works once. Generating another link replaces this one; no email is sent automatically.</p>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={inviteData.inviteUrl || ""}
              onClick={(e) => e.target.select()}
              className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 text-slate-800"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default InviteLinkModal;
