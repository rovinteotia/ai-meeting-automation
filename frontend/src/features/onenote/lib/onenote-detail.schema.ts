import { z } from "zod";

export const createOneNoteSectionSchema = z.object({
  notebookId: z.string().trim().min(1, "Notebook ID is required."),
  displayName: z
    .string()
    .trim()
    .min(1, "A section name is required.")
    .max(80, "Section name must be 80 characters or fewer.")
    .refine(
      (value) => !/[?*\\/:<>|&#"%~]/.test(value),
      "Section name contains unsupported characters."
    ),
});

export const createOneNotePageSchema = z.object({
  sectionId: z.string().trim().min(1, "Section ID is required."),
  title: z
    .string()
    .trim()
    .min(1, "A page title is required.")
    .max(120, "Page title must be 120 characters or fewer."),
});
