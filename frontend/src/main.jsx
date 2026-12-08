import React, { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import AccountDialog from './components/AccountDialog'
import AdminDashboard from './components/AdminDashboard'
import AuthDialog from './components/AuthDialog'
import Brand from './components/Brand'
import { formatPrice, request } from './api'
import './styles.css'

const whatsappNumber = String(import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, '')
const whatsappMessage = encodeURIComponent('Hello CARHUB, I would like to know more about renting a car.')
const whatsappUrl = whatsappNumber
  ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`
  : `https://wa.me/?text=${whatsappMessage}`

const today = () => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

const dayAfter = (date, days) => {
  const value = new Date(`${date}T00:00:00`)
  value.setDate(value.getDate() + days)
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 10)
}

function Icon({ name, size = 20 }) {
  const paths = {
    pin: 'M12 21s7-5.1 7-12a7 7 0 1 0-14 0c0 6.9 7 12 7 12Zm0-9.5A2.5 2.5 0 1 0 12 6a2.5 2.5 0 0 0 0 5.5Z',
    calendar: 'M6 2v3M18 2v3M3.5 9h17M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
    shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-11 2 2 4-4',
    key: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8Zm0 0L15 8m0 0 3 3m-3-3 3-3',
    whatsapp: 'M20.5 3.5A11.8 11.8 0 0 0 1.9 17.7L.5 23l5.4-1.4A11.8 11.8 0 0 0 20.5 3.5ZM12 21.1a9.1 9.1 0 0 1-4.6-1.2l-.3-.2-3.2.8.9-3.1-.2-.3A9.1 9.1 0 1 1 12 21.1Zm5-6.8c-.3-.2-1.7-.8-2-.9-.3-.1-.5-.2-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.2-.4-2.3-1.4-.8-.7-1.4-1.6-1.6-1.9-.2-.3 0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.4-.7-.4H7.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.1 3c.1.2 2 3.1 4.9 4.4.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.3.2-.6.2-1.1.2-1.3-.1-.2-.3-.3-.6-.5Z',
  }
  const isWhatsApp = name === 'whatsapp'
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={isWhatsApp ? 'currentColor' : 'none'} stroke={isWhatsApp ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

function App() {
  const [cars, setCars] = useState([])
  const [category, setCategory] = useState('All')
  const [location, setLocation] = useState('')
  const [pickup, setPickup] = useState(today())
  const [dropoff, setDropoff] = useState(dayAfter(today(), 4))
  const [selected, setSelected] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [fleetError, setFleetError] = useState('')
  const [loadingCars, setLoadingCars] = useState(true)
  const [quote, setQuote] = useState(null)
  const [quoteError, setQuoteError] = useState('')
  const [bookingBusy, setBookingBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [token, setToken] = useState(() => localStorage.getItem('carhub-token') || '')
  const [user, setUser] = useState(null)

  const loadCars = useCallback(async () => {
    if (!pickup || !dropoff || pickup >= dropoff) {
      setLoadingCars(false)
      setCars([])
      setFleetError('Choose a drop-off date after pick-up.')
      return
    }
    const params = new URLSearchParams({ pickupDate: pickup, dropoffDate: dropoff })
    if (category !== 'All') params.set('category', category)
    if (location.trim()) params.set('location', location.trim())
    setLoadingCars(true)
    try {
      setCars(await request(`/cars?${params}`))
      setFleetError('')
    } catch (error) {
      setFleetError(error.message)
      setCars([])
    } finally {
      setLoadingCars(false)
    }
  }, [category, location, pickup, dropoff])

  useEffect(() => { loadCars() }, [loadCars])

  useEffect(() => {
    if (!token) {
      setUser(null)
      return
    }
    request('/auth/me', { token })
      .then(setUser)
      .catch(() => {
        localStorage.removeItem('carhub-token')
        setToken('')
        setUser(null)
      })
  }, [token])

  useEffect(() => {
    if (!selected) {
      setQuote(null)
      setQuoteError('')
      return undefined
    }
    let active = true
    const params = new URLSearchParams({ carId: selected._id, pickupDate: pickup, dropoffDate: dropoff })
    setQuote(null)
    setQuoteError('')
    request(`/bookings/quote?${params}`)
      .then((result) => { if (active) setQuote(result) })
      .catch((error) => { if (active) setQuoteError(error.message) })
    return () => { active = false }
  }, [selected, pickup, dropoff])

  useEffect(() => {
    if (!notice) return undefined
    const timeout = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(timeout)
  }, [notice])

  const categories = ['All', 'Electric', 'SUV', 'Sport', 'Compact', 'Luxury']
  const selectedLocation = location.trim() || selected?.location || ''
  const dateRangeValid = pickup && dropoff && new Date(`${dropoff}T00:00:00`) > new Date(`${pickup}T00:00:00`)
  const carCount = cars.length
  const userInitial = user?.name?.slice(0, 1).toUpperCase()

  function signOut() {
    localStorage.removeItem('carhub-token')
    setToken('')
    setUser(null)
    setAccountOpen(false)
    setAdminOpen(false)
    setNotice('You have been signed out.')
  }

  function handleAuth(result) {
    localStorage.setItem('carhub-token', result.token)
    setToken(result.token)
    setUser(result.user)
    setAuthOpen(false)
    setNotice(`Welcome${result.user.name ? `, ${result.user.name.split(' ')[0]}` : ''}.`)
  }

  function changePickup(value) {
    setPickup(value)
    if (dropoff && dropoff <= value) setDropoff(dayAfter(value, 1))
  }

  async function createBooking() {
    if (!user || !token) {
      setAuthOpen(true)
      return
    }
    setBookingBusy(true)
    setQuoteError('')
    try {
      const booking = await request('/bookings', {
        method: 'POST',
        token,
        body: JSON.stringify({
          carId: selected._id,
          pickupLocation: selectedLocation,
          pickupDate: pickup,
          dropoffDate: dropoff,
        }),
      })
      setSelected(null)
      setNotice(`Reservation confirmed. Total: ${formatPrice(booking.totalPrice)}.`)
      setAccountOpen(true)
      await loadCars()
    } catch (error) {
      setQuoteError(error.message)
    } finally {
      setBookingBusy(false)
    }
  }

  if (adminOpen && user?.role === 'admin') {
    return <AdminDashboard token={token} onBack={() => setAdminOpen(false)} />
  }

  return (
    <main>
      <header className="nav">
        <Brand onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
        <nav className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
          <a href="#fleet" onClick={() => setMenuOpen(false)}>The fleet</a>
          <a href="#experience" onClick={() => setMenuOpen(false)}>The experience</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
          {user?.role === 'admin' && <button className="mobile-admin-link" onClick={() => { setAdminOpen(true); setMenuOpen(false) }}>Dashboard</button>}
        </nav>
        <div className="nav-actions">
          {user?.role === 'admin' && <button className="admin-shortcut" onClick={() => setAdminOpen(true)}>Dashboard</button>}
          <button className="account" onClick={() => user ? setAccountOpen(true) : setAuthOpen(true)}>
            {user ? <span className="nav-avatar">{userInitial}</span> : <Icon name="user" />}
            {user ? user.name.split(' ')[0] : 'Sign in'}
          </button>
        </div>
        <button className="menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle menu">☰</button>
      </header>

      <section className="hero">
        <div className="hero-orbit" aria-hidden="true"><span>01</span><span>—</span><span>THE OPEN ROAD</span></div>
        <div className="hero-copy">
          <span className="eyebrow"><i className="eyebrow-dot" /> Rental, redefined</span>
          <h1>Move without<br />the <em>limits.</em></h1>
          <p>Exceptional cars. Clear pricing. A better way to get on the road.</p>
          <a className="hero-link" href="#fleet">Explore the collection <Icon name="arrow" /></a>
        </div>
        <div className="search-panel">
          <label>
            <span><Icon name="pin" /> Pick-up location</span>
            <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or airport" />
          </label>
          <label>
            <span><Icon name="calendar" /> Pick-up</span>
            <input type="date" min={today()} value={pickup} onChange={(event) => changePickup(event.target.value)} />
          </label>
          <label>
            <span><Icon name="calendar" /> Drop-off</span>
            <input type="date" min={pickup || today()} value={dropoff} onChange={(event) => setDropoff(event.target.value)} />
          </label>
          <button className="search-button" disabled={!dateRangeValid} onClick={() => document.getElementById('fleet')?.scrollIntoView({ behavior: 'smooth' })}>
            Find a car <Icon name="arrow" />
          </button>
        </div>
        <div className="hero-note"><span>HANDPICKED CARS</span><span>·</span><span>NO HIDDEN FEES</span><span>·</span><span>READY WHEN YOU ARE</span></div>
      </section>

      <section className="trust-strip" aria-label="Our service highlights">
        <div><strong>4.9<span>/5</span></strong><span>Average guest rating</span></div>
        <div><strong>60<span>+</span></strong><span>Curated locations</span></div>
        <div><strong>24<span>/7</span></strong><span>Roadside assistance</span></div>
        <div><strong>0</strong><span>Hidden fees. Ever.</span></div>
      </section>

      <section className="fleet" id="fleet">
        <div className="section-heading">
          <div><span className="eyebrow">01 / The collection</span><h2>Choose your pace<span>.</span></h2></div>
          <div className="fleet-side-note"><span className="fleet-counter">{String(carCount).padStart(2, '0')}</span><span>cars matching<br />your trip</span></div>
        </div>
        <div className="fleet-toolbar">
          <div className="filters" aria-label="Filter by vehicle type">
            {categories.map((item) =>
              <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>
            )}
          </div>
          <span className="date-summary">{pickup && new Date(`${pickup}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} — {dropoff && new Date(`${dropoff}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
        </div>

        {fleetError ? (
          <div className="empty-state"><strong>We couldn’t load the fleet</strong><span>{fleetError}</span><button className="retry-button" onClick={loadCars}>Try again</button></div>
        ) : loadingCars ? (
          <div className="loading-grid">{[1, 2, 3].map((item) => <div className="skeleton-card" key={item}><div /><span /><span /></div>)}</div>
        ) : cars.length === 0 ? (
          <div className="empty-state"><strong>No cars match those dates</strong><span>Try another date range or explore a different category.</span><button className="retry-button" onClick={() => { setCategory('All'); setLocation(''); setPickup(today()); setDropoff(dayAfter(today(), 4)) }}>Reset your search</button></div>
        ) : (
          <div className="car-grid">
            {cars.map((car, index) => (
              <article className={`car-card ${index === 0 ? 'car-card-featured' : ''}`} key={car._id}>
                <div className="car-image">
                  <img src={car.image} alt={car.name} loading={index > 2 ? 'lazy' : 'eager'} />
                  <span>{car.category}</span>
                  {car.featured && <b className="featured-label">CARHUB SELECT</b>}
                  <span className="car-index">0{index + 1}</span>
                </div>
                <div className="car-details">
                  <div className="car-title"><div><h3>{car.name}</h3><p>{car.seats} seats <i /> {car.transmission}</p></div><div className="price"><strong>{formatPrice(car.pricePerDay)}</strong><span>/ day</span></div></div>
                  <div className="car-location"><Icon name="pin" size={15} />{car.location}</div>
                  <button onClick={() => setSelected(car)}>Explore this car <Icon name="arrow" /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="experience" id="experience">
        <div className="experience-intro">
          <span className="eyebrow">02 / The CARHUB difference</span>
          <h2>Good journeys<br />start before<br /><em>the engine.</em></h2>
          <p>We believe a great rental should feel like the best part of the trip: effortless, considered, and entirely yours.</p>
          <a href="#fleet" className="text-link">Find your next drive <Icon name="arrow" /></a>
        </div>
        <div className="experience-cards">
          <article className="experience-card">
            <span className="experience-number">01</span><div className="experience-icon"><Icon name="key" size={24} /></div>
            <h3>Only the good ones.</h3><p>Every car in the collection is handpicked, looked after, and ready for the long way round.</p>
            <span className="experience-line" />
          </article>
          <article className="experience-card experience-card-accent">
            <span className="experience-number">02</span><div className="experience-icon"><Icon name="shield" size={24} /></div>
            <h3>Clear from the start.</h3><p>See your full price before you book. No surprises at the counter. That's a promise.</p>
            <span className="experience-line" />
          </article>
          <article className="experience-card">
            <span className="experience-number">03</span><div className="experience-icon"><Icon name="user" size={24} /></div>
            <h3>People, not paperwork.</h3><p>Real support from real people, whenever the road has other plans.</p>
            <span className="experience-line" />
          </article>
        </div>
      </section>

      <section className="closing-cta">
        <span className="eyebrow">03 / Your story starts here</span>
        <h2>The road is calling.</h2>
        <button onClick={() => document.getElementById('fleet')?.scrollIntoView({ behavior: 'smooth' })}>Find your car <Icon name="arrow" /></button>
        <span className="closing-decoration" aria-hidden="true">C</span>
      </section>

      <footer id="contact">
        <div className="footer-top">
          <Brand className="footer-brand" />
          <p>Premium mobility,<br />made personal.</p>
          <a href="mailto:hello@carhub.example">hello@carhub.example <Icon name="arrow" /></a>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} CARHUB</span><span>Built for the way you move.</span><a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Back to top ↑</a></div>
      </footer>

      <a className="whatsapp-float" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Chat with CARHUB on WhatsApp">
        <Icon name="whatsapp" size={23} />
        <span>WhatsApp</span>
      </a>

      {selected && (
        <div className="dialog-scrim" onMouseDown={() => setSelected(null)}>
          <section className="car-dialog" role="dialog" aria-modal="true" aria-labelledby="selected-car-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="dialog-x" onClick={() => setSelected(null)} aria-label="Close dialog">×</button>
            <img className="car-dialog-image" src={selected.image} alt={selected.name} />
            <div className="car-dialog-copy">
              <span className="eyebrow">{selected.category} / CARHUB SELECT</span>
              <h2 id="selected-car-title">{selected.name}</h2>
              <p>{selected.location} · {selected.seats} seats · {selected.transmission}</p>
              <div className="booking-date-fields">
                <label>Pick-up<input type="date" min={today()} value={pickup} onChange={(event) => changePickup(event.target.value)} /></label>
                <label>Drop-off<input type="date" min={pickup || today()} value={dropoff} onChange={(event) => setDropoff(event.target.value)} /></label>
              </div>
              <label className="pickup-location-field">Pick-up location<input value={selectedLocation} onChange={(event) => setLocation(event.target.value)} placeholder={selected.location} /></label>
              {quoteError && <div className="inline-error" role="alert">{quoteError}</div>}
              {quote && <div className="quote-breakdown">
                <div><span>{quote.days} day{quote.days === 1 ? '' : 's'} × {formatPrice(selected.pricePerDay)}</span><strong>{formatPrice(quote.basePrice)}</strong></div>
                <div><span>Taxes</span><strong>{formatPrice(quote.taxes)}</strong></div>
                <div><span>Service fee</span><strong>{formatPrice(quote.serviceFee)}</strong></div>
                <div className="quote-total"><span>Total, all in</span><strong>{formatPrice(quote.totalPrice)}</strong></div>
              </div>}
              {!quote && !quoteError && <div className="quote-loading">Calculating your trip total…</div>}
              <button className="reserve-button" disabled={!quote || bookingBusy || !selectedLocation} onClick={createBooking}>
                {bookingBusy ? 'Confirming…' : user ? 'Confirm reservation' : 'Sign in to reserve'} <Icon name="arrow" />
              </button>
              <span className="secure-note"><Icon name="shield" size={15} /> Secure booking · Transparent pricing</span>
            </div>
          </section>
        </div>
      )}

      {authOpen && <AuthDialog onSuccess={handleAuth} onClose={() => setAuthOpen(false)} />}
      {accountOpen && user && <AccountDialog token={token} user={user} onClose={() => setAccountOpen(false)} onLogout={signOut} />}
      {notice && <div className="toast-message" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
    </main>
  )
}

createRoot(document.getElementById('root')).render(<App />)
