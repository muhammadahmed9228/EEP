import { Button } from "./DesignSystem";
import Modal from "./Modal";

const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm action",
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
}) => (
  <Modal isOpen={isOpen} onClose={loading ? () => {} : onClose} title={title} size="sm">
    <p className="text-sm text-slate-600">{message}</p>
    <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
      <Button onClick={onClose} disabled={loading}>{cancelLabel}</Button>
      <Button variant={variant === "danger" ? "danger" : "primary"} onClick={onConfirm} disabled={loading}>
        {loading ? "Processing..." : confirmLabel}
      </Button>
    </div>
  </Modal>
);

export default ConfirmDialog;
