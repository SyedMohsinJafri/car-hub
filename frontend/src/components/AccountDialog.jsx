import React, { useEffect, useState } from 'react'
import { formatPrice, request } from '../api'

const dateLabel = (value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export default function AccountDialog({ token, user, onClose, onLogout }) {
  const [bookings, setBookings] = useState([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    request('/bookings/me', { token })
      .then(setBookings)
      .catch((requestError) => setError(requestError.message))
  }, [token])

  async function cancelBooking(bookingId) {
    setBusyId(bookingId)
    setError('')
    try {
      const updated = await request(`/bookings/${bookingId}/cancel`, { method: 'PATCH', token })
      setBookings((current) => current.map((booking) => booking._id === bookingId ? { ...booking, status: updated.status } : booking))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="dialog-scrim" onMouseDown={onClose}>
      <section className="account-dialog account-panel" role="dialog" aria-modal="true" aria-labelledby="account-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="dialog-x" onClick={onClose} aria-label="Close dialog">×</button>
        <span className="eyebrow">Your CARHUB</span>
        <h2 id="account-title">Hi, {user.name.split(' ')[0]}.</h2>
        <div className="account-meta"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><span>{user.email}</span></div></div>
        <div className="booking-history-heading"><h3>Your bookings</h3><span>{bookings.length} total</span></div>
        {error && <div className="inline-error" role="alert">{error}</div>}
        <div className="booking-history">
          {bookings.length === 0 && !error && <div className="history-empty">Your trips will appear here after you book a car.</div>}
          {bookings.map((booking) => (
            <article className="history-card" key={booking._id}>
              <div className="history-car">
                {booking.car?.image && <img src={booking.car.image} alt="" />}
                <div><strong>{booking.car?.name || 'Car booking'}</strong><span>{dateLabel(booking.pickupDate)} – {dateLabel(booking.dropoffDate)}</span></div>
              </div>
              <div className="history-footer">
                <span className={`status-pill status-${booking.status}`}>{booking.status}</span>
                <strong>{formatPrice(booking.totalPrice)}</strong>
                {booking.status === 'confirmed' && new Date(booking.pickupDate).getTime() - Date.now() >= 86400000 && (
                  <button disabled={busyId === booking._id} onClick={() => cancelBooking(booking._id)}>{busyId === booking._id ? 'Cancelling…' : 'Cancel'}</button>
                )}
              </div>
            </article>
          ))}
        </div>
        <button className="signout-button" onClick={onLogout}>Sign out</button>
      </section>
    </div>
  )
}
