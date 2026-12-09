import { useCallback, useEffect, useRef, useState } from "react";

import { getPicturesFromId } from "../../store/calls/getPicturesFromId";

export interface CollectionPicture {
  id: number;
  key: string;
  adult_content?: boolean;
  original_name?: string;
}

/**
 * The pictures of the collections, by id. `load(ids)` fetches the ones not
 * fetched yet, in one request; a picture the server doesn't send back (it
 * was deleted) stays missing.
 */
export const useCollectionPictures = () => {
  const [pictures, setPictures] = useState<Map<number, CollectionPicture>>(
    () => new Map(),
  );
  // Ids already asked for, so a picture is fetched only once
  const requested = useRef(new Set<number>());
  const [loadingCount, setLoadingCount] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async (ids: number[]) => {
    const missing = [...new Set(ids)].filter(
      (id) => !requested.current.has(id),
    );
    if (missing.length === 0) {
      return;
    }
    missing.forEach((id) => requested.current.add(id));
    setLoadingCount((count) => count + 1);
    try {
      const fetched: CollectionPicture[] =
        (await getPicturesFromId(missing)) ?? [];
      if (!mounted.current) return;
      setPictures((previous) => {
        const next = new Map(previous);
        fetched.forEach((picture) => next.set(picture.id, picture));
        return next;
      });
      setError(null);
    } catch (err) {
      console.error(err);
      // Ask for them again on the next load
      missing.forEach((id) => requested.current.delete(id));
      if (mounted.current) setError(err);
    }
    if (mounted.current) setLoadingCount((count) => count - 1);
  }, []);

  return { pictures, load, loading: loadingCount > 0, error };
};
