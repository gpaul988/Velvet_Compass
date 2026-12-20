import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react'

type RequestRoutingRule = {
  id?: string
  hotel_id?: string
  name: string
  categories: string[]
  sub_categories: string[]
  keywords: string[]
  room_type_ids: string[]
  guest_tiers: string[]
  match_priorities: string[]
  time_start: string | null
  time_end: string | null
  departments: string[]
  board_name: string
  default_priority: string
  sla_minutes: number
  off_hours_start: string | null
  off_hours_end: string | null
  off_hours_message: string | null
  approval_required: boolean
  fallback: boolean
  active: boolean
  sort_order: number
}

type RoomTypeOption = { id: string; name: string }

const categories = [
  ['stay', 'My Stay'], ['housekeeping', 'Housekeeping'], ['maintenance', 'Maintenance'],
  ['dining', 'Dining and Bar'], ['spa', 'Spa and Wellness'], ['concierge', 'Concierge'],
  ['front-desk', 'Front Desk'], ['laundry', 'Laundry'], ['special-requests', 'Special Requests'],
  ['events', 'Meetings and Events'], ['billing', 'Billing'], ['feedback', 'Feedback'],
  ['notifications', 'Notifications'], ['profile', 'Profile'], ['help', 'Help and Emergency'],
  ['services', 'Guest Services'], ['messages', 'Messages'],
]

const departments = [
  ['housekeeping', 'Housekeeping'], ['guest_services', 'Guest Services'],
  ['event_planning', 'Events'], ['sales_marketing', 'Sales and Marketing'],
  ['food_preparation', 'Kitchen'], ['food_beverage', 'Food and Beverage'],
  ['purchasing', 'Purchasing'], ['accounts', 'Accounts'], ['security', 'Security'],
  ['information_technology', 'Information Technology'], ['maintenance', 'Engineering'],
  ['human_resources', 'Human Resources'], ['spa_wellness', 'Spa & Wellness'],
]

const priorities = ['low', 'normal', 'high', 'urgent', 'emergency']
const guestTiers = ['standard', 'loyalty', 'vip']

function splitList(value: string) {
  return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]
}

function formatTime(value: string | null) {
  return value?.slice(0, 5) ?? ''
}

function newRoutingRule(sortOrder: number): RequestRoutingRule {
  return {
    name: 'New routing rule',
    categories: [],
    sub_categories: [],
    keywords: [],
    room_type_ids: [],
    guest_tiers: [],
    match_priorities: [],
    time_start: null,
    time_end: null,
    departments: ['guest_services'],
    board_name: 'Guest Services Board',
    default_priority: 'normal',
    sla_minutes: 60,
    off_hours_start: null,
    off_hours_end: null,
    off_hours_message: null,
    approval_required: false,
    fallback: false,
    active: true,
    sort_order: sortOrder,
  }
}

export function RequestRoutingSettings({ hotelId, session }: { hotelId: string; session: Session }) {
  const [rules, setRules] = useState<RequestRoutingRule[]>([])
  const [roomTypes, setRoomTypes] = useState<RoomTypeOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    async function loadRules() {
      try {
        const response = await fetch(`/api/staff/request-routing?hotelId=${encodeURIComponent(hotelId)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        const result = await response.json() as { rules?: RequestRoutingRule[]; roomTypes?: RoomTypeOption[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load request routing rules.')
        if (active) {
          setRules(result.rules ?? [])
          setRoomTypes(result.roomTypes ?? [])
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load request routing rules.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadRules()
    return () => { active = false }
  }, [hotelId, session.access_token])

  function updateRule(index: number, patch: Partial<RequestRoutingRule>) {
    setRules((current) => current.map((rule, ruleIndex) => ruleIndex === index ? { ...rule, ...patch } : rule))
    setNotice('')
  }

  function updateRuleArray(index: number, field: 'categories' | 'room_type_ids' | 'departments' | 'guest_tiers' | 'match_priorities', value: string, checked: boolean) {
    const current = rules[index][field]
    updateRule(index, { [field]: checked ? [...new Set([...current, value])] : current.filter((entry) => entry !== value) })
  }

  async function saveRules() {
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/staff/request-routing', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ hotelId, rules }),
      })
      const result = await response.json() as { rules?: RequestRoutingRule[]; error?: string }
      if (!response.ok || !result.rules) throw new Error(result.error || 'Could not save request routing rules.')
      setRules(result.rules)
      setNotice('Request routing rules saved for this hotel.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save request routing rules.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="request-routing-settings">
    <div className="panel-heading">
      <div>
        <div className="panel-kicker">GUEST SERVICE OPERATIONS</div>
        <h2>Request routing rules</h2>
        <p>Set which hotel teams receive each guest request, their board, priority, and response target.</p>
      </div>
      <div className="request-routing-actions">
        <button type="button" className="button button-outline" onClick={() => setRules((current) => [...current, newRoutingRule(Math.max(-10, ...current.filter((rule) => !rule.fallback).map((rule) => rule.sort_order)) + 10)])}><Plus size={15} /> Add rule</button>
        <button type="button" className="button button-primary" onClick={() => void saveRules()} disabled={saving || loading}>{saving ? 'Saving…' : <><Save size={15} /> Save rules</>}</button>
      </div>
    </div>
    <p className="request-routing-note">Rules are evaluated from top to bottom; the first matching rule is used. Keep one fallback rule so unmatched requests always reach a team.</p>
    {error && <div className="inline-error" role="alert">{error}</div>}
    {notice && <p className="request-routing-notice" role="status">{notice}</p>}
    {loading ? <p role="status">Loading hotel routing rules…</p> : rules.length === 0
      ? <div className="empty-state"><strong>No routing rules are configured.</strong><span>Apply the routing migration to seed the hotel’s starting rules.</span></div>
      : <div className="request-routing-rule-list">{rules.map((rule, index) => <article className={`request-routing-rule ${rule.fallback ? 'request-routing-fallback' : ''}`} key={rule.id ?? `${rule.name}-${index}`}>
        <div className="request-routing-rule-heading">
          <label className="request-routing-name">Rule name<input value={rule.name} maxLength={100} onChange={(event) => updateRule(index, { name: event.currentTarget.value })} /></label>
          <label className="request-routing-order">Order<input type="number" min="0" max="10000" value={rule.sort_order} onChange={(event) => updateRule(index, { sort_order: Math.max(0, Math.min(10000, Number(event.currentTarget.value) || 0)) })} /></label>
          <label className="request-routing-active"><input type="checkbox" checked={rule.active} onChange={(event) => updateRule(index, { active: event.currentTarget.checked })} /> Active</label>
          <div className="request-routing-reorder">
            <button type="button" aria-label={`Move ${rule.name} up`} disabled={index === 0} onClick={() => setRules((current) => {
              const next = [...current]
              ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
              return next.map((item, position) => ({ ...item, sort_order: position * 10 }))
            })}><ArrowUp size={14} /></button>
            <button type="button" aria-label={`Move ${rule.name} down`} disabled={index === rules.length - 1} onClick={() => setRules((current) => {
              const next = [...current]
              ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
              return next.map((item, position) => ({ ...item, sort_order: position * 10 }))
            })}><ArrowDown size={14} /></button>
            {!rule.fallback && <button type="button" aria-label={`Remove ${rule.name}`} onClick={() => setRules((current) => current.filter((_, position) => position !== index))}><Trash2 size={14} /></button>}
          </div>
        </div>
        {rule.fallback
          ? <p className="request-routing-fallback-label">Fallback queue · receives requests that do not match an active rule.</p>
          : <div className="request-routing-grid">
            <fieldset><legend>Match categories</legend><div className="request-routing-check-grid">{categories.map(([value, label]) => <label key={value}><input type="checkbox" checked={rule.categories.includes(value)} onChange={(event) => updateRuleArray(index, 'categories', value, event.currentTarget.checked)} />{label}</label>)}</div><small>No category selected means any category.</small></fieldset>
            <div className="request-routing-field">
              <label>Request types <small>Comma-separated exact names</small><input value={rule.sub_categories.join(', ')} onChange={(event) => updateRule(index, { sub_categories: splitList(event.currentTarget.value) })} placeholder="Room service order, Breakfast in bed" /></label>
              <label>Keywords <small>Any matching words in request type or details</small><input value={rule.keywords.join(', ')} onChange={(event) => updateRule(index, { keywords: splitList(event.currentTarget.value) })} placeholder="wifi, no hot water, door lock" /></label>
              <label>Guest tiers</label><div className="request-routing-inline-checks">{guestTiers.map((tier) => <label key={tier}><input type="checkbox" checked={rule.guest_tiers.includes(tier)} onChange={(event) => updateRuleArray(index, 'guest_tiers', tier, event.currentTarget.checked)} />{tier}</label>)}</div>
              <label>Match guest priorities</label><div className="request-routing-inline-checks">{priorities.map((priority) => <label key={priority}><input type="checkbox" checked={rule.match_priorities.includes(priority)} onChange={(event) => updateRuleArray(index, 'match_priorities', priority, event.currentTarget.checked)} />{priority}</label>)}</div>
              <label>Room types</label><select multiple size={Math.min(4, Math.max(2, roomTypes.length))} value={rule.room_type_ids} onChange={(event) => updateRule(index, { room_type_ids: [...event.currentTarget.selectedOptions].map((option) => option.value) })} disabled={!roomTypes.length}>
                {roomTypes.map((roomType) => <option value={roomType.id} key={roomType.id}>{roomType.name}</option>)}
              </select><small>No room type selected means any room.</small>
              <div className="request-routing-time-row"><label>Match from<input type="time" value={formatTime(rule.time_start)} onChange={(event) => updateRule(index, { time_start: event.currentTarget.value || null })} /></label><label>Through<input type="time" value={formatTime(rule.time_end)} onChange={(event) => updateRule(index, { time_end: event.currentTarget.value || null })} /></label></div>
            </div>
            <fieldset><legend>Route to departments</legend><div className="request-routing-check-grid">{departments.map(([value, label]) => <label key={value}><input type="checkbox" checked={rule.departments.includes(value)} onChange={(event) => updateRuleArray(index, 'departments', value, event.currentTarget.checked)} />{label}</label>)}</div><label>Employee dashboard / board<input value={rule.board_name} maxLength={100} onChange={(event) => updateRule(index, { board_name: event.currentTarget.value })} /></label></fieldset>
            <div className="request-routing-field">
              <div className="request-routing-time-row"><label>Default priority<select value={rule.default_priority} onChange={(event) => updateRule(index, { default_priority: event.currentTarget.value })}>{priorities.map((priority) => <option value={priority} key={priority}>{priority}</option>)}</select></label><label>SLA target (minutes)<input type="number" min="1" max="10080" value={rule.sla_minutes} onChange={(event) => updateRule(index, { sla_minutes: Math.max(1, Math.min(10080, Number(event.currentTarget.value) || 1)) })} /></label></div>
              <label className="request-routing-approval"><input type="checkbox" checked={rule.approval_required} onChange={(event) => updateRule(index, { approval_required: event.currentTarget.checked })} /> Requires approval</label>
              <div className="request-routing-time-row"><label>Service available from<input type="time" value={formatTime(rule.off_hours_start)} onChange={(event) => updateRule(index, { off_hours_start: event.currentTarget.value || null })} /></label><label>Through<input type="time" value={formatTime(rule.off_hours_end)} onChange={(event) => updateRule(index, { off_hours_end: event.currentTarget.value || null })} /></label></div>
              <label>Closed-service guest message<textarea value={rule.off_hours_message ?? ''} maxLength={500} onChange={(event) => updateRule(index, { off_hours_message: event.currentTarget.value || null })} placeholder="We are currently closed. Your request is queued for the next service period." /></label>
            </div>
          </div>}
      </article>)}</div>}
    <p className="request-routing-note">Linked department requests are created for multi-team rules. Shift rosters, staff workload balancing, and automatic SLA escalation require operational scheduling and background-job services that are not configured in this workspace.</p>
  </section>
}
