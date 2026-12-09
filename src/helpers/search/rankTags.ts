export interface TagCount {
  tag: string;
  occur: number;
}

export interface RankedTag extends TagCount {
  // Where the query starts in the tag, -1 when the query is empty
  matchIndex: number;
}

/**
 * The tags to suggest for a query, best first. The match ignores case and
 * accents. Tags starting with the query come first, then tags with a word
 * starting with it, then tags containing it; each group by number of pictures.
 * Tags already selected are left out.
 */
export const rankTags = (
  tags: TagCount[],
  query: string,
  selected: string[] = [],
  limit = 8,
): RankedTag[] => {
  const needle = normalize(query.trim());
  const taken = new Set(selected.map(normalize));
  const ranked: (RankedTag & { rank: number })[] = [];
  for (const { tag, occur } of tags) {
    if (!tag) continue;
    const haystack = normalize(tag);
    if (taken.has(haystack)) continue;
    if (!needle) {
      ranked.push({ tag, occur, matchIndex: -1, rank: 0 });
      continue;
    }
    const matchIndex = haystack.indexOf(needle);
    if (matchIndex === -1) continue;
    const rank =
      matchIndex === 0
        ? 0
        : /[\s\-_/]/.test(haystack.charAt(matchIndex - 1))
          ? 1
          : 2;
    ranked.push({ tag, occur, matchIndex, rank });
  }
  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      b.occur - a.occur ||
      a.tag.localeCompare(b.tag, undefined, { sensitivity: "base" }),
  );
  return ranked.slice(0, limit).map(({ tag, occur, matchIndex }) => ({
    tag,
    occur,
    matchIndex,
  }));
};

// Lower case, without accents, keeping one character per character so that
// indexes found in the normalized string are valid in the original one.
export const normalize = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
