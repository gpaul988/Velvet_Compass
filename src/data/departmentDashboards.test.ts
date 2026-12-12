import { describe, expect, it } from 'vitest'
import { departmentDashboardProfiles } from './departmentDashboards'

describe('department dashboard separation', () => {
  it('provides a uniquely named and composed dashboard for every core department', () => {
    const profiles = Object.values(departmentDashboardProfiles)

    expect(profiles).toHaveLength(12)
    expect(new Set(profiles.map((profile) => profile.department)).size).toBe(12)
    expect(new Set(profiles.map((profile) => profile.title)).size).toBe(12)
    expect(new Set(profiles.map((profile) => profile.variant)).size).toBe(12)
    expect(new Set(profiles.map((profile) => profile.workstreams.join('|'))).size).toBe(12)
    expect(new Set(profiles.map((profile) => profile.signals.join('|'))).size).toBe(12)
  })

  it('does not route Spa & Wellness through a shared department dashboard', () => {
    expect(departmentDashboardProfiles).not.toHaveProperty('spa_wellness')
  })
})
