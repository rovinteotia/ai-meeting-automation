import { z } from "zod";

export const createOneNoteNotebookSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "A notebook name is required.")
    .max(128, "Notebook name must be 128 characters or fewer.")
    .refine(
      (value) => !/[?*/:<>|'"]/.test(value),
      'Notebook name cannot contain these characters: ? * / : < > | \' "'
    ),
});

export type CreateOneNoteNotebookSchema = z.infer<typeof createOneNoteNotebookSchema>;
