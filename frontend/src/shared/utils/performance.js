// Display the same weighted percentage used by monthly goal reporting.
export function weightedReportedProgress(goals = []) {
  return Math.round(goals.reduce((sum, goal) => sum + (Number(goal.progressPct) || 0) * (Number(goal.weight) || 0) / 100, 0) * 100) / 100;
}
