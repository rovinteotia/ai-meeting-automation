"use server";

import {
  createOneNoteNotebookAction as _createOneNoteNotebookAction,
  updateOneNoteNotebookAction as _updateOneNoteNotebookAction,
  deleteOneNoteNotebookAction as _deleteOneNoteNotebookAction,
} from "@/features/onenote/actions/onenote-notebook.action";

import {
  createOneNoteSectionAction as _createOneNoteSectionAction,
  deleteOneNoteSectionAction as _deleteOneNoteSectionAction,
  createOneNotePageAction as _createOneNotePageAction,
  deleteOneNotePageAction as _deleteOneNotePageAction,
  updateOneNotePageTitleAction as _updateOneNotePageTitleAction,
  updateOneNotePageContentAction as _updateOneNotePageContentAction,
} from "@/features/onenote/actions/onenote-page.action";

export async function createOneNoteNotebookAction(...args: Parameters<typeof _createOneNoteNotebookAction>) {
  return _createOneNoteNotebookAction(...args);
}

export async function updateOneNoteNotebookAction(...args: Parameters<typeof _updateOneNoteNotebookAction>) {
  return _updateOneNoteNotebookAction(...args);
}

export async function deleteOneNoteNotebookAction(...args: Parameters<typeof _deleteOneNoteNotebookAction>) {
  return _deleteOneNoteNotebookAction(...args);
}

export async function createOneNoteSectionAction(...args: Parameters<typeof _createOneNoteSectionAction>) {
  return _createOneNoteSectionAction(...args);
}

export async function deleteOneNoteSectionAction(...args: Parameters<typeof _deleteOneNoteSectionAction>) {
  return _deleteOneNoteSectionAction(...args);
}

export async function createOneNotePageAction(...args: Parameters<typeof _createOneNotePageAction>) {
  return _createOneNotePageAction(...args);
}

export async function deleteOneNotePageAction(...args: Parameters<typeof _deleteOneNotePageAction>) {
  return _deleteOneNotePageAction(...args);
}

export async function updateOneNotePageTitleAction(...args: Parameters<typeof _updateOneNotePageTitleAction>) {
  return _updateOneNotePageTitleAction(...args);
}

export async function updateOneNotePageContentAction(...args: Parameters<typeof _updateOneNotePageContentAction>) {
  return _updateOneNotePageContentAction(...args);
}
