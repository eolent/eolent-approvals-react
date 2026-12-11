import { useCallback } from "react";
import { useCulture } from "@eolent/shell";

/** A date and time written for the reader's culture (`2026-12-11T09:30:00Z` as `Dec 11, 2026, 9:30 AM`); a value that is not a date is returned as it is, and none is an empty text. */
export function useDateTime(): (value: string | null | undefined) => string {
  const culture = useCulture();
  return useCallback(
    (value) => {
      if (value === null || value === undefined) {
        return "";
      }
      const time = new Date(value);
      return Number.isNaN(time.getTime())
        ? value
        : new Intl.DateTimeFormat(culture, { dateStyle: "medium", timeStyle: "short" }).format(time);
    },
    [culture],
  );
}

/** The short form of a person's id for a place where the API gives no name: the first eight characters, with the whole id as the title of the element that shows it. */
export function shortId(id: string): string {
  return id.slice(0, 8);
}
