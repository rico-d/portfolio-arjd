import { useState } from 'react'
import MaterialImage from './MaterialImage'
import { MATERIAL_CATEGORIES } from './materialData'
import { filterMaterials } from './materialRepository'
import { useMaterials } from './useMaterials'

export default function Materials() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const { state, reload } = useMaterials()
  const filtered = state.materials ? filterMaterials(state.materials, query, category) : []

  return (
    <section id="materials" className="omorson__section omorson__materials" aria-labelledby="omorson-materials-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">Materials / Sample catalogue</p>
        <h2 id="omorson-materials-title">Materials for industrial work</h2>
        <p className="omorson__materialsIntro">
          Initial examples are adapted from a 2014–2015 materials list. Images are illustrative, not exact products. Admin changes are stored only in this browser. This demo is not a current catalogue or quotation; prices and availability are not provided.
        </p>
        <div className="omorson__filters omorson__materialFilters">
          <label>
            Search materials
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or size" />
          </label>
          <label>
            Material category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="All">All categories</option>
              {MATERIAL_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {state.error ? (
          <div className="omorson__empty"><p role="alert">{state.error}</p><button type="button" onClick={reload}>Try again</button></div>
        ) : (
          <>
            <p className="omorson__materialsCount" role="status">{filtered.length} {filtered.length === 1 ? 'material' : 'materials'} shown</p>
            {filtered.length ? (
              <ul className="omorson__materialList" aria-label="Sample materials">
                {filtered.map((material) => (
                  <li key={material.id}>
                    <MaterialImage material={material} />
                    <strong>{material.description}</strong>
                    <span>{material.category}</span>
                    <span>Unit: {material.unit}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="omorson__empty">No sample materials match your search and category.</p>
            )}
          </>
        )}
      </div>
    </section>
  )
}
