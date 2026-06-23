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

export const updateOneNoteNotebookSchema = z.object({
  notebookId: z.string().trim().min(1, "Notebook ID is required."),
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

export const deleteOneNoteNotebookSchema = z.object({
  notebookId: z.string().trim().min(1, "Notebook ID is required."),
  /** Display name required to locate the notebook as a OneDrive DriveItem. */
  displayName: z.string().trim().min(1, "Notebook display name is required."),
});
