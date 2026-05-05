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

export const GraphChatMessageSchema = z.object({
  id: z.string().min(1),
  createdDateTime: z.string().nullable().optional(),
  from: z
    .object({
      user: z
        .object({
          displayName: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  body: z
    .object({
      content: z.string().nullable().optional(),
      contentType: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

export const GraphChatMemberSchema = z.object({
  id: z.string().optional().default(""),
  displayName: z.string().nullable().optional(),
  roles: z.array(z.string()).nullable().optional().default([]),
}).passthrough();

export const GraphCollectionResponseSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    value: z.array(item).optional(),
    "@odata.nextLink": z.string().optional(),
  });
