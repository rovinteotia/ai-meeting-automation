/**
 * Sanitizes a meeting subject and date into safe .md filenames for OneDrive.
 */
export function toFilenames(subject: string, startTime: string) {
  const safeSubject = subject.replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/ +/g, "_");
  const date = new Date(startTime).toISOString().slice(0, 10);
  return {
    summary: `${safeSubject}_${date}_Summary.md`,
    transcript: `${safeSubject}_${date}_Transcript.md`,
  };
}
