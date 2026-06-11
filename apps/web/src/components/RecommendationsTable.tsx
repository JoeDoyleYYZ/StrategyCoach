import type { Recommendation, TaskRecord } from "@strategy-coach/shared";

const TYPE_LABELS: Record<Recommendation["type"], string> = {
  delegate: "Delegate",
  automate: "Automate",
  focus: "Focus",
  defer: "Defer",
};

interface RecommendationsTableProps {
  recommendations: Recommendation[];
  tasks: TaskRecord[];
}

export function RecommendationsTable({
  recommendations,
  tasks,
}: RecommendationsTableProps) {
  const taskTitleById = new Map(tasks.map((task) => [task.id, task.title]));

  if (recommendations.length === 0) {
    return (
      <p className="empty-state">
        Recommendations will appear here once the coach generates them from your matrix.
      </p>
    );
  }

  return (
    <div className="recommendations-table-wrap">
      <table className="recommendations-table">
        <thead>
          <tr>
            <th scope="col">Task</th>
            <th scope="col">Action</th>
            <th scope="col">Recommendation</th>
          </tr>
        </thead>
        <tbody>
          {recommendations.map((rec) => (
            <tr key={rec.id}>
              <td className="recommendations-table__task">
                {taskTitleById.get(rec.taskId) ?? "Unknown task"}
              </td>
              <td className="recommendations-table__type">
                <span className={`rec-type rec-type-${rec.type}`}>
                  {TYPE_LABELS[rec.type]}
                </span>
              </td>
              <td className="recommendations-table__body">{rec.body}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
