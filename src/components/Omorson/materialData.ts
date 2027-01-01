export const MATERIAL_CATEGORIES = ['Valves', 'Pipe fittings', 'Building materials', 'Equipment'] as const
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number]

export interface Material {
  description: string
  category: MaterialCategory
  unit: string
}

// Descriptions and units are adapted from the 2014–2015 canvassed materials workbook.
export const materials: Material[] = [
  { description: 'Ball valve, ½ in (15 mm)', category: 'Valves', unit: 'piece' },
  { description: 'Ball valve, 1 in (25 mm)', category: 'Valves', unit: 'piece' },
  { description: 'Ball valve, ¾ in (20 mm), PVC', category: 'Valves', unit: 'piece' },
  { description: 'Balancing valve, 1 in (25 mm)', category: 'Valves', unit: 'piece' },
  { description: 'Angle valve, ½ in (15 mm)', category: 'Valves', unit: 'pair' },
  { description: 'BI blind flange, ½ in (15 mm), Schedule 40', category: 'Pipe fittings', unit: 'piece' },
  { description: 'BI blind flange, 3 in (75 mm), Schedule 40', category: 'Pipe fittings', unit: 'piece' },
  { description: 'BI blind flange, 6 in (150 mm), Schedule 40', category: 'Pipe fittings', unit: 'piece' },
  { description: 'BI bell reducer, 2 × 1½ in (50 × 40 mm), Schedule 40', category: 'Pipe fittings', unit: 'piece' },
  { description: 'BI concentric reducer, 6 × 4 in (150 × 100 mm), Schedule 40', category: 'Pipe fittings', unit: 'piece' },
  { description: 'Gypsum putty', category: 'Building materials', unit: 'pail' },
  { description: 'White tile adhesive, 2 kg', category: 'Building materials', unit: 'bag' },
  { description: 'High-tensile anchor bolt, 20 mm × 10 in', category: 'Building materials', unit: 'piece' },
  { description: 'Conventional fire alarm control panel, 2 zones', category: 'Equipment', unit: 'piece' },
  { description: 'Conventional rate-of-rise and fixed-temperature heat detector', category: 'Equipment', unit: 'piece' },
]
