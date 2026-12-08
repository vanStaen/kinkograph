/** The minimum major version of an "engines.node" range such as ">=22". */
export const minimumNodeMajor = (enginesNode) => {
  const match = /^\s*>=\s*(\d+)/.exec(enginesNode ?? "");
  return match ? Number(match[1]) : null;
};

export const isNodeVersionSupported = (version, enginesNode) => {
  const minimum = minimumNodeMajor(enginesNode);
  const major = Number(/^v?(\d+)/.exec(version)?.[1]);
  return minimum === null || major >= minimum;
};
