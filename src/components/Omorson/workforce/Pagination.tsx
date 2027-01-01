export default function Pagination({ page, totalPages, onChange, label }: {
  page: number
  totalPages: number
  onChange: (page: number) => void
  label: string
}) {
  return (
    <nav className="omorson__pagination" aria-label={`${label} pagination`}>
      <button type="button" className="omorson__workSecondary" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span aria-live="polite">Page {page} of {totalPages}</span>
      <button type="button" className="omorson__workSecondary" disabled={page === totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  )
}
