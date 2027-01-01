import { useEffect, useState } from 'react'
import { MATERIALS_KEY, readMaterials, type CatalogMaterial } from './materialRepository'

function loadMaterials(): { materials: CatalogMaterial[] | null; error: string } {
  try {
    return { materials: readMaterials(), error: '' }
  } catch (error) {
    return { materials: null, error: error instanceof Error ? error.message : 'Could not load materials.' }
  }
}

export function useMaterials() {
  const [state, setState] = useState(loadMaterials)
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === MATERIALS_KEY || event.key === null) setState(loadMaterials())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return { state, setState, reload: () => setState(loadMaterials()) }
}
