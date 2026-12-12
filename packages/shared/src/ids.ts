import { ulid } from "ulid";
import { z } from "zod";

/** New record ID: a ULID (26 chars, time-sortable). Never expose auto-increment integers. */
export function newId(): string {
  return ulid();
}

export const Id = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, "Invalid ID");
