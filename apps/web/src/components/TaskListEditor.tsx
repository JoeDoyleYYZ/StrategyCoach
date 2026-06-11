import { FormEvent, useState } from "react";
import type { TaskRecord } from "@strategy-coach/shared";
import { api, ApiError } from "../api/client";

interface TaskListEditorProps {
  assessmentId: string;
  tasks: TaskRecord[];
  onTasksChange: (tasks: TaskRecord[]) => void;
}

interface TaskDraft {
  title: string;
  description: string;
}

const EMPTY_DRAFT: TaskDraft = { title: "", description: "" };

export function TaskListEditor({
  assessmentId,
  tasks,
  onTasksChange,
}: TaskListEditorProps) {
  const [draft, setDraft] = useState<TaskDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<TaskDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return;

    setBusy(true);
    setError(null);
    try {
      const created = await api.createTask(assessmentId, {
        title: draft.title.trim(),
        description: draft.description.trim() || undefined,
        source: "manual",
      });
      onTasksChange([...tasks, created]);
      setDraft(EMPTY_DRAFT);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add task");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(task: TaskRecord) {
    setEditingId(task.id);
    setEditDraft({
      title: task.title,
      description: task.description ?? "",
    });
  }

  async function saveEdit(taskId: string) {
    setBusy(true);
    setError(null);
    try {
      const updated = await api.updateTask(assessmentId, taskId, {
        title: editDraft.title.trim(),
        description: editDraft.description.trim() || undefined,
      });
      onTasksChange(tasks.map((t) => (t.id === taskId ? updated : t)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update task");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(taskId: string) {
    setBusy(true);
    setError(null);
    try {
      await api.deleteTask(assessmentId, taskId);
      onTasksChange(tasks.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete task");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="task-list-editor">
      <h2>Tasks</h2>
      <p className="panel-lead">Add work items manually — they sync on save.</p>

      {error && <p className="form-error">{error}</p>}

      <ul className="task-list">
        {tasks.length === 0 && (
          <li className="empty-state">No tasks yet. Add your first item below.</li>
        )}
        {tasks.map((task) => (
          <li key={task.id} className="task-list-item">
            {editingId === task.id ? (
              <div className="task-edit-form">
                <input
                  value={editDraft.title}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, title: e.target.value }))
                  }
                  placeholder="Task title"
                />
                <textarea
                  value={editDraft.description}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, description: e.target.value }))
                  }
                  placeholder="Description (optional)"
                  rows={2}
                />
                <div className="task-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => saveEdit(task.id)}
                    disabled={busy || !editDraft.title.trim()}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <strong>{task.title}</strong>
                {task.description && <p>{task.description}</p>}
                {task.horizon && (
                  <span className="task-meta">Horizon: {task.horizon.replace("_", " ")}</span>
                )}
                <div className="task-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => startEdit(task)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(task.id)}
                    disabled={busy}
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <form className="task-add-form" onSubmit={handleAdd}>
        <h3>Add task</h3>
        <input
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="Task title"
          required
        />
        <textarea
          value={draft.description}
          onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
          placeholder="Description (optional)"
          rows={2}
        />
        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={busy || !draft.title.trim()}
        >
          Add task
        </button>
      </form>
    </aside>
  );
}
