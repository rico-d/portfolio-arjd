import { useState } from 'react'

export const PAGE_SIZE = 5

export function usePagination<T>(items: T[]) {
  const [requestedPage, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)
  return {
    page,
    totalPages,
    setPage,
    items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  }
}
