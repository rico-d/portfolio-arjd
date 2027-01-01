import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ADMIN_PERMISSIONS, canViewAdminTab } from '../domain/adminPermissions'
import { adminAuditSeed, adminEnquiries, adminReservations, roomTypes } from '../seed'
import type { AdminAuditEvent, AdminEnquiry, HotelAdminRole, HotelAdminTab } from '../types'
import Metadata from '../public/Metadata'
import { formatPhp } from '../public/utils'

const tabLabels: Array<{ id: HotelAdminTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'reservations', label: 'Reservations' },
  { id: 'inventory', label: 'Inventory and rates' },
  { id: 'reports', label: 'Reports' },
  { id: 'content', label: 'Content' },
  { id: 'enquiries', label: 'Enquiries' },
  { id: 'audit', label: 'Audit' },
]

export default function AdminPortal() {
  const [role, setRole] = useState<HotelAdminRole>('admin')
  const [tab, setTab] = useState<HotelAdminTab>('overview')
  const [query, setQuery] = useState('')
  const [blockedRooms, setBlockedRooms] = useState<Record<string, number>>({})
  const [enquiries, setEnquiries] = useState<AdminEnquiry[]>(adminEnquiries)
  const [audit, setAudit] = useState<AdminAuditEvent[]>(adminAuditSeed)
  const [content, setContent] = useState('Island Weekend: stay three nights with breakfast and late checkout.')
  const [contentSaved, setContentSaved] = useState(false)

  const visibleTabs = ADMIN_PERMISSIONS[role]
  const currentTab = visibleTabs.includes(tab) ? tab : 'overview'
  const reservations = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return adminReservations
    return adminReservations.filter((reservation) =>
      [reservation.reference, reservation.guest, reservation.room, reservation.status]
        .some((value) => value.toLowerCase().includes(needle)),
    )
  }, [query])

  const addAudit = (action: string, reason: string) => {
    setAudit((events) => [
      {
        id: `AUD-${String(events.length + 1).padStart(3, '0')}`,
        actor: `demo.${role}`,
        action,
        at: '2027-01-01 11:00',
        reason,
      },
      ...events,
    ])
  }

  const blockRoom = (roomId: string) => {
    if (!['admin', 'front_desk'].includes(role)) return
    setBlockedRooms((current) => ({ ...current, [roomId]: (current[roomId] ?? 0) + 1 }))
    addAudit(`Blocked one ${roomTypes.find((room) => room.id === roomId)?.name ?? roomId} room`, 'Fictional maintenance or out-of-service update')
  }

  const updateEnquiry = (id: string, status: AdminEnquiry['status']) => {
    if (!['admin', 'sales', 'content_editor'].includes(role)) return
    setEnquiries((items) => items.map((item) => item.id === id ? { ...item, status } : item))
    addAudit(`Updated enquiry ${id}`, 'Staff follow-up status demo')
  }

  const saveContent = () => {
    if (!['admin', 'content_editor'].includes(role)) return
    setContentSaved(true)
    addAudit('Saved and staged a page revision', 'Content editor demo preview')
  }

  const exportCsv = () => {
    if (!['admin', 'front_desk', 'finance', 'viewer'].includes(role)) return
    const header = 'reference,transaction_date,payment_reference,gross_php,discount_php,refund_php,channel,net_php,reconciliation'
    const rows = adminReservations.map((reservation) => [
      reservation.reference,
      '2027-01-01',
      `PAY-${reservation.reference}`,
      (reservation.grossCentavos / 100).toFixed(2),
      '0.00',
      '0.00',
      reservation.channel,
      (reservation.grossCentavos / 100).toFixed(2),
      reservation.reconciliation,
    ].map(csvCell).join(','))
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'ricos-hotel-bookings.csv'
    anchor.click()
    URL.revokeObjectURL(url)
    addAudit('Exported booking reconciliation CSV', 'Demo report export')
  }

  return (
    <section className="hotel-admin">
      <Metadata title="Admin demo" description="Fictional Rico's Hotel administration portal." />
      <header className="hotel-admin__header">
        <div>
          <p className="hotel-kicker">Demo administration</p>
          <h1>Rico’s Hotel Portal</h1>
        </div>
        <div className="hotel-admin__role">
          <label>
            Demo role
            <select value={role} onChange={(event) => {
              const nextRole = event.target.value as HotelAdminRole
              setRole(nextRole)
              if (!canViewAdminTab(nextRole, tab)) setTab('overview')
            }}>
              <option value="admin">Admin</option>
              <option value="front_desk">Front desk</option>
              <option value="sales">Sales</option>
              <option value="finance">Finance</option>
              <option value="content_editor">Content editor</option>
              <option value="viewer">Viewer</option>
            </select>
          </label>
        </div>
      </header>

      <nav className="hotel-admin__tabs" aria-label="Admin sections">
        {tabLabels.filter((item) => visibleTabs.includes(item.id)).map((item) => (
          <button key={item.id} type="button" className={currentTab === item.id ? 'is-active' : ''} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>

      {currentTab === 'overview' && (
        <div className="hotel-admin__grid">
          <Metric title="Today’s bookings" value="8" />
          <Metric title="Available rooms" value="8" />
          <Metric title="Occupancy" value="62%" />
          <Metric title="Room revenue" value="₱184,200" />
          <section className="hotel-admin__panel hotel-admin__panel--wide">
            <h2>Today</h2>
            <div className="hotel-admin__list">
              <p><strong>3</strong> arrivals</p>
              <p><strong>2</strong> departures</p>
              <p><strong>₱18,400</strong> outstanding demo balances</p>
              <p><strong>Direct</strong> bookings clearly separated from walk-in totals</p>
            </div>
          </section>
        </div>
      )}

      {currentTab === 'reservations' && (
        <section className="hotel-admin__panel">
          <div className="hotel-admin__toolbar">
            <h2>Reservations</h2>
            <label>Search<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Reference, guest, room or status" /></label>
          </div>
          <div className="hotel-admin__table-wrap">
            <table className="hotel-admin__table">
              <thead><tr><th>Reference</th><th>Guest</th><th>Room</th><th>Stay</th><th>Status</th><th>Gross</th></tr></thead>
              <tbody>{reservations.map((reservation) => (
                <tr key={reservation.reference}>
                  <td>{reservation.reference}</td><td>{reservation.guest}</td><td>{reservation.room}</td>
                  <td>{reservation.checkIn} to {reservation.checkOut}</td><td>{reservation.status}</td>
                  <td>{formatPhp(reservation.grossCentavos)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {reservations.length === 0 && <p role="status">No reservations match this search.</p>}
        </section>
      )}

      {currentTab === 'inventory' && (
        <section className="hotel-admin__panel">
          <h2>Inventory, blocks and rate plans</h2>
          <div className="hotel-admin__rates">
            {roomTypes.map((room) => (
              <article key={room.id}>
                <h3>{room.name}</h3>
                <p><strong>{formatPhp(room.nightlyRateCentavos)}</strong> / night</p>
                <p>{blockedRooms[room.id] ?? 0} demo room(s) blocked</p>
                {['admin', 'front_desk'].includes(role) && (
                  <button className="hotel-button hotel-button--outline" type="button" onClick={() => blockRoom(room.id)}>Block one room</button>
                )}
              </article>
            ))}
          </div>
          {role === 'viewer' && <p className="hotel-admin__note">Viewer mode is read-only.</p>}
        </section>
      )}

      {currentTab === 'reports' && (
        <section className="hotel-admin__panel">
          <h2>Reports and reconciliation</h2>
          <p>CSV exports use Philippine peso and Manila-time transaction dates. Formula-leading cells are escaped.</p>
          {['admin', 'front_desk', 'finance', 'viewer'].includes(role) && (
            <button className="hotel-button" type="button" onClick={exportCsv}>Export demo CSV</button>
          )}
        </section>
      )}

      {currentTab === 'content' && (
        <section className="hotel-admin__panel">
          <h2>Offer content revision</h2>
          <label>Offer copy<textarea value={content} onChange={(event) => { setContent(event.target.value); setContentSaved(false) }} disabled={!['admin', 'content_editor'].includes(role)} /></label>
          {['admin', 'content_editor'].includes(role) && <button className="hotel-button" type="button" onClick={saveContent}>Save revision</button>}
          {contentSaved && <p role="status">Revision saved as a demo draft.</p>}
        </section>
      )}

      {currentTab === 'enquiries' && (
        <section className="hotel-admin__panel">
          <h2>Enquiries</h2>
          <div className="hotel-admin__enquiries">
            {enquiries.map((enquiry) => (
              <article key={enquiry.id}>
                <h3>{enquiry.subject}</h3>
                <p>{enquiry.name} · Owner: {enquiry.owner}</p>
                <label>Status<select value={enquiry.status} disabled={!['admin', 'sales', 'content_editor'].includes(role)} onChange={(event) => updateEnquiry(enquiry.id, event.target.value as AdminEnquiry['status'])}>
                  <option>New</option><option>In progress</option><option>Closed</option>
                </select></label>
              </article>
            ))}
          </div>
        </section>
      )}

      {currentTab === 'audit' && (
        <section className="hotel-admin__panel">
          <h2>Append-only audit demo</h2>
          <div className="hotel-admin__audit">
            {audit.map((event) => (
              <article key={event.id}><strong>{event.actor}</strong><p>{event.action}</p><small>{event.at} · Reason: {event.reason}</small></article>
            ))}
          </div>
        </section>
      )}

      <Link className="hotel-admin__back" to="/ricos-hotel">Return to public hotel</Link>
    </section>
  )
}

function Metric({ title, value }: { title: string; value: string }) {
  return <article className="hotel-admin__metric"><p>{title}</p><strong>{value}</strong></article>
}

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}
