import { z } from "zod";
import { hostFromQuery } from "@/domain/app";

const MAX_QUERY_LENGTH = 200;
const APP_NAME = /^[\p{L}\p{N} .\-&+'()]+$/u;

export const runRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Type an app name or its website address.")
    .max(MAX_QUERY_LENGTH, "That's too long for an app name.")
    .refine((query) => APP_NAME.test(query) || hostFromQuery(query) !== null, "Use an app name or its website address."),
  force: z.boolean().default(false),
});
