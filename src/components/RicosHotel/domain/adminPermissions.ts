import type { HotelAdminRole, HotelAdminTab } from '../types'

export const ADMIN_PERMISSIONS: Record<HotelAdminRole, HotelAdminTab[]> = {
  admin: ['overview', 'reservations', 'inventory', 'reports', 'content', 'enquiries', 'audit'],
  front_desk: ['overview', 'reservations', 'inventory', 'reports'],
  sales: ['overview', 'reservations', 'content', 'enquiries'],
  finance: ['overview', 'reservations', 'reports', 'audit'],
  content_editor: ['overview', 'content', 'enquiries'],
  viewer: ['overview', 'reservations', 'inventory', 'reports'],
}

export function canViewAdminTab(role: HotelAdminRole, tab: HotelAdminTab): boolean {
  return ADMIN_PERMISSIONS[role].includes(tab)
}
