import { describe, expect, it } from "vitest";

import { APP_CONFIG, ROUTES } from "@/shared/config/constants";
import type { OneDriveDriveItem } from "@/features/onedrive/types";
import {
  buildOneDriveFolderHref,
  getOneDriveFilesForFolder,
  getSupportedOneDriveFolder,
  isSupportedOneDriveFolder,
} from "./folders";

function createFile(id: string, name: string): OneDriveDriveItem {
  return {
    id,
    name,
    lastModifiedDateTime: "2026-05-25T00:00:00.000Z",
    size: 1024,
    webUrl: `https://example.test/${id}`,
  };
}

describe("OneDrive folder helpers", () => {
  it("accepts only supported centralized folder names", () => {
    expect(isSupportedOneDriveFolder(APP_CONFIG.ONEDRIVE_FOLDER)).toBe(true);
    expect(isSupportedOneDriveFolder(APP_CONFIG.TRANSCRIPTS_FOLDER)).toBe(true);
    expect(isSupportedOneDriveFolder(APP_CONFIG.TASKS_FOLDER)).toBe(true);
    expect(getSupportedOneDriveFolder("Random")).toBeNull();
  });

  it("builds folder routes from centralized route constants", () => {
    expect(buildOneDriveFolderHref()).toBe(ROUTES.ONEDRIVE_FOLDER);
    expect(buildOneDriveFolderHref(APP_CONFIG.TRANSCRIPTS_FOLDER)).toBe(
      `${ROUTES.ONEDRIVE_FOLDER}?folder=Transcripts`
    );
  });

  it("selects files by supported folder without hardcoded branches", () => {
    const summary = [createFile("summary", "Summary.md")];
    const transcript = [createFile("transcript", "Transcript.md")];
    const task = [createFile("task", "Task.md")];

    expect(
      getOneDriveFilesForFolder(APP_CONFIG.TRANSCRIPTS_FOLDER, {
        [APP_CONFIG.ONEDRIVE_FOLDER]: summary,
        [APP_CONFIG.TRANSCRIPTS_FOLDER]: transcript,
        [APP_CONFIG.TASKS_FOLDER]: task,
      })
    ).toBe(transcript);
  });
});
