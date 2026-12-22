import { useEffect, useState } from 'react';
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowRight,
  Armchair,
  CalendarDays,
  CarFront,
  Check,
  Clock3,
  Menu,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Fuel,
  Settings2,
} from 'lucide-react';
import { api, money } from './api.js';

const cities = ['Lahore', 'Islamabad', 'Karachi', 'Faisalabad', 'Multan', 'Peshawar'];
const categories = ['Economy', 'Sedan', 'SUV', 'Luxury'];
const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Karachi' }).format(new Date());
const nextDay = (value) =>
  new Date(Date.parse(value || today()) + 86400000).toISOString().slice(0, 10);
const tripDays = (a, b) => (a && b && b > a ? (Date.parse(b) - Date.parse(a)) / 86400000 : 0);
const future = (offset) => {
  const d = new Date(today());
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="header">
      <div className="nav-wrap">
        <Link className="brand" to="/">
          <span className="brand-mark">
            <CarFront size={22} />
          </span>
          <span>
            rentwheels<span className="brand-country">PAKISTAN</span>
          </span>
        </Link>
        <button
          className="mobile-toggle"
          aria-label="Toggle navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? 'nav-links open' : 'nav-links'}>
          <NavLink to="/" onClick={() => setOpen(false)}>
            Home
          </NavLink>
          <NavLink to="/cars" onClick={() => setOpen(false)}>
            Explore Cars
          </NavLink>
          <a href="/#how-it-works" onClick={() => setOpen(false)}>
            How It Works
          </a>
          <Link className="nav-cta" to="/my-booking" onClick={() => setOpen(false)}>
            Manage bookings <ArrowRight size={16} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark">
              <CarFront size={22} />
            </span>
            <span>
              rentwheels<span className="brand-country">PAKISTAN</span>
            </span>
          </Link>
          <p>Good journeys start with a better plan.</p>
        </div>
        <div className="footer-links">
          <Link to="/cars">Explore cars</Link>
          <Link to="/my-booking">Manage bookings</Link>
          <a href="/#how-it-works">How it works</a>
        </div>
        <p className="disclaimer">
          Educational demo · Sample cars and rates · No real reservations are made
        </p>
      </div>
      <div className="copyright">
        © 2026 RentWheels Pakistan <span>Illustrative fleet and prices for demonstration</span>
      </div>
    </footer>
  );
}
function Layout({ children }) {
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}
function CarImage({ car, className = '' }) {
  const [failed, setFailed] = useState(false);
  const imagePath = car.image_path?.replace(/\.svg$/i, '.jpg');
  return failed ? (
    <div className={`car-placeholder ${className}`}>
      <CarFront size={48} />
      <span>
        {car.brand} {car.model}
      </span>
    </div>
  ) : (
    <img
      className={className}
      src={imagePath || car.image_path}
      alt={`${car.brand} ${car.model}`}
      onError={() => setFailed(true)}
    />
  );
}
function CarCard({ car }) {
  const [params] = useSearchParams();
  const days = tripDays(params.get('pickupDate'), params.get('returnDate'));
  return (
    <article className="car-card" data-testid="car-card">
      <div className="car-photo">
        <CarImage car={car} />
        <span className="photo-label">{car.category}</span>
      </div>
      <div className="car-content">
        <div className="car-heading">
          <div>
            <span className="eyebrow">{car.brand}</span>
            <h3>{car.model}</h3>
          </div>
          <span className="city-label">
            <MapPin size={14} />
            {car.city}
          </span>
        </div>
        <div className="car-specs">
          <span>
            <Armchair size={15} />
            {car.seats} seats
          </span>
          <span>
            <Settings2 size={15} />
            {car.transmission}
          </span>
        </div>
        {days > 0 && (
          <div className="trip-rate">
            {days} {days === 1 ? 'day' : 'days'}{' '}
            <strong>{money(days * car.daily_rate)} total</strong>
          </div>
        )}
        <div className="card-bottom">
          <p>
            <strong>{money(car.daily_rate)}</strong>
            <small> / day</small>
          </p>
          <Link
            data-testid="car-details-link"
            className="text-link"
            to={`/cars/${car.id}${params.size ? `?${params}` : ''}`}
          >
            View details <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
function SearchBox({ initial = {}, compact = false }) {
  const navigate = useNavigate();
  const [city, setCity] = useState(initial.city || '');
  const [pickup, setPickup] = useState(initial.pickupDate || '');
  const [ret, setRet] = useState(initial.returnDate || '');
  return (
    <form
      className={`search-box ${compact ? 'compact' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        const q = new URLSearchParams();
        if (city) q.set('city', city);
        if (pickup) q.set('pickupDate', pickup);
        if (ret) q.set('returnDate', ret);
        navigate(`/cars?${q.toString()}`);
      }}
    >
      <label>
        <span>
          <MapPin size={16} /> Pickup city
        </span>
        <select value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">All cities</option>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        <span>
          <CalendarDays size={16} /> Pick-up
        </span>
        <input
          aria-label="Pickup date"
          required={!!ret}
          type="date"
          min={today()}
          value={pickup}
          onChange={(e) => setPickup(e.target.value)}
        />
      </label>
      <label>
        <span>
          <CalendarDays size={16} /> Return
        </span>
        <input
          aria-label="Return date"
          required={!!pickup}
          type="date"
          min={nextDay(pickup)}
          value={ret}
          onChange={(e) => setRet(e.target.value)}
        />
      </label>
      <button className="button button-primary search-button" type="submit">
        <Search size={18} /> Find a car
      </button>
    </form>
  );
}
function Home() {
  const [cars, setCars] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api
      .cars('?sort=price_asc')
      .then((d) => setCars(d.cars.slice(0, 4)))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker">
              <span /> YOUR NEXT JOURNEY STARTS HERE
            </span>
            <h1>
              Find the car.
              <br />
              <em>Feel the freedom.</em>
            </h1>
            <p>
              Compare daily rates across six Pakistani cities. Pick your travel dates to see
              available cars and the full trip cost.
            </p>
            <div className="hero-trust">
              <span>
                <Check size={16} /> Upfront trip totals
              </span>
              <span>
                <Check size={16} /> Change dates online
              </span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="sun-orb" />
            <div className="road-line" />
            <img src="/cars/road-trip.svg" alt="" />
            <div className="hero-note">
              <span className="note-icon">
                <MapPin size={17} />
              </span>
              <span>
                <b>Made for the road</b>
                <small>Explore destinations across Pakistan</small>
              </span>
            </div>
          </div>
          <div className="hero-search">
            <SearchBox />
          </div>
        </div>
      </section>
      <section className="section featured">
        <div className="section-head">
          <div>
            <span className="eyebrow">FEATURED CARS</span>
            <h2>Find your kind of drive</h2>
            <p>Start with the four lowest daily rates in our fleet.</p>
          </div>
          <Link className="text-link" to="/cars">
            See all cars <ArrowRight size={16} />
          </Link>
        </div>
        {error && <p className="inline-error">{error}</p>}
        <CarGrid
          cars={cars}
          loading={loading}
          empty="No sample vehicles are available right now."
        />
      </section>
      <section className="category-strip">
        <div className="section category-inner">
          <div>
            <span className="eyebrow">CHOOSE YOUR STYLE</span>
            <h2>Every trip has its car</h2>
          </div>
          <div className="category-list">
            {categories.map((c, i) => (
              <Link key={c} to={`/cars?category=${c}`} className="category-pill">
                <span className={`category-icon tone-${i}`}>
                  <CarFront size={20} />
                </span>
                <span>
                  {c}
                  <small>
                    {['Small & nimble', 'Comfortable rides', 'Room for more', 'A little extra'][i]}
                  </small>
                </span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="section how" id="how-it-works">
        <div className="section-head centered">
          <div>
            <span className="eyebrow">A SIMPLE PLAN</span>
            <h2>Three steps to the open road</h2>
            <p>See how the demo booking flow works from search to reference.</p>
          </div>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step-number">01</span>
            <div className="step-icon">
              <Search />
            </div>
            <h3>Choose your car</h3>
            <p>Filter sample vehicles by city, type, rate and travel dates.</p>
          </div>
          <div className="step">
            <span className="step-number">02</span>
            <div className="step-icon">
              <CalendarDays />
            </div>
            <h3>Share trip details</h3>
            <p>Enter a name and a Pakistani mobile number to create a demo booking.</p>
          </div>
          <div className="step">
            <span className="step-number">03</span>
            <div className="step-icon">
              <Check />
            </div>
            <h3>Manage your trip</h3>
            <p>
              Open Manage bookings to see current trips. Enter your original mobile number to change
              dates or cancel.
            </p>
          </div>
        </div>
      </section>
      <section className="trust-band">
        <div className="trust-inner">
          <div>
            <span className="eyebrow">BUILT FOR CLARITY</span>
            <h2>
              Know what to expect
              <br />
              before you set off.
            </h2>
          </div>
          <div className="trust-points">
            <div>
              <ShieldCheck />
              <span>
                <b>Transparent estimates</b>
                <small>The displayed total uses the sample daily rate and trip length.</small>
              </span>
            </div>
            <div>
              <Clock3 />
              <span>
                <b>Dates checked for availability</b>
                <small>Overlapping sample bookings are checked by the backend.</small>
              </span>
            </div>
          </div>
        </div>
      </section>
      <section className="cta section">
        <div>
          <span className="eyebrow">READY WHEN YOU ARE</span>
          <h2>Start with a place and a plan.</h2>
          <p>Browse the sample fleet and find a vehicle that fits your trip.</p>
        </div>
        <Link className="button button-light" to="/cars">
          Explore the fleet <ArrowRight size={17} />
        </Link>
      </section>
    </>
  );
}
function CarGrid({ cars, loading, empty }) {
  if (loading) return <div className="state-box">Loading the sample fleet…</div>;
  if (!cars.length)
    return (
      <div className="empty-box">
        <CarFront size={36} />
        <h3>No cars found</h3>
        <p>{empty}</p>
      </div>
    );
  return (
    <div className="car-grid">
      {cars.map((c) => (
        <CarCard key={c.id} car={c} />
      ))}
    </div>
  );
}
function Cars() {
  const [params, setParams] = useSearchParams();
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [city, setCity] = useState(params.get('city') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') || '');
  const [pickup, setPickup] = useState(params.get('pickupDate') || '');
  const [ret, setRet] = useState(params.get('returnDate') || '');
  const [sort, setSort] = useState(params.get('sort') || 'price_asc');
  const dateHint =
    (pickup || ret) && (!pickup || !ret)
      ? 'Choose both dates to check availability.'
      : pickup && (pickup < today() || ret <= pickup)
        ? 'Pick up today or later and return after pickup.'
        : '';
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({
      city,
      category,
      maxPrice,
      pickupDate: pickup,
      returnDate: ret,
      sort,
    }))
      if (v) q.set(k, v);
    setParams(q, { replace: true });
    if (dateHint) {
      setLoading(false);
      setCars([]);
      return;
    }
    api
      .cars(`?${q}`)
      .then((d) => {
        if (active) setCars(d.cars);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city, category, maxPrice, pickup, ret, sort]);
  return (
    <div className="page-shell">
      <section className="page-intro">
        <div>
          <span className="eyebrow">EXPLORE THE FLEET</span>
          <h1>Find the right car for your trip</h1>
          <p>Choose your travel dates to compare trip totals for available cars.</p>
        </div>
        <div className="intro-icon">
          <CarFront size={32} />
        </div>
      </section>
      <section className="listing-panel">
        <div className="filters-title">
          <SlidersHorizontal size={17} />
          <b>Refine your search</b>
          <button
            className="reset"
            onClick={() => {
              setCity('');
              setCategory('');
              setMaxPrice('');
              setPickup('');
              setRet('');
              setSort('price_asc');
            }}
          >
            Clear filters
          </button>
        </div>
        <div className="filters">
          <label>
            Pickup city
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Max daily price
            <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}>
              <option value="">Any price</option>
              <option value="10000">Under PKR 10,000</option>
              <option value="15000">Under PKR 15,000</option>
              <option value="25000">Under PKR 25,000</option>
            </select>
          </label>
          <label>
            Pick-up date
            <input
              type="date"
              min={today()}
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
            />
          </label>
          <label>
            Return date
            <input
              type="date"
              min={nextDay(pickup)}
              value={ret}
              onChange={(e) => setRet(e.target.value)}
            />
          </label>
          <label>
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
        </div>
        <div className="results-line" role="status">
          {dateHint || error
            ? ''
            : loading
              ? 'Checking vehicles…'
              : `${cars.length} ${cars.length === 1 ? 'vehicle' : 'vehicles'}${pickup && ret ? ' available for these dates' : ''}`}
        </div>
      </section>
      {dateHint ? (
        <div className="state-box">{dateHint}</div>
      ) : error ? (
        <div className="notice-error" role="alert">
          {error}
        </div>
      ) : (
        <CarGrid
          cars={cars}
          loading={loading}
          empty="Try adjusting your city, category, price or travel dates."
        />
      )}
    </div>
  );
}
function BookingForm({ car }) {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    pickupCity: car.city,
    pickupDate: params.get('pickupDate') || future(3),
    returnDate: params.get('returnDate') || future(5),
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const days = tripDays(form.pickupDate, form.returnDate);
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const { booking } = await api.book({ carId: car.id, ...form });
      nav(`/booking-success/${booking.reference}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="booking-form" data-testid="booking-form" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Full name
          <input
            data-testid="customer-name"
            name="customerName"
            required
            maxLength="100"
            value={form.customerName}
            onChange={update}
            placeholder="e.g. Ayesha Khan"
          />
        </label>
        <label>
          Mobile number
          <input
            data-testid="customer-phone"
            name="phone"
            required
            type="tel"
            pattern="(03[0-9]{9}|\+923[0-9]{9})"
            value={form.phone}
            onChange={update}
            placeholder="03XXXXXXXXX"
          />
          <small>Enter 03XXXXXXXXX or +923XXXXXXXXX</small>
        </label>
        <label>
          Email <span className="optional">(optional)</span>
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={update}
            placeholder="you@example.com"
          />
        </label>
        <label>
          Pickup city
          <input name="pickupCity" value={car.city} readOnly />
        </label>
        <label>
          Pick-up date
          <input
            data-testid="pickup-date"
            name="pickupDate"
            type="date"
            required
            min={today()}
            value={form.pickupDate}
            onChange={update}
          />
        </label>
        <label>
          Return date
          <input
            data-testid="return-date"
            name="returnDate"
            type="date"
            required
            min={nextDay(form.pickupDate)}
            value={form.returnDate}
            onChange={update}
          />
        </label>
      </div>
      <div className="estimate-box">
        <span>
          <small>
            {days} rental {days === 1 ? 'day' : 'days'} × {money(car.daily_rate)}/day
          </small>
          <b>Estimated total</b>
        </span>
        <strong>{money(days * Number(car.daily_rate))}</strong>
      </div>
      <p className="form-demo">
        <ShieldCheck size={16} /> Demo only. This form does not create a real world rental
        reservation.
      </p>
      {error && (
        <div className="notice-error" role="alert">
          {error}
        </div>
      )}
      <button
        data-testid="submit-booking"
        className="button button-primary full"
        disabled={saving || days < 1}
      >
        {saving ? 'Submitting…' : 'Submit demo booking'} <ArrowRight size={17} />
      </button>
    </form>
  );
}
function CarDetail() {
  const [params] = useSearchParams();
  const { id } = useParams();
  const [car, setCar] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api
      .car(id)
      .then((d) => setCar(d.car))
      .catch((e) => setError(e.message));
  }, [id]);
  if (error)
    return (
      <div className="page-shell">
        <div className="notice-error">{error}</div>
        <Link to="/cars" className="text-link">
          Back to cars
        </Link>
      </div>
    );
  if (!car) return <div className="page-shell state-box">Loading vehicle details…</div>;
  return (
    <div className="page-shell">
      <Link className="back-link" to={`/cars?${params}`}>
        ← Back to the fleet
      </Link>
      <div className="detail-grid">
        <div>
          <div className="detail-photo">
            <CarImage car={car} />
          </div>
          <div className="detail-copy">
            <span className="eyebrow">
              {car.category} · {car.city}
            </span>
            <h1>
              {car.brand} {car.model}
            </h1>
            <p>{car.description}</p>
            <div className="detail-specs">
              <span>
                <Armchair />
                {car.seats} seats
              </span>
              <span>
                <Settings2 />
                {car.transmission}
              </span>
              <span>
                <Fuel />
                {car.fuel_type}
              </span>
            </div>
          </div>
        </div>
        <aside className="booking-card">
          <div className="price-heading">
            <span>Sample daily rate</span>
            <strong>
              {money(car.daily_rate)}
              <small> / day</small>
            </strong>
          </div>
          <h2>Plan your booking</h2>
          <BookingForm car={car} />
        </aside>
      </div>
    </div>
  );
}
function TripActions({ booking, onUpdate }) {
  const [action, setAction] = useState('');
  const [pickupDate, setPickup] = useState(booking.pickup_date);
  const [returnDate, setReturn] = useState(booking.return_date);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const days = tripDays(pickupDate, returnDate);
  const cancel = action === 'cancel';
  function choose(value) {
    setAction(value);
    setError('');
    setMessage('');
    setPhone('');
    setPickup(booking.pickup_date);
    setReturn(booking.return_date);
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api.change(booking.booking_reference, {
        action,
        phone,
        ...(!cancel && { pickupDate, returnDate }),
      });
      onUpdate(result.booking);
      setAction('');
      setPhone('');
      setMessage('Travel dates updated. Your reference stays the same.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  if (!action)
    return (
      <div className="trip-actions">
        {message && <p role="status">{message}</p>}
        <button className="button button-light" onClick={() => choose('reschedule')}>
          <CalendarDays size={16} />
          Change dates
        </button>
        <button className="button cancel" onClick={() => choose('cancel')}>
          Cancel booking
        </button>
      </div>
    );
  return (
    <form className="booking-form manage" onSubmit={submit}>
      <h3>{cancel ? 'Cancel this booking?' : 'Choose new travel dates'}</h3>
      {cancel ? (
        <p>This will release the car for other travellers. You cannot undo this change.</p>
      ) : (
        <>
          <div className="form-grid">
            <label>
              New pickup date
              <input
                type="date"
                name="pickupDate"
                min={today()}
                value={pickupDate}
                onChange={(e) => setPickup(e.target.value)}
                required
              />
            </label>
            <label>
              New return date
              <input
                type="date"
                name="returnDate"
                min={nextDay(pickupDate)}
                value={returnDate}
                onChange={(e) => setReturn(e.target.value)}
                required
              />
            </label>
          </div>
          <div className="trip-rate" role="status">
            {days ? (
              <>
                New total for {days} {days === 1 ? 'day' : 'days'}
                <strong>{money(days * booking.daily_rate)}</strong>
              </>
            ) : (
              'Choose a return date after pickup.'
            )}
          </div>
        </>
      )}
      <label>
        Original mobile number
        <input
          name="phone"
          type="tel"
          required
          placeholder="03XXXXXXXXX"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="notice-error">
          {error}
        </p>
      )}
      <div className="trip-actions">
        <button
          className={'button ' + (cancel ? 'danger' : 'button-primary')}
          type="submit"
          disabled={busy || (!cancel && !days)}
        >
          {busy ? 'Saving…' : cancel ? 'Confirm cancellation' : 'Save new dates'}
        </button>
        <button
          className="button button-light"
          type="button"
          disabled={busy}
          onClick={() => choose('')}
        >
          Keep booking
        </button>
      </div>
    </form>
  );
}
function CustomerDetails({ booking }) {
  return (
    <dl className="customer-details">
      <dt>Customer</dt><dd>{booking.customer_name}</dd>
      <dt>Mobile</dt><dd>{booking.customer_phone}</dd>
      <dt>Email</dt><dd>{booking.customer_email || 'Not provided'}</dd>
    </dl>
  );
}
function BookingSummary({ booking, onUpdate }) {
  return (
    <div className="summary-card" data-testid="booking-summary">
      <div className="summary-car">
        <CarImage car={booking} />
        <span>
          <small>YOUR SAMPLE VEHICLE</small>
          <b>
            {booking.brand} {booking.model}
          </b>
        </span>
      </div>
      <div className="summary-row">
        <span>Booking reference</span>
        <strong className="reference" data-testid="booking-reference">
          {booking.booking_reference}
        </strong>
      </div>
      <CustomerDetails booking={booking} />
      <div className="summary-row">
        <span>Pickup city</span>
        <strong>{booking.pickup_city}</strong>
      </div>
      <div className="summary-row">
        <span>Travel dates</span>
        <strong>
          {String(booking.pickup_date).slice(0, 10)} → {String(booking.return_date).slice(0, 10)}
        </strong>
      </div>
      <div className="summary-row">
        <span>Rental duration</span>
        <strong>
          {booking.total_days} {booking.total_days === 1 ? 'day' : 'days'}
        </strong>
      </div>
      <div className="summary-row total-row">
        <span>Estimated total</span>
        <strong>{money(booking.total_price)}</strong>
      </div>
      <span className={'status-chip ' + booking.status}>
        {booking.status === 'cancelled' ? <X size={14} /> : <Check size={14} />}
        {booking.status}
      </span>
      {onUpdate && booking.status === 'confirmed' && booking.pickup_date >= today() && (
        <TripActions booking={booking} onUpdate={onUpdate} />
      )}
    </div>
  );
}
function Success() {
  const { reference } = useParams();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api
      .booking(reference)
      .then((d) => setBooking(d.booking))
      .catch((e) => setError(e.message));
  }, [reference]);
  return (
    <div className="page-shell narrow-page">
      {error ? (
        <div className="notice-error">{error}</div>
      ) : !booking ? (
        <div className="state-box">Loading your booking summary…</div>
      ) : (
        <>
          <div className="success-heading">
            <span className="success-icon">
              <Check size={30} />
            </span>
            <span className="eyebrow">DEMO BOOKING SUBMITTED</span>
            <h1>Your trip plan is saved.</h1>
            <p>Your trip now appears in Manage bookings. You can also look it up by reference.</p>
          </div>
          <BookingSummary booking={booking} />
          <div className="success-actions">
            <Link
              className="button button-primary"
              to={`/my-booking?ref=${booking.booking_reference}`}
            >
              Manage this booking <ArrowRight size={16} />
            </Link>
            <Link className="text-link" to="/">
              Back to home
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
const tripDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function CurrentBookings() {
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState('');
  const [ref, setRef] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const data = await api.bookings();
        if (active) {
          setTrips(data.bookings);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
    };
  }, []);
  function lookup(event) {
    event.preventDefault();
    if (ref.trim()) navigate('/my-booking?ref=' + encodeURIComponent(ref.trim().toUpperCase()));
  }
  return (
    <>
      <div className="page-intro">
        <div>
          <span className="eyebrow">TRIP PLANNER</span>
          <h1>Manage bookings</h1>
          <p>All current and upcoming trips on this local demo appear here automatically.</p>
        </div>
        <div className="intro-icon">
          <CalendarDays />
        </div>
      </div>
      <section aria-labelledby="current-title">
        <h2 id="current-title">Current bookings {trips && <span>{trips.length}</span>}</h2>
        {error && (
          <p className="notice-error" role="alert">
            {error}
          </p>
        )}
        {!trips && !error && <p role="status">Loading bookings…</p>}
        {trips?.length === 0 && (
          <div className="empty-box">
            <CalendarDays size={30} />
            <h3>No current trips</h3>
            <p>New reservations will appear here.</p>
            <Link to="/cars" className="button button-primary">
              Explore cars <ArrowRight size={16} />
            </Link>
          </div>
        )}
        {trips?.map((trip) => (
          <Link
            key={trip.booking_reference}
            className="current-trip"
            data-testid="current-trip"
            to={'/my-booking?ref=' + trip.booking_reference}
          >
            <CarImage car={trip} />
            <div className="trip-info">
              <span className="trip-city">
                <MapPin size={13} />
                {trip.pickup_city}
              </span>
              <h3>
                {trip.brand} {trip.model}
              </h3>
              <div className="trip-dates">
                {tripDate.format(new Date(trip.pickup_date))} →{' '}
                {tripDate.format(new Date(trip.return_date))}
              </div>
              <span className="reference">{trip.booking_reference}</span>
              <CustomerDetails booking={trip} />
            </div>
            <div className="trip-overview">
              <span className="status-chip">
                {trip.status === 'pending'
                  ? 'Pending'
                  : trip.pickup_date <= today()
                    ? 'In progress'
                    : 'Upcoming'}
              </span>
              <strong>{money(trip.total_price)}</strong>
              <span className="text-link">
                View trip <ArrowRight size={15} />
              </span>
            </div>
          </Link>
        ))}
      </section>
      <form className="lookup-form" onSubmit={lookup}>
        <label htmlFor="reference">
          Find any booking by reference, including past and cancelled trips
        </label>
        <div className="lookup-control">
          <input
            id="reference"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="RW-XXXXXXXXXXXX"
            required
            data-testid="booking-reference-input"
          />
          <button className="button button-primary">
            Find booking <Search size={16} />
          </button>
        </div>
      </form>
    </>
  );
}

function BookingDetails({ reference }) {
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api
      .booking(reference)
      .then((data) => setBooking(data.booking))
      .catch((err) => setError(err.message));
  }, [reference]);
  return (
    <>
      <Link to="/my-booking" className="back-link">
        ← All current bookings
      </Link>
      <div className="page-intro">
        <h1>Trip details</h1>
      </div>
      {error && (
        <div className="notice-error" role="alert">
          {error}
        </div>
      )}
      {!error && !booking && <p role="status">Loading booking…</p>}
      {booking && <BookingSummary booking={booking} onUpdate={setBooking} />}
      {booking?.status === 'cancelled' && (
        <p role="status">This trip was cancelled and no longer appears in current bookings.</p>
      )}
    </>
  );
}

function MyBooking() {
  const [params] = useSearchParams();
  const reference = params.get('ref');
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [reference]);
  return (
    <div className="page-shell narrow-page lookup-page">
      {reference ? <BookingDetails key={reference} reference={reference} /> : <CurrentBookings />}
    </div>
  );
}
function NotFound() {
  return (
    <div className="page-shell empty-box">
      <CarFront size={40} />
      <h1>We couldn’t find that page</h1>
      <Link className="button button-primary" to="/">
        Go home <ArrowRight />
      </Link>
    </div>
  );
}
export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cars" element={<Cars />} />
        <Route path="/cars/:id" element={<CarDetail />} />
        <Route path="/booking-success/:reference" element={<Success />} />
        <Route path="/my-booking" element={<MyBooking />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
