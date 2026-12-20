import { describe, expect, it, vi } from 'vitest'
import type { GuestPortalPage } from './GuestPortalModules'

vi.mock('../lib/supabase', () => ({ supabase: null }))

import { guestPortalModules, guestRequestStatusLabel } from './GuestPortalModules'

describe('guest request workflow labels', () => {
  it('uses clear guest-facing labels for every workflow state', () => {
    const labels = {
      new: 'Submitted',
      accepted: 'Acknowledged',
      assigned: 'Assigned',
      in_progress: 'In Progress',
      completed: 'Completed',
      confirmed_by_guest: 'Confirmed by Guest',
      closed: 'Closed',
      on_hold: 'On Hold',
      escalated: 'Escalated',
      rescheduled: 'Rescheduled',
      cancelled: 'Cancelled',
      rejected: 'Rejected',
    }

    for (const [status, label] of Object.entries(labels)) {
      expect(guestRequestStatusLabel(status)).toBe(label)
    }
  })
})

describe('guest portal navigation modules', () => {
  it('provides a dedicated route and icon for every requested guest module', () => {
    const required: GuestPortalPage[] = [
      'overview', 'stay', 'housekeeping', 'maintenance', 'dining', 'spa',
      'concierge', 'front-desk', 'laundry', 'special-requests', 'events',
      'billing', 'messages', 'feedback', 'notifications', 'profile', 'help',
    ]
    const modules = new Map(guestPortalModules.map((module) => [module.page, module]))

    for (const page of required) {
      expect(modules.has(page), page).toBe(true)
      expect(['function', 'object']).toContain(typeof modules.get(page)?.icon)
    }
    expect(new Set(guestPortalModules.map((module) => module.page)).size).toBe(guestPortalModules.length)
  })

  it('routes each request module to its proper hotel department', () => {
    const departments = Object.fromEntries(guestPortalModules.map(({ page, department }) => [page, department]))
    expect(departments.housekeeping).toBe('housekeeping')
    expect(departments.maintenance).toBe('maintenance')
    expect(departments.dining).toBe('food_beverage')
    expect(departments.spa).toBe('spa_wellness')
    expect(departments.events).toBe('event_planning')
    expect(departments.billing).toBe('accounts')
    expect(departments.help).toBe('security')
  })

  it('provides request choices for each operational and service module', () => {
    for (const module of guestPortalModules.filter(({ page }) => [
      'stay', 'housekeeping', 'maintenance', 'dining', 'spa', 'concierge',
      'front-desk', 'laundry', 'special-requests', 'events', 'billing',
      'feedback', 'notifications', 'profile', 'help',
    ].includes(page))) {
      expect(module.requestTypes?.length, module.page).toBeGreaterThan(0)
      expect(module.department, module.page).toBeTruthy()
    }
  })
})
