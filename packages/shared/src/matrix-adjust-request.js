import { z } from "zod";
export const MatrixAdjustRequestSchema = z.object({
    taskId: z.string().uuid(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    source: z.enum(["drag", "chat", "agent"]).default("drag"),
});
//# sourceMappingURL=matrix-adjust-request.js.map