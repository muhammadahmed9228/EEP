// How a plan's 100% is shared between its goals, largest shade first.
export const weightShade = (index) => ["#2a3642", "#71859a", "#b9c3cd"][index % 3];

export default function WeightBar({ goals = [] }) {
  const weighted = goals.filter((goal) => Number(goal.weight) > 0);
  if (weighted.length < 2) return null;
  return (
    <div className="ui-stack !h-1.5" aria-hidden="true">
      {weighted.map((goal, index) => <span key={goal.templateId || index} style={{ flex: `${Number(goal.weight)} 1 0`, background: weightShade(index) }} />)}
    </div>
  );
}
