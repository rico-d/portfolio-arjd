import { useState } from 'react'
import { materials } from './materialData'

const categories = Array.from(new Set(materials.map((material) => material.category)))

export default function Materials() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const search = query.trim().toLowerCase()
  const filtered = materials.filter((material) =>
    (category === 'All' || material.category === category) &&
    `${material.description} ${material.category} ${material.unit}`.toLowerCase().includes(search),
  )

  return (
    <section id="materials" className="omorson__section omorson__materials" aria-labelledby="omorson-materials-title">
      <div className="omorson__container">
        <p className="omorson__sectionIndex">Materials / Sample catalogue</p>
        <h2 id="omorson-materials-title">Materials for industrial work</h2>
        <p className="omorson__materialsIntro">
          A small selection adapted from a 2014–2015 materials list. These historical examples are not a current catalogue or quotation; prices and availability are not provided.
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
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
        <p className="omorson__materialsCount" role="status">{filtered.length} {filtered.length === 1 ? 'material' : 'materials'} shown</p>
        {filtered.length ? (
          <ul className="omorson__materialList" aria-label="Sample materials">
            {filtered.map((material) => (
              <li key={material.description}>
                <strong>{material.description}</strong>
                <span>{material.category}</span>
                <span>Unit: {material.unit}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="omorson__empty">No sample materials match your search and category.</p>
        )}
      </div>
    </section>
  )
}
