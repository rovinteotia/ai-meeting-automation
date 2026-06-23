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

export const deleteOneNoteSectionSchema = z.object({
  sectionId: z.string().trim().min(1, "Section ID is required."),
});

export const deleteOneNotePageSchema = z.object({
  pageId: z.string().trim().min(1, "Page ID is required."),
});

export const updateOneNotePageTitleSchema = z.object({
  pageId: z.string().trim().min(1, "Page ID is required."),
  title: z
    .string()
    .trim()
    .min(1, "A page title is required.")
    .max(120, "Page title must be 120 characters or fewer."),
});

export const updateOneNotePageContentSchema = z.object({
  pageId: z.string().trim().min(1, "Page ID is required."),
  content: z
    .string()
    .max(20_000, "Page content must be 20,000 characters or fewer."),
});
