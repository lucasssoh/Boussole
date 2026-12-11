/**
 * The number of each session as the learner sees it everywhere else: the digits of its ID after
 * its letters (s61 → 61, x151 → 151), the number its file carries too. An ID without digits takes
 * its place in the track, 1 for the first.
 */
export function sessionNumbers(ids: readonly string[]): Map<string, number> {
  return new Map(
    ids.map((id, index) => {
      const digits = /^[^\d]*(\d+)/.exec(id);
      return [id, digits ? Number(digits[1]) : index + 1] as const;
    }),
  );
}

/** The numbers of the sessions of a chapter: « 61 » for one, « 61–69 » from the first to the last. */
export function numberRange(numbers: readonly number[]): string | undefined {
  if (numbers.length === 0) {
    return undefined;
  }
  return numbers.length === 1 ? String(numbers[0]) : `${numbers[0]}–${numbers[numbers.length - 1]}`;
}
