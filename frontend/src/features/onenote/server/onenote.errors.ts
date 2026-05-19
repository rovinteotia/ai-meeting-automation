export class OneNotePermissionError extends Error {
  constructor(message = "OneNote access was denied.") {
    super(message);
    this.name = "OneNotePermissionError";
  }
}
