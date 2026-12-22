import { test } from 'node:test';
import assert from 'node:assert/strict';

const base = process.env.BASE_URL || 'http://127.0.0.1:8080';
async function request(path, status = 200, body, method = 'POST') {
  const response = await fetch(
    base + '/api' + path,
    body && {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data.error));
  return data;
}

test('The web proxy can reach the API and PostgreSQL', async () => {
  assert.deepEqual(await request('/health'), { status: 'ok', database: 'connected' });
});

test('A reservation can be moved and cancelled without double-booking', async (t) => {
  const date = (offset) =>
    new Date(Date.now() + (730 + offset) * 86400000).toISOString().slice(0, 10);
  const available = async (start, end) => {
    const { cars } = await request('/cars?pickupDate=' + date(start) + '&returnDate=' + date(end));
    return cars;
  };
  const [car] = await available(0, 8);
  assert.ok(car, 'Need at least one available car for the test');
  const phone = '03001234567';
  const details = { carId: car.id, customerName: 'API test', phone, email: 'demo@example.com', pickupCity: car.city };
  const dates = (start, end) => ({ pickupDate: date(start), returnDate: date(end) });
  const reserve = (start, end, expected = 201) =>
    request('/bookings', expected, { ...details, ...dates(start, end) });
  const active = new Set();
  const change = (path, body, expected = 200) =>
    request(path, expected, { phone, ...body }, 'PATCH');
  const cancel = async (path) => {
    const { booking } = await change(path, { action: 'cancel' });
    assert.equal(booking.status, 'cancelled');
    active.delete(path);
  };
  t.after(async () => {
    for (const path of active) await cancel(path);
  });
  const create = async (start, end) => {
    const { booking } = await reserve(start, end);
    const path = '/bookings/' + booking.reference;
    active.add(path);
    return path;
  };
  await reserve(1, 1, 400);
  const first = await create(0, 2);
  const listed = async (path) => {
    const { bookings } = await request('/bookings');
    assert.ok(bookings.every((b, i) => !i || bookings[i - 1].pickup_date <= b.pickup_date));
    return bookings.find((b) => '/bookings/' + b.booking_reference === path);
  };
  const trip = await listed(first);
  assert.equal(trip.pickup_date, date(0));
  assert.equal(trip.customer_name, details.customerName);
  assert.equal(trip.customer_phone, phone);
  assert.equal(trip.customer_email, details.email);
  assert.deepEqual(trip, (await request(first)).booking);
  await reserve(1, 3, 409);
  const second = await create(2, 4);
  await change(first, { action: 'cancel', phone: '03009999999' }, 403);
  await change(first, { action: 'reschedule', ...dates(1, 3) }, 409);
  assert.equal((await request(first)).booking.return_date, date(2));
  const { booking } = await change(first, {
    action: 'reschedule',
    phone: '+923001234567',
    ...dates(4, 7),
  });
  assert.equal(booking.total_days, 3);
  assert.equal((await listed(first)).return_date, date(7));
  assert.equal(Number(booking.total_price), 3 * Number(car.daily_rate));
  const hasCar = (cars) => cars.some((c) => c.id === car.id);
  assert.ok(hasCar(await available(0, 2)));
  assert.ok(!hasCar(await available(4, 7)));
  await cancel(first);
  assert.equal(await listed(first), undefined);
  assert.equal((await request(first)).booking.status, 'cancelled');
  assert.ok(hasCar(await available(4, 7)));
  await change(first, { action: 'reschedule', ...dates(0, 2) }, 409);
  await cancel(second);
});
