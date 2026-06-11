import { z } from "zod";

export const UserNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(100, "Name must be at most 100 characters");

export type UserName = z.infer<typeof UserNameSchema>;
