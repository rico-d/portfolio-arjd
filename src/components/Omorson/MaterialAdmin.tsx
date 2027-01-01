import { useCallback, useState, type FormEvent } from 'react'
import MaterialImage from './MaterialImage'
import { MATERIAL_CATEGORIES, type Material } from './materialData'
import { deleteMaterial, filterMaterials, saveMaterial, type CatalogMaterial } from './materialRepository'
import { useMaterials } from './useMaterials'
import Modal from './workforce/Modal'
import Pagination from './workforce/Pagination'
import { PAGE_SIZE, usePagination } from './workforce/usePagination'

type Dialog = { kind: 'add' } | { kind: 'edit'; original: CatalogMaterial } | { kind: 'delete'; material: CatalogMaterial }

export default function MaterialAdmin() {
  const { state, setState, reload } = useMaterials()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [form, setForm] = useState<Material>({ description: '', category: MATERIAL_CATEGORIES[0], unit: '' })
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const filtered = state.materials ? filterMaterials(state.materials, query, category) : []
  const pagination = usePagination(filtered)
  const closeDialog = useCallback(() => {
    setDialog(null)
    setError('')
  }, [])

  function openAdd() {
    setForm({ description: '', category: MATERIAL_CATEGORIES[0], unit: '' })
    setMessage('')
    setError('')
    setDialog({ kind: 'add' })
  }

  function openEdit(material: CatalogMaterial) {
    setForm({ description: material.description, category: material.category, unit: material.unit })
    setMessage('')
    setError('')
    setDialog({ kind: 'edit', original: material })
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const next = saveMaterial(form, dialog?.kind === 'edit' ? dialog.original : undefined)
      setState({ materials: next, error: '' })
      const savedId = dialog?.kind === 'edit' ? dialog.original.id : next[next.length - 1].id
      const savedIndex = filterMaterials(next, query, category).findIndex((item) => item.id === savedId)
      if (savedIndex >= 0) pagination.setPage(Math.floor(savedIndex / PAGE_SIZE) + 1)
      const result = dialog?.kind === 'edit' ? 'Material updated.' : 'Material added.'
      setMessage(savedIndex < 0 ? `${result} Adjust the filters to see it.` : result)
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this material.')
    }
  }

  function confirmDelete(material: CatalogMaterial) {
    try {
      const next = deleteMaterial(material)
      setState({ materials: next, error: '' })
      setMessage('Material deleted.')
      closeDialog()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete this material.')
    }
  }

  return (
    <section className="omorson__adminMaterials" aria-labelledby="omorson-admin-materials">
      <h2 id="omorson-admin-materials" tabIndex={-1}>Materials catalogue</h2>
      <p>Changes appear on the public Omorson page in this browser and site. This is demo data, not a live inventory.</p>
      {state.error ? (
        <div className="omorson__empty"><p role="alert">{state.error}</p><button type="button" onClick={reload}>Try again</button></div>
      ) : (
        <>
          <button type="button" className="omorson__workPrimary" onClick={openAdd}>Add material</button>
          {message && <p role="status">{message}</p>}
          <div className="omorson__rosterFilters omorson__adminMaterialFilters">
            <label>Search catalogue<input type="search" value={query} onChange={(event) => { setQuery(event.target.value); pagination.setPage(1) }} placeholder="Description, category or unit" /></label>
            <label>Filter catalogue category<select value={category} onChange={(event) => { setCategory(event.target.value); pagination.setPage(1) }}><option value="All">All categories</option>{MATERIAL_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <p>{filtered.length} {filtered.length === 1 ? 'material' : 'materials'} found</p>
          {filtered.length === 0 ? <p>No materials match these filters.</p> : (
            <ul className="omorson__adminMaterialList">
              {pagination.items.map((material) => (
                <li key={material.id}>
                  <div className="omorson__adminMaterialInfo">
                    <MaterialImage material={material} />
                    <div><strong>{material.description}</strong><span>{material.category} · Unit: {material.unit}</span></div>
                  </div>
                  <div className="omorson__rowActions">
                    <button type="button" aria-label={`Edit material ${material.description}`} onClick={() => openEdit(material)}>Edit</button>
                    <button type="button" aria-label={`Delete material ${material.description}`} onClick={() => { setError(''); setMessage(''); setDialog({ kind: 'delete', material }) }}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {filtered.length > 0 && <Pagination label="Materials" page={pagination.page} totalPages={pagination.totalPages} onChange={pagination.setPage} />}
        </>
      )}
      {dialog && (
        <Modal title={dialog.kind === 'add' ? 'Add material' : dialog.kind === 'edit' ? 'Edit material' : 'Delete material?'} onClose={closeDialog} fallbackFocusId="omorson-admin-materials">
          {dialog.kind === 'delete' ? (
            <>
              <p>Delete {dialog.material.description} from the public catalogue?</p>
              {error && <p className="omorson__workError" role="alert">{error}</p>}
              <div className="omorson__workActions"><button type="button" className="omorson__workSecondary" onClick={closeDialog}>Cancel</button><button type="button" className="omorson__workPrimary" onClick={() => confirmDelete(dialog.material)}>Delete material</button></div>
            </>
          ) : (
            <form className="omorson__workForm" onSubmit={submit} noValidate>
              <label>Description<input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
              <label>Category<select value={form.category} onChange={(event) => {
                const next = MATERIAL_CATEGORIES.find((item) => item === event.target.value)
                if (next) setForm({ ...form, category: next })
                else setError('Select a valid category.')
              }}>{MATERIAL_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Unit<input value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} /></label>
              {error && <p className="omorson__workError" role="alert">{error}</p>}
              <div className="omorson__workActions"><button type="submit" className="omorson__workPrimary">Save material</button><button type="button" className="omorson__workSecondary" onClick={closeDialog}>Cancel</button></div>
            </form>
          )}
        </Modal>
      )}
    </section>
  )
}
