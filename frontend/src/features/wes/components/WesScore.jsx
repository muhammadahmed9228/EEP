import { Link } from "react-router-dom";
import { Check, Minus } from "lucide-react";

const points = (score, weight) => (typeof score === "number" ? Number(((score * weight) / 100).toFixed(1)) : null);
const percent = (value) => (typeof value === "number" ? `${value}%` : "—");

function Component({ color, name, basis, score, weight }) {
  const value = points(score, weight);
  return (
    <tr>
      <th scope="row" className="py-2.5 pr-4 text-left font-normal">
        <span className="flex items-start gap-2.5">
          <i className="mt-1.5 h-2 w-2 shrink-0 rounded-[2px]" style={{ background: color }} />
          <span><span className="block font-medium">{name}</span><span className="block text-xs text-slate-500">{basis}</span></span>
        </span>
      </th>
      <td className={`px-2 text-right whitespace-nowrap sm:px-4 ${score == null ? "text-slate-400" : ""}`}>{percent(score)}</td>
      <td className="px-2 text-right whitespace-nowrap text-slate-500 sm:px-4">× {weight}%</td>
      <td className={`pl-2 text-right font-semibold sm:pl-4 ${value == null ? "text-slate-400" : ""}`}>{value ?? "—"}</td>
    </tr>
  );
}

// Spells out what the calculation still needs, in the order it has to happen.
function requirements({ goalPlanStatus, reason, asanaScore, goalScore }, manage) {
  const plans = manage ? "/goals/approvals" : "/goals/my";
  const badWeights = /invalid weights/i.test(reason || "");
  const noTasks = /no asana tasks/i.test(reason || "");
  const unknownTimes = /unknown completion/i.test(reason || "");
  const plan = {
    missing: ["No monthly goal plan has been submitted for this month.", manage ? "Review plans" : "Create a plan", manage ? plans : "/goals/select"],
    pending: ["The monthly goal plan is waiting for approval.", manage ? "Review plan" : "View my plan", plans],
    rejected: ["Changes were requested. The plan has to be revised and approved.", manage ? "Review plans" : "Revise my plan", plans],
  }[goalPlanStatus];
  return [
    { label: "Approved monthly goal plan", done: goalPlanStatus === "approved" && !badWeights, detail: badWeights ? "The approved plan needs 3 goals with weights adding up to 100%." : plan?.[0] || "Goals and weights are approved.", action: badWeights ? ["Review plans", plans] : plan && [plan[1], plan[2]] },
    { label: "Reported goal progress", done: typeof goalScore === "number", detail: typeof goalScore === "number" ? `${goalScore}% weighted progress.` : "Counted once the plan is approved." },
    {
      label: "Asana tasks due this month",
      done: typeof asanaScore === "number",
      detail: noTasks
        ? "No visible tasks are due this month, so there is no on-time rate."
        : unknownTimes
          ? "Some completed tasks have no completion time, so the on-time rate would be wrong."
          : typeof asanaScore === "number" ? `${asanaScore}% on time.` : "Checked after the goal plan is approved.",
      action: (noTasks || unknownTimes) && ["Open Task Performance", "/asana-stats"],
    },
  ];
}

export default function WesScore({ wesData, isUnavailable, manage }) {
  const { asanaScore, goalScore, asanaSummary, goalPlanStatus, reason, score } = wesData;
  const asanaWeight = wesData.weights?.asana ?? 50;
  const goalsWeight = wesData.weights?.goals ?? 50;
  const available = !isUnavailable && typeof score === "number";
  const asanaPoints = points(asanaScore, asanaWeight);
  const goalPoints = points(goalScore, goalsWeight);

  return (
    <section className="ui-panel grid overflow-hidden lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="ui-ink flex flex-col justify-center !rounded-none p-6">
        <h2 className="metric-label">Score for {wesData.month}</h2>
        {available ? (
          <>
            <p className="mt-1 text-[60px] leading-none font-semibold tracking-[-0.05em] text-brand tabular-nums">{score}%</p>
            <p className="ink-muted mt-4 text-sm">Provisional. It changes as tasks and goal progress are updated.</p>
          </>
        ) : (
          <>
            <p className="mt-1 text-[26px] font-semibold tracking-tight">Not available yet</p>
            <p className="ink-muted mt-2 text-sm">{reason || "An approved monthly plan and Asana task timing are required."}</p>
          </>
        )}
      </div>

      {available ? (
        <div className="p-5 sm:p-6">
          <div className="ui-stack !h-3.5" role="img" aria-label={`Asana contributes ${asanaPoints} points and goals ${goalPoints} points out of 100`}>
            <span title={`Asana on-time rate: ${asanaPoints} points`} style={{ width: `${asanaPoints}%`, background: "var(--series-asana)" }} />
            <span title={`Monthly goals: ${goalPoints} points`} style={{ width: `${goalPoints}%`, background: "var(--series-goals)" }} />
          </div>
          <div className="mt-1 flex justify-between text-xs text-slate-500 tabular-nums"><span>0</span><span>100</span></div>
          <table className="mt-1 w-full text-sm">
            <thead className="text-xs whitespace-nowrap text-slate-500">
              <tr>
                <th scope="col" className="py-1.5 text-left font-medium">Component</th>
                <th scope="col" className="px-2 text-right font-medium sm:px-4">Result</th>
                <th scope="col" className="px-2 text-right font-medium sm:px-4">Weight</th>
                <th scope="col" className="pl-2 text-right font-medium sm:pl-4">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 border-t border-slate-200">
              <Component color="var(--series-asana)" name="Asana on-time rate" basis={asanaSummary ? `${asanaSummary.onTime ?? 0} of ${asanaSummary.total} tasks on time` : "Tasks due this month"} score={asanaScore} weight={asanaWeight} />
              <Component color="var(--series-goals)" name="Monthly goals" basis="Weighted progress, quarterly goals excluded" score={goalScore} weight={goalsWeight} />
            </tbody>
            <tfoot className="border-t-2 border-slate-300 font-semibold">
              <tr><th scope="row" colSpan={3} className="pt-2.5 text-left font-semibold">WES</th><td className="pt-2.5 text-right">{score}</td></tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div>
          <h3 className="px-5 pt-5 text-sm font-semibold">What the score needs</h3>
          <ul className="divide-y divide-slate-100 px-5 pb-2">
            {requirements({ goalPlanStatus, reason, asanaScore, goalScore }, manage).map(({ label, done, detail, action }) => (
              <li key={label} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
                {done ? <Check aria-label="Done" className="h-4 w-4 shrink-0 text-emerald-600" /> : <Minus aria-label="Missing" className="h-4 w-4 shrink-0 text-slate-400" />}
                <span className="min-w-0 flex-1 basis-60"><span className="block font-medium">{label}</span><span className="block text-slate-500">{detail}</span></span>
                {action && <Link className="ui-button" to={action[1]}>{action[0]}</Link>}
              </li>
            ))}
          </ul>
          <p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">WES = Asana on-time rate × {asanaWeight}% + monthly goals × {goalsWeight}%. No score is shown until both halves are known.</p>
        </div>
      )}
    </section>
  );
}
