export const fingerprintSimilarity = (hash1, hash2) => {
  let similarity = 0;
  const hash1Array = hash1.split("");
  hash1Array.forEach((bit, index) => {
    // eslint-disable-next-line
    hash2[index] === bit ? similarity++ : null;
  });
  return parseInt((similarity / hash1.length) * 100);
};
