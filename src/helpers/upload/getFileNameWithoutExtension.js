export const getFileNameWithoutExtension = (fullname) => {
  const lastDotIndex = fullname.lastIndexOf(".");
  return lastDotIndex > -1
    ? fullname.substring(0, lastDotIndex)
    : fullname;
};
