import { useState } from "react";
import { toast } from "react-toastify";
import { Check, Copy } from "lucide-react";
import { Button, FormActions } from "../../../shared/components/DesignSystem";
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
    <Modal isOpen={isOpen} onClose={onClose} title="Password setup link" size="md">
      {inviteData && (
        <div className="space-y-4 text-sm">
          <p>
            Send this link privately to <strong className="font-semibold">{inviteData.employee?.name}</strong> ({inviteData.employee?.email}). It works once and expires {inviteData.expiresAt ? new Date(inviteData.expiresAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "in 7 days"}.
          </p>
          <div className="flex items-center gap-2">
            <input type="text" readOnly aria-label="Password setup link" value={inviteData.inviteUrl || ""} onClick={(e) => e.target.select()} className="ui-field min-w-0 flex-1" />
            <Button variant="primary" onClick={handleCopy}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? "Copied" : "Copy link"}</Button>
          </div>
          <p className="text-xs text-slate-500">No email is sent automatically. Creating another link cancels this one.</p>
          <FormActions><Button onClick={onClose}>Done</Button></FormActions>
        </div>
      )}
    </Modal>
  );
};

export default InviteLinkModal;
