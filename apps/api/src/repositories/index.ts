export { AssessmentRepository } from "./assessment-repository.js";
export { ChatMessageRepository } from "./chat-message-repository.js";
export { LearningHintRepository } from "./learning-hint-repository.js";
export { MatrixAdjustmentRepository } from "./matrix-adjustment-repository.js";
export { OutcomeLogRepository } from "./outcome-log-repository.js";
export { RecommendationRepository } from "./recommendation-repository.js";
export { TaskRepository } from "./task-repository.js";
export { UserRepository } from "./user-repository.js";

import { AssessmentRepository } from "./assessment-repository.js";
import { ChatMessageRepository } from "./chat-message-repository.js";
import { LearningHintRepository } from "./learning-hint-repository.js";
import { MatrixAdjustmentRepository } from "./matrix-adjustment-repository.js";
import { OutcomeLogRepository } from "./outcome-log-repository.js";
import { RecommendationRepository } from "./recommendation-repository.js";
import { TaskRepository } from "./task-repository.js";
import { UserRepository } from "./user-repository.js";

export interface Repositories {
  users: UserRepository;
  assessments: AssessmentRepository;
  tasks: TaskRepository;
  chatMessages: ChatMessageRepository;
  matrixAdjustments: MatrixAdjustmentRepository;
  recommendations: RecommendationRepository;
  outcomeLogs: OutcomeLogRepository;
  learningHints: LearningHintRepository;
}

export function createRepositories(): Repositories {
  return {
    users: new UserRepository(),
    assessments: new AssessmentRepository(),
    tasks: new TaskRepository(),
    chatMessages: new ChatMessageRepository(),
    matrixAdjustments: new MatrixAdjustmentRepository(),
    recommendations: new RecommendationRepository(),
    outcomeLogs: new OutcomeLogRepository(),
    learningHints: new LearningHintRepository(),
  };
}
