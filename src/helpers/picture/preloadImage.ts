/** Resolves once the image at `url` is loaded (rejects if it fails to load). */
export const preloadImage = (url: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(url);
    image.onerror = () => reject(new Error(`Could not load image ${url}`));
    image.src = url;
  });
