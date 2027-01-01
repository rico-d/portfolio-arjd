import type { Material } from './materialData'

function illustrationFor({ description, category }: Material): string {
  const name = description.toLowerCase()
  if (category === 'Valves') {
    if (name.includes('ball valve')) return name.includes('pvc') ? 'ball-valve-pvc' : 'ball-valve'
    if (name.includes('balancing valve')) return 'balancing-valve'
    if (name.includes('angle valve')) return 'angle-valve'
  }
  if (category === 'Pipe fittings') {
    if (name.includes('blind flange')) return 'blind-flange'
    if (name.includes('bell reducer')) return 'bell-reducer'
    if (name.includes('concentric reducer')) return 'concentric-reducer'
  }
  if (category === 'Building materials') {
    if (name.includes('gypsum putty')) return 'gypsum-putty'
    if (name.includes('tile adhesive')) return 'tile-adhesive'
    if (name.includes('anchor bolt')) return 'anchor-bolt'
  }
  if (category === 'Equipment') {
    if (name.includes('fire alarm control panel')) return 'alarm-panel'
    if (name.includes('heat detector')) return 'heat-detector'
  }
  return 'unavailable'
}

export default function MaterialImage({ material }: { material: Material }) {
  const illustration = illustrationFor(material)
  return (
    <svg className="omorson__materialImage" viewBox="0 0 240 160" role="img"
      aria-label={illustration === 'unavailable' ? `Illustration unavailable for ${material.description}` : `Illustration of ${material.description}`}>
      <use href={`/omorson/materials.svg#${illustration}`} />
    </svg>
  )
}
