import { describe, expect, it } from 'vitest'
import { ADMIN_PERMISSIONS, canViewAdminTab } from './adminPermissions'

describe('Rico’s Hotel demo admin permissions', () => {
  it('gives admin all management sections', () => {
    expect(ADMIN_PERMISSIONS.admin).toContain('audit')
    expect(ADMIN_PERMISSIONS.admin).toContain('reports')
  })

  it('limits viewer to read-only management sections', () => {
    expect(canViewAdminTab('viewer', 'overview')).toBe(true)
    expect(canViewAdminTab('viewer', 'content')).toBe(false)
    expect(canViewAdminTab('viewer', 'enquiries')).toBe(false)
  })

  it('limits content editor from financial and inventory sections', () => {
    expect(canViewAdminTab('content_editor', 'content')).toBe(true)
    expect(canViewAdminTab('content_editor', 'inventory')).toBe(false)
    expect(canViewAdminTab('content_editor', 'reports')).toBe(false)
  })
})
