import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { pool } from '../db/pool.js';
const router = Router();
const fields = `id,slug,brand,model,category,city,daily_rate,seats,transmission,fuel_type,description,image_path,is_active`;
const cities = ['Lahore', 'Islamabad', 'Karachi', 'Faisalabad', 'Multan', 'Peshawar'];
const categories = ['Economy', 'Sedan', 'SUV', 'Luxury'];
const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Karachi' }).format(new Date());
const dateOnly = (value) =>
  typeof value === 'string' &&
  value >= today() &&
  /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
router.get('/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (e) {
    next(e);
  }
});
router.get('/cars', async (req, res, next) => {
  try {
    const { city, category, maxPrice, pickupDate, returnDate, sort } = req.query;
    if (city && !cities.includes(city))
      return res
        .status(400)
        .json({ error: { code: 'INVALID_CITY', message: 'Choose a supported Pakistani city.' } });
    if (category && !categories.includes(category))
      return res.status(400).json({
        error: { code: 'INVALID_CATEGORY', message: 'Choose a supported vehicle category.' },
      });
    if (maxPrice !== undefined && (!Number.isFinite(Number(maxPrice)) || Number(maxPrice) < 0))
      return res.status(400).json({
        error: { code: 'INVALID_PRICE', message: 'Maximum price must be a non-negative number.' },
      });
    if (
      (pickupDate && !dateOnly(pickupDate)) ||
      (returnDate && !dateOnly(returnDate)) ||
      Boolean(pickupDate) !== Boolean(returnDate) ||
      (pickupDate && returnDate <= pickupDate)
    )
      return res.status(400).json({
        error: {
          code: 'INVALID_DATES',
          message: 'Provide valid pickup and return dates, with return after pickup.',
        },
      });
    const values = [];
    const where = ['c.is_active = TRUE'];
    if (city) {
      values.push(city);
      where.push(`c.city=$${values.length}`);
    }
    if (category) {
      values.push(category);
      where.push(`c.category=$${values.length}`);
    }
    if (maxPrice !== undefined) {
      values.push(Number(maxPrice));
      where.push(`c.daily_rate<=$${values.length}`);
    }
    let availability = '';
    if (pickupDate) {
      values.push(pickupDate, returnDate);
      availability = `AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.car_id=c.id AND b.status IN ('pending','confirmed') AND $${values.length - 1}::date < b.return_date AND $${values.length}::date > b.pickup_date)`;
    }
    const order = sort === 'price_desc' ? 'c.daily_rate DESC' : 'c.daily_rate ASC';
    const result = await pool.query(
      `SELECT ${fields} FROM cars c WHERE ${where.join(' AND ')} ${availability} ORDER BY ${order}`,
      values,
    );
    res.json({ cars: result.rows });
  } catch (e) {
    next(e);
  }
});
router.get('/cars/:id', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT ${fields} FROM cars WHERE (id::text=$1 OR slug=$1) AND is_active=TRUE`,
      [req.params.id],
    );
    if (!result.rowCount)
      return res
        .status(404)
        .json({ error: { code: 'CAR_NOT_FOUND', message: 'This vehicle could not be found.' } });
    res.json({ car: result.rows[0] });
  } catch (e) {
    next(e);
  }
});

// Keep phone numbers comparable with both formats saved by the midterm app.
function mobile(value) {
  if (typeof value !== 'string') return '';
  const local = value.replace(/[\s()-]/g, '').replace(/^\+92/, '0');
  return /^03\d{9}$/.test(local) ? local : '';
}

function fail(status, code, message) {
  throw Object.assign(new Error(message), { status, code });
}
function duration(pickup, returned) {
  if (!dateOnly(pickup) || !dateOnly(returned) || returned <= pickup)
    fail(400, 'INVALID_DATES', 'Pickup must be today or later, and return must be after pickup.');
  return (Date.parse(returned) - Date.parse(pickup)) / 86400000;
}
async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// Lock the car before checking overlaps so simultaneous requests can't reserve it twice.
async function availableCar(client, id, pickup, returned, excludeId = null) {
  const {
    rows: [car],
  } = await client.query(
    'SELECT id,city,daily_rate FROM cars WHERE id=$1 AND is_active FOR UPDATE',
    [id],
  );
  if (!car) fail(404, 'CAR_NOT_FOUND', 'This vehicle is no longer available.');
  const conflict = await client.query(
    `
    SELECT 1 FROM bookings WHERE car_id=$1 AND status IN ('pending','confirmed')
    AND $2::date < return_date AND $3::date > pickup_date AND id IS DISTINCT FROM $4::bigint
    LIMIT 1`,
    [id, pickup, returned, excludeId],
  );
  if (conflict.rowCount)
    fail(409, 'DATES_UNAVAILABLE', 'This vehicle is booked for some or all of those dates.');
  return car;
}

router.post('/bookings', async (req, res, next) => {
  try {
    const { carId, customerName, phone, email, pickupCity, pickupDate, returnDate } =
      req.body || {};
    const name = typeof customerName === 'string' ? customerName.trim() : '';
    const contact = mobile(phone);
    if (
      !Number.isSafeInteger(Number(carId)) ||
      Number(carId) < 1 ||
      Number(carId) > 2147483647 ||
      !name ||
      name.length > 100 ||
      !contact ||
      (email && (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
      !cities.includes(pickupCity)
    )
      fail(400, 'INVALID_BOOKING', 'Check the required fields, phone number and city.');
    const days = duration(pickupDate, returnDate);
    const reference = 'RW-' + randomBytes(6).toString('hex').toUpperCase();
    await transaction(async (client) => {
      const car = await availableCar(client, Number(carId), pickupDate, returnDate);
      if (car.city !== pickupCity)
        fail(400, 'INVALID_CITY', 'Choose the city where the car is located.');
      await client.query(
        `INSERT INTO bookings(booking_reference,car_id,customer_name,customer_phone,customer_email,pickup_city,pickup_date,return_date,total_days,total_price,status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'confirmed')`,
        [
          reference,
          car.id,
          name,
          contact,
          email || null,
          car.city,
          pickupDate,
          returnDate,
          days,
          Number(car.daily_rate) * days,
        ],
      );
    });
    res.status(201).json({ booking: { reference } });
  } catch (e) {
    next(e);
  }
});

// The shared booking desk is for this laptop's demo data only.
router.use('/bookings', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
const tripQuery = `
    SELECT b.booking_reference,b.pickup_city,b.pickup_date::text,b.return_date::text,
    b.customer_name,b.customer_phone,b.customer_email,
    b.total_days,b.total_price,b.status,c.brand,c.model,c.category,c.image_path,c.daily_rate
    FROM bookings b JOIN cars c ON c.id=b.car_id`;

router.get('/bookings', async (req, res, next) => {
  try {
    const result = await pool.query(
      tripQuery +
        `
        WHERE b.status IN ('confirmed', 'pending') AND b.return_date > $1::date
        ORDER BY b.pickup_date, b.created_at DESC, b.id DESC`,
      [today()],
    );
    res.json({ bookings: result.rows });
  } catch (e) {
    next(e);
  }
});

async function summary(db, reference) {
  const result = await db.query(tripQuery + ' WHERE b.booking_reference=$1', [reference]);
  if (!result.rowCount) fail(404, 'BOOKING_NOT_FOUND', 'No booking was found with that reference.');
  return result.rows[0];
}
router.get('/bookings/:reference', async (req, res, next) => {
  try {
    res.json({ booking: await summary(pool, req.params.reference.toUpperCase()) });
  } catch (e) {
    next(e);
  }
});

router.patch('/bookings/:reference', async (req, res, next) => {
  try {
    const reference = req.params.reference.toUpperCase();
    const { action, phone, pickupDate, returnDate } = req.body || {};
    if (!['cancel', 'reschedule'].includes(action))
      fail(400, 'INVALID_ACTION', 'Choose cancel or reschedule.');
    const booking = await transaction(async (client) => {
      const {
        rows: [current],
      } = await client.query(
        `
        SELECT id,car_id,customer_phone,pickup_date::text,status FROM bookings
        WHERE booking_reference=$1 FOR UPDATE`,
        [reference],
      );
      if (!current || !mobile(phone) || mobile(phone) !== mobile(current.customer_phone))
        fail(403, 'INVALID_CONTACT', 'Check the booking reference and original mobile number.');
      if (current.status !== 'confirmed' || current.pickup_date < today())
        fail(
          409,
          'BOOKING_CLOSED',
          'Only confirmed bookings up to the pickup date can be changed.',
        );
      if (action === 'cancel') {
        await client.query("UPDATE bookings SET status='cancelled' WHERE id=$1", [current.id]);
      } else {
        const days = duration(pickupDate, returnDate);
        const car = await availableCar(client, current.car_id, pickupDate, returnDate, current.id);
        await client.query(
          `UPDATE bookings SET pickup_date=$2,return_date=$3,total_days=$4,total_price=$5 WHERE id=$1`,
          [current.id, pickupDate, returnDate, days, days * Number(car.daily_rate)],
        );
      }
      return summary(client, reference);
    });
    res.json({ booking });
  } catch (e) {
    next(e);
  }
});
export default router;
