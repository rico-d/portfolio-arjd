export type LifecycleStage = {
  name: string
  deliverables: string[]
  duration: string
}

export const lifecycleStages: LifecycleStage[] = [
  { name: 'Study', deliverables: ['Concept brief', 'Site screening', 'Options review'], duration: '6–10 weeks' },
  { name: 'Planning', deliverables: ['Scope definition', 'Execution strategy', 'Risk register'], duration: '8–12 weeks' },
  { name: 'Engineering', deliverables: ['Front-end design', 'Detailed packages', 'Interface control'], duration: '12–28 weeks' },
  { name: 'Procurement', deliverables: ['Bid packages', 'Vendor inspection', 'Expediting plan'], duration: '10–24 weeks' },
  { name: 'Construction', deliverables: ['Site controls', 'Quality dossiers', 'Progress reporting'], duration: '18–36 weeks' },
  { name: 'Commissioning', deliverables: ['Systems checks', 'Performance tests', 'Turnover books'], duration: '6–14 weeks' },
  { name: 'Maintenance', deliverables: ['Reliability plans', 'Spares strategy', 'Asset reviews'], duration: 'Ongoing' },
]

export type ProjectStatus = 'Operating' | 'In development' | 'Commissioning'
export type ProjectSector = 'Power' | 'Renewables' | 'Process' | 'Infrastructure'

export type Project = {
  id: string
  name: string
  sector: ProjectSector
  status: ProjectStatus
  region: string
  capacity: string
  year: string
  summary: string
  scope: string[]
}

export const projects: Project[] = [
  { id: 'northwind', name: 'Northwind Reserve', sector: 'Power', status: 'Operating', region: 'Ilocos Norte', capacity: '180 MW', year: '2025', summary: 'A firming and dispatch support concept for a coastal grid zone.', scope: ['Interconnection study', 'Balance-of-plant design', 'Commissioning support'] },
  { id: 'sundial', name: 'Sundial Solar Campus', sector: 'Renewables', status: 'In development', region: 'Central Luzon', capacity: '95 MWp', year: '2027', summary: 'A utility-scale solar and storage development package.', scope: ['Topographic review', 'Electrical engineering', 'Procurement strategy'] },
  { id: 'harborlane', name: 'Harborlane Materials Terminal', sector: 'Infrastructure', status: 'Commissioning', region: 'Cebu', capacity: '1.2 Mt/year', year: '2026', summary: 'Bulk materials handling and marine receiving facilities.', scope: ['Civil engineering', 'Control systems', 'Start-up planning'] },
  { id: 'copperleaf', name: 'Copperleaf Process Works', sector: 'Process', status: 'Operating', region: 'Caraga', capacity: '48 kt/year', year: '2024', summary: 'A process expansion with emphasis on safe integration.', scope: ['Process review', 'Tie-in engineering', 'Shutdown execution'] },
  { id: 'talim', name: 'Talim River Resilience', sector: 'Infrastructure', status: 'In development', region: 'Calabarzon', capacity: '12 km', year: '2028', summary: 'Flood resilience and transport access improvement concept.', scope: ['Route study', 'Drainage design', 'Stakeholder mapping'] },
  { id: 'greenline', name: 'Greenline Bio Plant', sector: 'Process', status: 'Commissioning', region: 'Negros', capacity: '32 ML/year', year: '2026', summary: 'A modern bio-processing plant with modular utilities.', scope: ['Utility packages', 'Vendor coordination', 'System walkdowns'] },
  { id: 'tideline', name: 'Tideline Offshore Support', sector: 'Renewables', status: 'In development', region: 'Northern Samar', capacity: '260 MW', year: '2029', summary: 'An onshore support facility for an offshore wind program.', scope: ['Port interface study', 'Grid planning', 'Construction readiness'] },
  { id: 'foundry', name: 'Foundry 5 Reliability Upgrade', sector: 'Process', status: 'Operating', region: 'Batangas', capacity: '2 furnaces', year: '2023', summary: 'Safety and reliability upgrades to an existing process line.', scope: ['HAZOP close-out', 'Equipment renewal', 'Maintenance planning'] },
]

export const services = [
  { name: 'Engineering', text: 'Disciplines, studies and detailed design connected through a controlled execution basis.' },
  { name: 'Procurement', text: 'Transparent bid preparation, technical evaluation, vendor expediting and documentation.' },
  { name: 'Construction', text: 'Field planning, contractor coordination, quality assurance and daily work controls.' },
  { name: 'Facility Maintenance', text: 'Reliability reviews, planned maintenance and practical asset improvement programs.' },
]

export const newsItems = [
  { date: '18 Nov 2026', title: 'Omorson adds an integrated project controls practice', text: 'A sample update on stronger schedule, cost and document interfaces.' },
  { date: '02 Sep 2026', title: 'Commissioning framework revised for early participation', text: 'Our fictional operations team outlines how turnover planning starts earlier.' },
  { date: '14 May 2026', title: 'Engineering forum explores resilient industrial campuses', text: 'A multidisciplinary roundtable on flexibility and climate-aware design.' },
]

export const openings = [
  { title: 'Electrical Design Engineer', discipline: 'Engineering', location: 'Makati', type: 'Full time' },
  { title: 'Procurement Coordinator', discipline: 'Procurement', location: 'Cebu', type: 'Full time' },
  { title: 'Construction Safety Officer', discipline: 'Operations', location: 'Batangas', type: 'Project role' },
  { title: 'Planning and Controls Specialist', discipline: 'Operations', location: 'Makati', type: 'Full time' },
  { title: 'Mechanical Commissioning Lead', discipline: 'Commissioning', location: 'Central Luzon', type: 'Project role' },
]
