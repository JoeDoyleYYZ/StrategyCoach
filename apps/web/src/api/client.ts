import type {
  AssessmentPhase,
  AssessmentState,
  AssessmentStatus,
  MatrixPayload,
  OutcomeLog,
  Recommendation,
  TaskRecord,
  UserName,
} from "@strategy-coach/shared";

const API_BASE =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") ??
  (import.meta.env.DEV ? "/api" : "http://localhost:3001");

export interface HealthResponse {
  status: string;
  timestamp: string;
  services: {
    api: string;
    database: string;
  };
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssessmentSummary {
  id: string;
  userId: string;
  quarterLabel: string;
  status: AssessmentStatus;
  currentPhase: AssessmentPhase;
  agentId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
}

export interface CreateAssessmentInput {
  quarterLabel: string;
}

export interface UpdateAssessmentInput {
  currentPhase?: AssessmentPhase;
  status?: AssessmentStatus;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  source?: TaskRecord["source"];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  horizon?: TaskRecord["horizon"];
  strategicness?: number;
  relevance?: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const DEV_USER_ID_KEY = "sc_dev_user_id";

function getDevUserId(): string | null {
  try {
    return localStorage.getItem(DEV_USER_ID_KEY);
  } catch {
    return null;
  }
}

export function setDevUserId(userId: string): void {
  localStorage.setItem(DEV_USER_ID_KEY, userId);
}

export function clearDevUserId(): void {
  localStorage.removeItem(DEV_USER_ID_KEY);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const devUserId = getDevUserId();
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(devUserId ? { "X-Dev-User-Id": devUserId } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(body.error ?? response.statusText, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function getWebSocketUrl(assessmentId: string): string {
  const base = API_BASE.replace(/^http/, "ws");
  return `${base}/assessments/${assessmentId}/chat`;
}

export const api = {
  getHealth: () => request<HealthResponse>("/health"),

  devSignIn: async (email: string) => {
    const user = await request<User>("/auth/dev", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    setDevUserId(user.id);
    return user;
  },

  getCurrentUser: () => request<User>("/users/me"),

  updateCurrentUser: (data: { name: UserName }) =>
    request<User>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  listAssessments: () => request<AssessmentSummary[]>("/assessments"),

  createAssessment: (data: CreateAssessmentInput) =>
    request<AssessmentState>("/assessments", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getAssessment: (id: string) => request<AssessmentState>(`/assessments/${id}`),

  updateAssessment: (id: string, data: UpdateAssessmentInput) =>
    request<AssessmentState>(`/assessments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  createTask: (assessmentId: string, data: CreateTaskInput) =>
    request<TaskRecord>(`/assessments/${assessmentId}/tasks`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateTask: (
    assessmentId: string,
    taskId: string,
    data: UpdateTaskInput,
  ) =>
    request<TaskRecord>(`/assessments/${assessmentId}/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteTask: (assessmentId: string, taskId: string) =>
    request<void>(`/assessments/${assessmentId}/tasks/${taskId}`, {
      method: "DELETE",
    }),

  getMatrix: (assessmentId: string) =>
    request<MatrixPayload>(`/assessments/${assessmentId}/matrix`),

  adjustMatrix: (
    assessmentId: string,
    taskId: string,
    x: number,
    y: number,
  ) =>
    request<MatrixPayload>(`/assessments/${assessmentId}/matrix/adjust`, {
      method: "POST",
      body: JSON.stringify({ taskId, x, y, source: "drag" }),
    }),

  getRecommendations: (assessmentId: string) =>
    request<{ recommendations: Recommendation[] }>(
      `/assessments/${assessmentId}/recommendations`,
    ),

  getOutcomes: (assessmentId: string) =>
    request<{ outcomes: OutcomeLog[] }>(
      `/assessments/${assessmentId}/outcomes`,
    ),

  exportAssessment: async (assessmentId: string): Promise<void> => {
    const devUserId = getDevUserId();
    const response = await fetch(`${API_BASE}/assessments/${assessmentId}/export`, {
      credentials: "include",
      headers: devUserId ? { "X-Dev-User-Id": devUserId } : {},
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      throw new ApiError(body.error ?? response.statusText, response.status);
    }
    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] ?? `assessment-${assessmentId}.json`;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  },
};
