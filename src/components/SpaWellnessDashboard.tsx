import { Flower2, Leaf, ShieldCheck, Sparkles } from 'lucide-react'

export type SpaTreatment = {
  id: string
  name: string
  category: string
  duration_minutes: number
  base_price: number
  currency: string
}

export type SpaAppointment = {
  id: string
  guest_name: string
  treatment_name: string
  scheduled_start: string
  duration_minutes: number
  status: string
}

export function SpaWellnessDashboard({
  treatments,
  appointments,
  loading,
  canView,
  error,
}: {
  treatments: SpaTreatment[]
  appointments: SpaAppointment[]
  loading: boolean
  canView: boolean
  error: string
}) {
  const scheduled = appointments.filter((appointment) => ['scheduled', 'confirmed', 'in_progress'].includes(appointment.status))
  const nextAppointments = [...scheduled].sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start))

  return <div className="spa-dashboard">
    <header className="spa-dashboard-hero">
      <span className="spa-dashboard-mark"><Flower2 size={26} strokeWidth={1.4} /></span>
      <div><span className="eyebrow">SPA & WELLNESS · PRIVATE DEPARTMENT</span><h1>A quieter kind of care.</h1><p>Your treatment schedule, wellness experiences and spa service menu.</p></div>
      <span className="spa-dashboard-status"><span /> SPA OPERATIONS</span>
    </header>
    <div className="spa-dashboard-metrics">
      <article><span>Scheduled treatments</span><strong>{loading || !canView ? '—' : scheduled.length}</strong><small>Current department schedule</small></article>
      <article><span>Wellness experiences</span><strong>{loading || !canView ? '—' : treatments.filter((treatment) => treatment.category.toLowerCase() !== 'beauty').length}</strong><small>Active spa & wellness services</small></article>
      <article><span>Beauty treatments</span><strong>{loading || !canView ? '—' : treatments.filter((treatment) => treatment.category.toLowerCase() === 'beauty').length}</strong><small>Active beauty services</small></article>
    </div>
    {error && <div className="inline-error" role="alert">{error}</div>}
    <div className="spa-dashboard-grid">
      <section className="spa-schedule-panel">
        <div className="panel-heading"><div><span className="panel-kicker">TODAY, AT A GLANCE</span><h2>Treatment diary</h2></div><span className="soft-count">{canView ? `${scheduled.length} scheduled` : 'Private'}</span></div>
        {!canView ? <div className="spa-empty-state spa-access-state"><ShieldCheck size={21} /><strong>Schedule access is not assigned.</strong><span>Ask the Spa & Wellness manager to grant spa.dashboard.view for your subsection.</span></div> : loading ? <div className="spa-empty-state">Loading your department schedule…</div> : nextAppointments.length ? <div className="spa-appointment-list">{nextAppointments.map((appointment) => <article key={appointment.id}>
          <time>{new Date(appointment.scheduled_start).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time>
          <span className="spa-appointment-icon"><Sparkles size={16} /></span>
          <div><strong>{appointment.treatment_name}</strong><small>{appointment.guest_name} · {appointment.duration_minutes} minutes</small></div>
          <span className={`spa-appointment-status spa-status-${appointment.status}`}>{appointment.status.replaceAll('_', ' ')}</span>
        </article>)}</div> : <div className="spa-empty-state"><Leaf size={21} /><strong>Your spa diary is clear.</strong><span>Appointments will appear here when they are scheduled for Spa & Wellness.</span></div>}
      </section>
      <aside className="spa-treatment-panel">
        <div className="panel-heading"><div><span className="panel-kicker">SPA MENU</span><h2>Treatments & rituals</h2></div><Flower2 size={18} /></div>
        {!canView ? <div className="spa-empty-state spa-access-state"><ShieldCheck size={21} /><strong>Treatment menu access is not assigned.</strong><span>Your manager can grant spa.dashboard.view for your subsection.</span></div> : loading ? <div className="spa-empty-state">Loading spa experiences…</div> : treatments.length ? <div className="spa-treatment-list">{treatments.map((treatment) => <article key={treatment.id}>
          <div><strong>{treatment.name}</strong><small>{treatment.category} · {treatment.duration_minutes} minutes</small></div>
          <span>{new Intl.NumberFormat(undefined, { style: 'currency', currency: treatment.currency, maximumFractionDigits: 0 }).format(treatment.base_price)}</span>
        </article>)}</div> : <div className="spa-empty-state"><Sparkles size={21} /><strong>Your treatment menu is ready to curate.</strong><span>Only Spa & Wellness services are listed in this workspace.</span></div>}
      </aside>
    </div>
    <footer className="spa-privacy-note"><ShieldCheck size={16} /><span>Private Spa & Wellness workspace. This view contains only spa treatment and appointment records permitted for your department.</span></footer>
  </div>
}
