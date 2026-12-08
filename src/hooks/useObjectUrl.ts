// src/hooks/useObjectUrl.ts
import { useEffect, useMemo } from "react";

/** A local preview URL for a picked file. Revoked when the file changes. */
export function useObjectUrl(file: File | null): string | null {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  return url;
}