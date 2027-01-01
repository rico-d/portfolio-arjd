import { readMaterials, type CatalogMaterial } from '../materialRepository'
import { isProject, isProjectDate } from './projectValidation'
import { readWorkforce, replaceProjects, resetWorkforce } from './repository'
import { createSeedData } from './seed'
import { manilaDay, manilaDayOffset } from './time'
import type { Employee, OmorsonProject, WorkforceData } from './types'

const sampleNames = [
  'Azure Residences Maintenance', 'Harborview Office Fit-Out', 'Greenfield Pump Station',
  'Mabuhay Warehouse Upgrade', 'Cedar Park Fire Safety', 'Bayfront Pipe Replacement',
  'Summit Plaza Renovation', 'Riverbend Facility Maintenance', 'Northgate HVAC Upgrade',
  'Sunrise Industrial Repairs',
]
const sampleRanges = [[-45, 90], [-20, 120], [-60, 30], [-15, 60], [-90, 15], [10, 100], [30, 150], [-180, -30], [-120, -10], [45, 180]]

function sampleProjects(materials: CatalogMaterial[], employees: Employee[], now: Date): OmorsonProject[] {
  const active = employees.filter((employee) => employee.active)
  return sampleNames.map((name, index) => {
    const [start, end] = sampleRanges[index]
    const selectedMaterials = materials.length ? [materials[index % materials.length], materials[(index + 1) % materials.length]] : []
    const selectedEmployees = active.length ? [active[index % active.length], active[(index + 10) % active.length]] : []
    if (index === 1 && active.length) selectedEmployees.push(active[0])
    return {
      id: `sample-project-${index + 1}`,
      name,
      startDate: manilaDay(manilaDayOffset(now, -start)),
      endDate: manilaDay(manilaDayOffset(now, -end)),
      materials: selectedMaterials.filter((item, position) => selectedMaterials.findIndex((other) => other.id === item.id) === position)
        .map((item, position) => ({ materialId: item.id, quantity: 2 + index + position })),
      assignments: selectedEmployees.filter((employee, position) => selectedEmployees.findIndex((other) => other.number === employee.number) === position)
        .map((employee) => ({ employeeNumber: employee.number, offsiteDates: [] })),
    }
  })
}

export function ensureProjects(): WorkforceData {
  const data = readWorkforce()
  if (data.projects) return data
  return replaceProjects(sampleProjects(readMaterials(), data.employees, new Date()))
}

function findOriginal(projects: OmorsonProject[], original: OmorsonProject): number {
  const index = projects.findIndex((project) => project.id === original.id)
  if (index < 0 || JSON.stringify(projects[index]) !== JSON.stringify(original)) {
    throw new Error('This project has changed or was removed. Reload projects and try again.')
  }
  return index
}

export function saveProject(project: OmorsonProject, original?: OmorsonProject): WorkforceData {
  if (!project.name.trim()) throw new Error('Enter a project name.')
  if (!isProjectDate(project.startDate) || !isProjectDate(project.endDate) || project.endDate < project.startDate) {
    throw new Error('Enter valid project dates with the end date on or after the start date.')
  }
  if (!isProject(project)) throw new Error('Check project assignments, quantities, and off-site dates. Off-site dates must be within the project dates.')
  const data = ensureProjects()
  const projects = data.projects ?? []
  const index = original ? findOriginal(projects, original) : -1
  if (original && project.id !== original.id) throw new Error('A project ID cannot be changed.')
  if (!original && projects.some((item) => item.id === project.id)) throw new Error('This project ID is already in use.')
  const employeeNumbers = new Set(data.employees.map((employee) => employee.number))
  if (project.assignments.some((assignment) => !employeeNumbers.has(assignment.employeeNumber))) {
    throw new Error('A selected employee no longer exists. Reload projects and try again.')
  }
  const materialIds = new Set(readMaterials().map((material) => material.id))
  if (project.materials.some((item) => !materialIds.has(item.materialId))) {
    throw new Error('A selected material no longer exists. Remove it or reload projects and try again.')
  }
  const clean = { ...project, name: project.name.trim() }
  return replaceProjects(original ? projects.map((item, position) => position === index ? clean : item) : [...projects, clean])
}

export function deleteProject(original: OmorsonProject): WorkforceData {
  const projects = ensureProjects().projects ?? []
  const index = findOriginal(projects, original)
  return replaceProjects(projects.filter((_, position) => position !== index))
}

export function resetDemoWorkforce(): WorkforceData {
  const projects = sampleProjects(readMaterials(), createSeedData().employees, new Date())
  return resetWorkforce(projects)
}
