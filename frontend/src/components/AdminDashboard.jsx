import React, { useCallback, useEffect, useState } from 'react'
import Brand from './Brand'
import { formatPrice, request } from '../api'

const blankCar = {
  name: '', category: 'Electric', seats: 5, transmission: 'Automatic',
  pricePerDay: '', image: '', location: '', featured: false, available: true,
}

export default function AdminDashboard({ token, onBack }) {
  const [summary, setSummary] = useState(null)
  const [cars, setCars] = useState([])
  const [bookings, setBookings] = useState([])
  const [tab, setTab] = useState('fleet')
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadData = useCallback(async () => {
    setError('')
    try {
      const [nextSummary, nextCars, nextBookings] = await Promise.all([
        request('/admin/summary', { token }),
        request('/admin/cars', { token }),
        request('/admin/bookings', { token }),
      ])
      setSummary(nextSummary)
      setCars(nextCars)
      setBookings(nextBookings)
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [token])

  useEffect(() => { loadData() }, [loadData])

  function updateForm(event) {
    const { name, value, type, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  async function saveCar(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = {
        ...form,
        seats: Number(form.seats),
        pricePerDay: Number(form.pricePerDay),
      }
      if (form._id) {
        await request(`/admin/cars/${form._id}`, { method: 'PATCH', token, body: JSON.stringify(payload) })
      } else {
        await request('/admin/cars', { method: 'POST', token, body: JSON.stringify(payload) })
      }
      setForm(null)
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function setAvailability(car) {
    setError('')
    try {
      await request(`/admin/cars/${car._id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ available: !car.available }),
      })
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function updateBooking(bookingId, status) {
    setError('')
    try {
      await request(`/admin/bookings/${bookingId}`, { method: 'PATCH', token, body: JSON.stringify({ status }) })
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Brand onClick={onBack} />
        <button className="back-link" onClick={onBack}>← Back to storefront</button>
      </header>
      <section className="admin-content">
        <div className="admin-heading">
          <div><span className="eyebrow">Operations center</span><h1>Dashboard<span>.</span></h1><p>Keep the fleet moving and every booking in view.</p></div>
          <span className="admin-live"><i /> Live data</span>
        </div>
        {error && <div className="inline-error admin-error" role="alert">{error}</div>}
        <div className="stat-grid">
          <article><span>Active vehicles</span><strong>{summary?.cars ?? '—'}</strong><small>In the available fleet</small></article>
          <article><span>Customers</span><strong>{summary?.customers ?? '—'}</strong><small>Registered accounts</small></article>
          <article><span>Bookings</span><strong>{summary?.bookings ?? '—'}</strong><small>All-time reservations</small></article>
          <article className="stat-revenue"><span>Booked revenue</span><strong>{summary ? formatPrice(summary.revenue) : '—'}</strong><small>Confirmed and completed</small></article>
        </div>

        <section className="admin-workspace">
          <div className="admin-tabs">
            <button className={tab === 'fleet' ? 'selected' : ''} onClick={() => setTab('fleet')}>Fleet <span>{cars.length}</span></button>
            <button className={tab === 'bookings' ? 'selected' : ''} onClick={() => setTab('bookings')}>Bookings <span>{bookings.length}</span></button>
            <button className="refresh-button" onClick={loadData}>↻ Refresh</button>
          </div>

          {tab === 'fleet' ? (
            <>
              <div className="workspace-title"><div><h2>Vehicle inventory</h2><p>Manage availability, categories and daily pricing.</p></div><button className="dialog-primary add-car-button" onClick={() => setForm({ ...blankCar })}>＋ Add vehicle</button></div>
              <div className="inventory-list">
                {cars.map((car) => (
                  <article className="inventory-row" key={car._id}>
                    <img src={car.image} alt="" />
                    <div className="inventory-name"><strong>{car.name}</strong><span>{car.category} · {car.seats} seats · {car.location}</span></div>
                    <strong className="inventory-price">{formatPrice(car.pricePerDay)}<small>/ day</small></strong>
                    <span className={`status-pill ${car.available ? 'status-confirmed' : 'status-cancelled'}`}>{car.available ? 'Available' : 'Hidden'}</span>
                    <div className="inventory-actions">
                      <button onClick={() => setForm({ ...car })}>Edit</button>
                      <button onClick={() => setAvailability(car)}>{car.available ? 'Hide' : 'Publish'}</button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="workspace-title"><div><h2>Reservations</h2><p>Review and update customer bookings.</p></div></div>
              <div className="booking-table-wrap">
                <table className="booking-table">
                  <thead><tr><th>Customer</th><th>Vehicle</th><th>Dates</th><th>Total</th><th>Status</th></tr></thead>
                  <tbody>
                    {bookings.map((booking) => (
                      <tr key={booking._id}>
                        <td><strong>{booking.user?.name || 'Unknown'}</strong><small>{booking.user?.email}</small></td>
                        <td>{booking.car?.name || 'Unavailable'}</td>
                        <td>{new Date(booking.pickupDate).toLocaleDateString()} – {new Date(booking.dropoffDate).toLocaleDateString()}</td>
                        <td><strong>{formatPrice(booking.totalPrice)}</strong></td>
                        <td>
                          <select value={booking.status} onChange={(event) => updateBooking(booking._id, event.target.value)}>
                            {['confirmed', 'completed', 'cancelled'].map((status) => <option key={status} value={status}>{status}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                    {bookings.length === 0 && <tr><td colSpan="5" className="table-empty">No bookings yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </section>

      {form && (
        <div className="dialog-scrim" onMouseDown={() => setForm(null)}>
          <form className="account-dialog car-form" onSubmit={saveCar} onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="dialog-x" onClick={() => setForm(null)} aria-label="Close dialog">×</button>
            <span className="eyebrow">Fleet management</span>
            <h2>{form._id ? 'Edit vehicle.' : 'Add a vehicle.'}</h2>
            <div className="car-form-grid">
              <label>Vehicle name<input name="name" required value={form.name} onChange={updateForm} /></label>
              <label>Category<select name="category" value={form.category} onChange={updateForm}>{['Electric', 'SUV', 'Sport', 'Compact', 'Luxury'].map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Seats<input name="seats" type="number" min="2" max="12" required value={form.seats} onChange={updateForm} /></label>
              <label>Transmission<select name="transmission" value={form.transmission} onChange={updateForm}>{['Automatic', 'Manual'].map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Price per day (PKR)<input name="pricePerDay" type="number" min="1" required value={form.pricePerDay} onChange={updateForm} /></label>
              <label>Location<input name="location" required value={form.location} onChange={updateForm} /></label>
              <label className="full-field">Image URL<input name="image" type="url" required value={form.image} onChange={updateForm} /></label>
              <label className="check-field"><input name="featured" type="checkbox" checked={Boolean(form.featured)} onChange={updateForm} /> Feature on the storefront</label>
            </div>
            <button className="dialog-primary" disabled={busy}>{busy ? 'Saving…' : form._id ? 'Save changes' : 'Add to fleet'}</button>
          </form>
        </div>
      )}
    </main>
  )
}
