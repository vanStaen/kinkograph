export const getBucketId = (bucket) => {
  if (bucket === "photos") {
    return process.env.S3_BUCKET_PHOTOS;
  } else if (bucket === "users") {
    return process.env.S3_BUCKET_USERS;
  }
};
