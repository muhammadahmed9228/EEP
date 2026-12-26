// One meaning per state across the product: the same word always gets the same tone.
export const STATUS_TONES = {
  active: "success",
  approved: "success",
  authorized: "success",
  completed: "success",
  linked: "success",
  on_time: "success",
  ready: "success",
  checked_in: "success",
  verified: "success",
  checked_out: "info",
  pending: "warning",
  invited: "warning",
  completed_late: "warning",
  late: "warning",
  early_checkout: "warning",
  attendance_not_linked: "warning",
  overdue: "danger",
  rejected: "danger",
};

export const statusTone = (status) =>
  STATUS_TONES[String(status || "").trim().toLowerCase().replace(/[\s-]+/g, "_")] || "neutral";
