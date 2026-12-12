import { ArrowRight, Check, ClipboardList, Clock3, ShieldCheck } from 'lucide-react'
import { departmentDashboardProfiles } from '../data/departmentDashboards'

export function DepartmentDashboard({ department }: { department: string }) {
  const profile = departmentDashboardProfiles[department]

  if (!profile) {
    return <div className="department-dashboard-unavailable" role="alert">
      <ShieldCheck size={22} />
      <h1>Department dashboard unavailable</h1>
      <p>This account does not have a recognized department dashboard. Contact the General Manager to verify your department assignment.</p>
    </div>
  }

  return <div className={`department-dashboard department-dashboard-${profile.variant}`}>
    <header className="department-dashboard-hero">
      <div>
        <span className="eyebrow">{profile.eyebrow}</span>
        <h1>{profile.title}</h1>
        <p>{profile.description}</p>
      </div>
      <div className="department-dashboard-date"><Clock3 size={15} />{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
    </header>
    <section className="department-focus-panel">
      <span className="department-focus-icon"><Check size={19} /></span>
      <div><span className="panel-kicker">YOUR DEPARTMENT, YOUR WORKFLOW</span><h2>{profile.focusTitle}</h2><p>{profile.focusDescription}</p></div>
      <ShieldCheck className="department-focus-shield" size={19} />
    </section>
    <div className="department-workspace-grid">
      <section className="department-workstream-panel">
        <div className="panel-heading"><div><div className="panel-kicker">{profile.department.toUpperCase()}</div><h2>{profile.workstreamTitle}</h2></div><ClipboardList size={18} /></div>
        <div className="department-workstream-list">{profile.workstreams.map((item, index) => <article key={item}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{item}</strong><small>Department workflow</small></div><ArrowRight size={15} /></article>)}</div>
        <p className="department-live-note">Live operational records appear here when this department's workflow is connected.</p>
      </section>
      <aside className="department-signal-panel">
        <span className="panel-kicker">SHIFT SIGNALS</span>
        <h2>{profile.signalTitle}</h2>
        {profile.signals.map((signal) => <div className="department-signal-row" key={signal}><span /><p>{signal}</p></div>)}
        <div className="department-scope-note"><ShieldCheck size={15} /><span>This workspace is scoped to {profile.department}. Other departments' records are not shown.</span></div>
      </aside>
    </div>
  </div>
}
