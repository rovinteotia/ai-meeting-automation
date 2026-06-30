export class OneNotePermissionError extends Error {
  constructor(message = "OneNote access was denied.") {
    super(message);
    this.name = "OneNotePermissionError";
  }
}

export class OneNoteNotebookNotFoundInDriveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OneNoteNotebookNotFoundInDriveError";
  }
}
