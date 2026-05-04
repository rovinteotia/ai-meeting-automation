import { z } from "zod";

export const GraphChatSchema = z.object({
  id: z.string().min(1),
  chatType: z
    .enum(["oneOnOne", "group", "meeting", "unknownFutureValue"])
    .optional(),
  topic: z.string().nullable().optional(),
  createdDateTime: z.string().nullable().optional(),
  lastUpdatedDateTime: z.string().nullable().optional(),
  webUrl: z.string().nullable().optional(),
});

export const GraphCollectionResponseSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    value: z.array(item).optional(),
    "@odata.nextLink": z.string().optional(),
  });
