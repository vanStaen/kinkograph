// Finds the pictures that are not flagged 18+ but probably should be, for
// the admin "+18" tab. Nothing here looks at the pixels themselves: the
// signals are what the admins already decided on the other pictures.
//
// - keyword: a tag that names explicit content (nude, sex...)
// - tag: a tag that is mostly found on 18+ pictures (learnt from the
//   pictures already flagged)
// - similar: the picture looks like (near duplicate of) an 18+ picture,
//   from their fingerprints
//
// Each signal gives a score between 0 and 1; a picture gets the best of
// them, and is flagged from MIN_SCORE.

/** Words that, in a tag, name explicit content (lower case) */
export const EXPLICIT_WORDS = [
  "18+",
  "nsfw",
  "xxx",
  "porn",
  "porno",
  "explicit",
  "nude",
  "nudes",
  "nudity",
  "naked",
  "topless",
  "bottomless",
  "sex",
  "sexual",
  "intercourse",
  "erotic",
  "erotica",
  "genitals",
  "genital",
  "penis",
  "cock",
  "dick",
  "erection",
  "vagina",
  "vulva",
  "pussy",
  "clit",
  "labia",
  "nipple",
  "nipples",
  "breasts",
  "boobs",
  "tits",
  "anal",
  "anus",
  "blowjob",
  "fellatio",
  "cunnilingus",
  "masturbation",
  "orgasm",
  "cum",
  "cumshot",
  "dildo",
  "vibrator",
  "fisting",
  "pegging",
  "hardcore",
];

const EXPLICIT = new Set(EXPLICIT_WORDS);

// A tag counts as "18+" once at least this share of its pictures are
// flagged, over at least MIN_ADULT_PICTURES pictures
export const MIN_TAG_RATIO = 0.6;
export const MIN_ADULT_PICTURES = 2;
// Smoothing: a tag on few pictures gets a lower score than its raw share
const TAG_PRIOR = 2;
// A picture at least this similar (in %) to an 18+ picture is flagged
export const MIN_SIMILARITY = 90;
export const KEYWORD_SCORE = 0.95;
// Pictures under this score are not flagged
export const MIN_SCORE = 0.5;

/** Tags as a list (the column holds a JSON array), [] when unreadable */
export const parseTags = (tags) => {
  try {
    const parsed = JSON.parse(tags);
    return Array.isArray(parsed)
      ? parsed.filter((tag) => typeof tag === "string")
      : [];
  } catch {
    return [];
  }
};

/** The explicit word in a tag ("Nude art" → "nude"), or null */
export const explicitWordOf = (tag) => {
  const lower = tag.toLowerCase().trim();
  if (EXPLICIT.has(lower)) return lower;
  const words = lower.split(/[^a-z0-9+]+/).filter(Boolean);
  return words.find((word) => EXPLICIT.has(word)) ?? null;
};

/**
 * For each tag (lower case), how many pictures have it and how many of
 * them are flagged 18+.
 */
export const tagStatistics = (pictures) => {
  const stats = new Map();
  pictures.forEach((picture) => {
    const tags = new Set(parseTags(picture.tags).map((t) => t.toLowerCase()));
    tags.forEach((tag) => {
      const stat = stats.get(tag) ?? { total: 0, adult: 0 };
      stat.total++;
      if (picture.adult_content) stat.adult++;
      stats.set(tag, stat);
    });
  });
  return stats;
};

/** How much a tag points to 18+ content (0-1), from its statistics */
export const tagScore = ({ total, adult }) => {
  if (adult < MIN_ADULT_PICTURES || adult / total < MIN_TAG_RATIO) return 0;
  return adult / (total + TAG_PRIOR);
};

// A fingerprint ("0101...") as 32-bit words, to compare them fast
const toWords = (fingerprint) => {
  const words = [];
  for (let index = 0; index < fingerprint.length; index += 32) {
    words.push(parseInt(fingerprint.slice(index, index + 32), 2) >>> 0);
  }
  return words;
};

const popcount = (value) => {
  let v = value - ((value >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
};

const isFingerprint = (value) =>
  typeof value === "string" && value.length > 0 && /^[01]+$/.test(value);

/**
 * Same as fingerprintSimilarity (the % of identical bits), on fingerprints
 * already split in words.
 */
const similarityOf = (a, b, length) => {
  let different = 0;
  for (let index = 0; index < a.length; index++) {
    different += popcount((a[index] ^ b[index]) >>> 0);
  }
  return Math.floor(((length - different) / length) * 100);
};

/**
 * The pictures that are not flagged 18+ but probably should be, the most
 * likely first: { id, key, userId, tags, score, reasons }. A reason is one
 * of { type: "keyword", tag, word }, { type: "tag", tag, adult, total }
 * or { type: "similar", id, similarity }.
 *
 * `pictures`: the tagged pictures (id, key, userId, tags, adult_content,
 * adult_checked, fingerprint). The ones an admin already checked
 * (adult_checked) are never flagged.
 */
export const findAdultSuspects = (pictures, { minScore = MIN_SCORE } = {}) => {
  const stats = tagStatistics(pictures);

  // The fingerprints of the 18+ pictures, by length
  const adultPrints = pictures
    .filter((p) => p.adult_content && isFingerprint(p.fingerprint))
    .map((p) => ({
      id: p.id,
      length: p.fingerprint.length,
      words: toWords(p.fingerprint),
    }));

  const suspects = [];
  pictures.forEach((picture) => {
    if (picture.adult_content || picture.adult_checked) return;
    const reasons = [];
    let score = 0;

    parseTags(picture.tags).forEach((tag) => {
      const word = explicitWordOf(tag);
      if (word) {
        reasons.push({ type: "keyword", tag, word });
        score = Math.max(score, KEYWORD_SCORE);
      }
      const stat = stats.get(tag.toLowerCase());
      const fromTag = stat ? tagScore(stat) : 0;
      if (fromTag > 0) {
        reasons.push({
          type: "tag",
          tag,
          adult: stat.adult,
          total: stat.total,
        });
        score = Math.max(score, fromTag);
      }
    });

    if (isFingerprint(picture.fingerprint)) {
      const words = toWords(picture.fingerprint);
      let best = null;
      adultPrints.forEach((adult) => {
        if (adult.length !== picture.fingerprint.length) return;
        const similarity = similarityOf(words, adult.words, adult.length);
        if (
          similarity >= MIN_SIMILARITY &&
          (!best || similarity > best.similarity)
        ) {
          best = { type: "similar", id: adult.id, similarity };
        }
      });
      if (best) {
        reasons.push(best);
        score = Math.max(score, best.similarity / 100);
      }
    }

    if (reasons.length > 0 && score >= minScore) {
      suspects.push({
        id: picture.id,
        key: picture.key,
        userId: picture.userId ?? null,
        tags: picture.tags,
        score: Math.round(score * 100) / 100,
        reasons,
      });
    }
  });

  return suspects.sort((a, b) => b.score - a.score || b.id - a.id);
};
