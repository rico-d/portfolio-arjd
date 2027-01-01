import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteMaterial, MATERIALS_KEY, readMaterials, saveMaterial } from './materialRepository'
import { resetWorkforce } from './workforce/repository'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('Omorson materials repository', () => {
  it('persists additions and edits and allows materials with the same description', () => {
    const seed = readMaterials()
    const first = saveMaterial({ description: '  Demo pipe  ', category: 'Pipe fittings', unit: ' length ' })
    const added = first[first.length - 1]
    expect(added).toMatchObject({ description: 'Demo pipe', unit: 'length' })
    const second = saveMaterial({ description: 'Demo pipe', category: 'Equipment', unit: 'piece' })
    expect(second.filter((item) => item.description === 'Demo pipe')).toHaveLength(2)
    saveMaterial({ ...added, description: 'Updated pipe' }, added)
    expect(readMaterials().find((item) => item.id === added.id)?.description).toBe('Updated pipe')
    expect(readMaterials()).toHaveLength(seed.length + 2)
  })

  it('rejects invalid input and stale edits or deletes without overwriting newer changes', () => {
    const original = readMaterials()[0]
    expect(() => saveMaterial({ description: ' ', category: 'Valves', unit: 'piece' })).toThrow('description')
    saveMaterial({ ...original, unit: 'box' }, original)
    expect(() => saveMaterial({ ...original, unit: 'pair' }, original)).toThrow('changed')
    expect(() => deleteMaterial(original)).toThrow('changed')
    expect(readMaterials().find((item) => item.id === original.id)?.unit).toBe('box')
  })

  it('surfaces read and write errors without replacing invalid or inaccessible data', () => {
    localStorage.setItem(MATERIALS_KEY, '{bad data')
    const write = vi.spyOn(Storage.prototype, 'setItem')
    expect(() => saveMaterial({ description: 'Pipe', category: 'Pipe fittings', unit: 'piece' })).toThrow('invalid')
    expect(write).not.toHaveBeenCalled()
    expect(localStorage.getItem(MATERIALS_KEY)).toBe('{bad data')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => readMaterials()).toThrow('Cannot read')
    expect(write).not.toHaveBeenCalled()
    vi.restoreAllMocks()
    localStorage.clear()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(() => saveMaterial({ description: 'Pipe', category: 'Pipe fittings', unit: 'piece' })).toThrow('Could not save')
  })

  it('keeps catalogue changes when employee demo data is reset', () => {
    saveMaterial({ description: 'Demo pipe', category: 'Pipe fittings', unit: 'piece' })
    resetWorkforce()
    expect(readMaterials().some((item) => item.description === 'Demo pipe')).toBe(true)
  })
})
