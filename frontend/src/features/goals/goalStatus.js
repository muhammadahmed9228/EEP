const statuses = {
  pending: { label: "Awaiting review", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Changes requested", tone: "danger" },
};

export const planStatus = (status) => statuses[String(status || "pending").toLowerCase()] || statuses.pending;
