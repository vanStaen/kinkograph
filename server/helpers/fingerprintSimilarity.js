/** Percentage (0-100) of identical bits between two binary fingerprints. */
export const fingerprintSimilarity = (hash1, hash2) => {
  let similarity = 0;
  for (let index = 0; index < hash1.length; index++) {
    if (hash2[index] === hash1[index]) {
      similarity++;
    }
  }
  return Math.floor((similarity / hash1.length) * 100);
};
