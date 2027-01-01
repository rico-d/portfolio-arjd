import { MATERIAL_CATEGORIES, materials, type Material } from './materialData'
import { readWorkforce } from './workforce/repository'

export const MATERIALS_KEY = 'omorson:materials:v1'
export type CatalogMaterial = Material & { id: string }

function isMaterial(value: unknown): value is Material {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  if (!('description' in value) || !('category' in value) || !('unit' in value)) return false
  return typeof value.description === 'string' && value.description.trim().length > 0 &&
    typeof value.unit === 'string' && value.unit.trim().length > 0 &&
    MATERIAL_CATEGORIES.some((category) => category === value.category)
}

function isCatalogMaterial(value: unknown): value is CatalogMaterial {
  return isMaterial(value) && 'id' in value && typeof value.id === 'string' && value.id.length > 0
}

export function readMaterials(): CatalogMaterial[] {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(MATERIALS_KEY)
  } catch {
    throw new Error('Cannot read the materials catalogue. Check browser storage settings.')
  }
  if (raw === null) return materials.map((material, index) => ({ ...material, id: `seed-${index + 1}` }))
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('Saved materials data is invalid and has not been changed.')
  }
  if (!Array.isArray(parsed) || !parsed.every(isCatalogMaterial) ||
      new Set(parsed.map((material) => material.id)).size !== parsed.length) {
    throw new Error('Saved materials data is invalid and has not been changed.')
  }
  return parsed
}

function writeMaterials(materialsToSave: CatalogMaterial[]): void {
  try {
    window.localStorage.setItem(MATERIALS_KEY, JSON.stringify(materialsToSave))
  } catch {
    throw new Error('Could not save the materials catalogue. Check browser storage settings.')
  }
}

function findOriginal(list: CatalogMaterial[], original: CatalogMaterial): number {
  const index = list.findIndex((material) => material.id === original.id)
  const current = list[index]
  if (!current || current.description !== original.description || current.category !== original.category || current.unit !== original.unit) {
    throw new Error('This material has changed or was removed. Reload the catalogue and try again.')
  }
  return index
}

export function saveMaterial(material: Material, original?: CatalogMaterial): CatalogMaterial[] {
  if (!isMaterial(material)) throw new Error('Enter a description, category and unit.')
  const list = readMaterials()
  const originalIndex = original ? findOriginal(list, original) : -1
  const id = original ? original.id : `material-${crypto.randomUUID()}`
  if (!original && list.some((item) => item.id === id)) throw new Error('Could not create a unique material. Try again.')
  const clean: CatalogMaterial = { id, description: material.description.trim(), category: material.category, unit: material.unit.trim() }
  const next = original ? list.map((item, index) => index === originalIndex ? clean : item) : [...list, clean]
  writeMaterials(next)
  return next
}

export function deleteMaterial(original: CatalogMaterial): CatalogMaterial[] {
  const list = readMaterials()
  const originalIndex = findOriginal(list, original)
  if (readWorkforce().projects?.some((project) => project.materials.some((item) => item.materialId === original.id))) {
    throw new Error('This material is assigned to a project. Remove it from all projects before deleting it.')
  }
  const next = list.filter((_, index) => index !== originalIndex)
  writeMaterials(next)
  return next
}

export function filterMaterials<T extends Material>(list: T[], query: string, category: string): T[] {
  const search = query.trim().toLowerCase()
  return list.filter((material) =>
    (category === 'All' || material.category === category) &&
    `${material.description} ${material.category} ${material.unit}`.toLowerCase().includes(search),
  )
}
