// src/hooks/usePagination.ts
import { useCallback, useMemo, useState } from "react";

/**
 * Client-side pagination for an already-filtered list.
 *
 *   const { pageItems, page, setPage, totalPages } = usePagination(rows, 10);
 *
 * `page` is always kept inside 1..totalPages, so deleting the last row of the
 * last page can never leave you looking at an empty page. Call `resetPage()`
 * when the search / filter changes.
 */
export function usePagination<T>(items: T[], initialPageSize = 10) {
  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const pageItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  );

  const setPage = useCallback((next: number) => {
    setRequestedPage(Math.max(1, next));
  }, []);

  const setPageSize = useCallback((size: number) => {
    setPageSizeState(size);
    setRequestedPage(1);
  }, []);

  const resetPage = useCallback(() => setRequestedPage(1), []);

  return { page, setPage, pageSize, setPageSize, totalPages, pageItems, resetPage };
}