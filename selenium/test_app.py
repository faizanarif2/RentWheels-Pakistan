"""Section D: eight independent RentWheels browser tests. See docs/section-d.md."""

import json
import os
import re
import sys
import unittest
from datetime import date, timedelta
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from uuid import uuid4

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait


BASE = os.getenv("BASE_URL", "http://127.0.0.1:8080").rstrip("/")
HEADLESS = os.getenv("HEADLESS", "false").lower() in ("true", "1", "yes")
PAUSE = os.getenv("PAUSE_FOR_SCREENSHOT", "false").lower() in ("true", "1", "yes")
PHONE = "03001234567"


def api(path, method="GET", **fields):
    """Use the public API for test data, independent checks and cleanup."""
    request = Request(
        BASE + "/api" + path, method=method,
        data=json.dumps(fields).encode() if fields else None,
        headers={"Content-Type": "application/json"},
    )
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def rupees(text):
    """Read whole rupees regardless of the browser's currency symbol."""
    return int(re.sub(r"\D", "", text))


class RentWheels(unittest.TestCase):
    def __str__(self):
        return self.shortDescription() or self.id()

    @classmethod
    def setUpClass(cls):
        print(f"\nRentWheels | Section D | Chrome {'headless' if HEADLESS else 'visible'}")
        print(f"Application: {BASE}", flush=True)
        try:
            health = api("/health")
        except OSError as exc:
            raise RuntimeError(f"Cannot reach {BASE}/api/health. Check Docker Compose.") from exc
        if health.get("status") != "ok" or health.get("database") != "connected":
            raise RuntimeError(f"Application not ready: {health}")
        print("API ready | PostgreSQL connected\n", flush=True)
        options = webdriver.ChromeOptions()
        options.add_argument("--window-size=1440,1000")
        options.add_argument("--disable-notifications")
        if HEADLESS:
            options.add_argument("--headless=new")
        cls.driver = webdriver.Chrome(options=options)
        cls.addClassCleanup(cls.driver.quit)
        cls.driver.set_page_load_timeout(30)
        cls.wait = WebDriverWait(cls.driver, 15)

    def setUp(self):
        self.name = "Demo Traveller " + uuid4().hex[:8]
        self.email = self.name.split()[-1] + "@example.com"

    def visible(self, selector):
        return self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, selector)),
            f"Expected a visible {selector} on {self.driver.current_url}",
        )

    def click(self, selector):
        button = self.wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, selector)))
        self.driver.execute_script(
            "arguments[0].scrollIntoView({block:'center', behavior:'instant'})", button
        )
        button.click()

    def checkpoint(self):
        if PAUSE and not HEADLESS:
            input("\nTake your browser screenshot, then press Enter in this terminal... ")

    def available_trip(self):
        # Check a four-day window so the two-day booking can also be extended.
        for weeks in range(4, 16):
            start = date.today() + timedelta(weeks=weeks)
            end = start + timedelta(days=4)
            choices = api(f"/cars?pickupDate={start}&returnDate={end}")["cars"]
            if choices:
                self.car = choices[0]
                self.pickup = start.isoformat()
                self.returned = (start + timedelta(days=2)).isoformat()
                self.extended = end.isoformat()
                self.rate = int(float(self.car["daily_rate"]))
                return
        self.fail("No free four-day test window in the next 12 weekly samples.")

    def booking_form(self):
        self.available_trip()
        self.driver.get(
            f"{BASE}/cars/{self.car['id']}?pickupDate={self.pickup}&returnDate={self.returned}"
        )
        self.visible('[data-testid="customer-name"]').send_keys(self.name)
        self.visible('input[name="email"]').send_keys(self.email)
        self.assertEqual(self.visible('[name="pickupDate"]').get_property("value"), self.pickup)
        self.assertEqual(self.visible('[name="returnDate"]').get_property("value"), self.returned)

    def cancel_if_active(self, ref):
        saved = api("/bookings/" + ref)["booking"]
        self.assertEqual(saved["customer_name"], self.name, "Unexpected test booking owner")
        if saved["status"] == "confirmed":
            api("/bookings/" + ref, "PATCH", action="cancel", phone=PHONE)

    def create_fixture(self):
        """Each management test starts with its own fresh booking."""
        self.available_trip()
        booking = api(
            "/bookings", "POST", carId=self.car["id"], pickupCity=self.car["city"],
            pickupDate=self.pickup, returnDate=self.returned,
            customerName=self.name, phone=PHONE, email=self.email,
        )["booking"]
        ref = booking["reference"]
        self.addCleanup(self.cancel_if_active, ref)
        return ref

    def open_trip(self, ref):
        self.driver.get(f"{BASE}/my-booking?ref={ref}")
        self.assertEqual(self.visible('[data-testid="booking-reference"]').text, ref)

    def assert_trip(self, ref, days, returned):
        summary = self.visible('[data-testid="booking-summary"]')
        self.assertIn(self.name, summary.text)
        self.assertIn(ref, summary.text)
        self.assertIn(f"{self.pickup} → {returned}", summary.text)
        self.assertIn(f"{days} days", summary.text)
        self.assertEqual(rupees(self.visible(".total-row strong").text), days * self.rate)
        saved = api("/bookings/" + ref)["booking"]
        self.assertEqual(saved["status"], "confirmed")
        self.assertEqual(saved["customer_name"], self.name)
        self.assertEqual(saved["pickup_date"], self.pickup)
        self.assertEqual(saved["return_date"], returned)
        self.assertEqual(saved["total_days"], days)
        self.assertEqual(float(saved["total_price"]), days * self.rate)

    def test_01_homepage(self):
        """01  Homepage loads with search and featured cars"""
        self.driver.get(BASE + "/")
        self.assertIn("RentWheels", self.driver.title)
        self.assertIn("Find the car", self.visible("h1").text)
        self.assertTrue(self.visible(".search-button").is_enabled())
        self.visible('.featured [data-testid="car-card"]')
        self.checkpoint()

    def test_02_explore(self):
        """02  Explore Cars opens the fleet and correct car details"""
        self.driver.get(BASE + "/")
        self.click('nav a[href="/cars"]')
        self.visible(".listing-panel")
        self.assertEqual(urlparse(self.driver.current_url).path, "/cars")
        card = self.visible('[data-testid="car-card"]')
        brand = card.find_element(By.CSS_SELECTOR, ".car-heading .eyebrow").text
        model = card.find_element(By.CSS_SELECTOR, ".car-heading h3").text
        self.click('[data-testid="car-details-link"]')
        self.assertEqual(self.visible(".detail-copy h1").text.lower(), f"{brand} {model}".lower())
        self.visible('[data-testid="booking-form"]')
        self.checkpoint()

    def test_03_city_filter(self):
        """03  Lahore filter matches the cars returned by the API"""
        expected = {car["id"] for car in api("/cars?city=Lahore")["cars"]}
        self.assertTrue(expected, "Expected the seeded Lahore fleet")
        self.driver.get(BASE + "/cars")
        self.visible(".city-label")
        Select(self.visible(".filters select")).select_by_visible_text("Lahore")
        self.wait.until(EC.url_contains("city=Lahore"))
        self.wait.until(EC.text_to_be_present_in_element(
            (By.CSS_SELECTOR, ".results-line"), f"{len(expected)} vehicle"
        ))
        labels = self.driver.find_elements(By.CSS_SELECTOR, ".city-label")
        self.assertEqual([label.text for label in labels], ["Lahore"] * len(expected))
        links = self.driver.find_elements(By.CSS_SELECTOR, '[data-testid="car-details-link"]')
        ids = {int(urlparse(link.get_attribute("href")).path.split("/")[-1]) for link in links}
        self.assertEqual(ids, expected)
        self.checkpoint()

    def test_04_invalid_phone(self):
        """04  Invalid mobile number blocks the booking form"""
        self.booking_form()
        phone = self.visible('[name="phone"]')
        phone.send_keys("12345")
        self.click('[data-testid="submit-booking"]')
        self.assertTrue(self.driver.execute_script(
            "return arguments[0].validity.patternMismatch && document.activeElement===arguments[0]",
            phone,
        ))
        self.assertFalse(self.driver.find_elements(By.CSS_SELECTOR, ".summary-card"))
        self.assertFalse(any(b["customer_name"] == self.name for b in api("/bookings")["bookings"]))
        self.checkpoint()

    def test_05_create_booking(self):
        """05  Valid booking saves a reference and correct two-day price"""
        self.booking_form()
        self.visible('[name="phone"]').send_keys(PHONE)
        self.assertEqual(rupees(self.visible(".estimate-box strong").text), 2 * self.rate)
        self.click('[data-testid="submit-booking"]')
        self.wait.until(EC.url_contains("/booking-success/"))
        ref = urlparse(self.driver.current_url).path.split("/")[-1]
        self.assertRegex(ref, r"^RW-[0-9A-F]{12}$")
        self.addCleanup(self.cancel_if_active, ref)
        self.assertEqual(self.visible('[data-testid="booking-reference"]').text, ref)
        self.assert_trip(ref, 2, self.returned)
        self.checkpoint()

    def test_06_manage_bookings(self):
        """06  Manage bookings lists the trip without a reference search"""
        ref = self.create_fixture()
        self.driver.get(BASE + "/")
        self.click('nav a[href="/my-booking"]')
        card = f'[data-testid="current-trip"][href*="{ref}"]'
        text = self.visible(card).text
        self.assertEqual(self.visible("#reference").get_property("value"), "")
        for field in (self.name, PHONE, self.email, ref, self.car["model"]):
            self.assertIn(field, text)
        self.checkpoint()
        self.click(card)
        self.assertEqual(self.visible(".summary-card .reference").text, ref)

    def test_07_reschedule(self):
        """07  Rescheduling updates the dates and price after reload"""
        ref = self.create_fixture()
        self.open_trip(ref)
        self.click(".trip-actions .button-light")
        # A native setter handles both dd/mm and mm/dd Chrome date controls.
        field = self.visible('.manage [name="returnDate"]')
        self.driver.execute_script("""
            const [field, value] = arguments;
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, value);
            field.dispatchEvent(new Event('input', {bubbles: true}));
        """, field, self.extended)
        self.wait.until(EC.text_to_be_present_in_element(
            (By.CSS_SELECTOR, ".manage .trip-rate"), "4 days"
        ))
        self.visible('.manage [name="phone"]').send_keys(PHONE)
        self.click('.manage button[type="submit"]')
        self.visible('.trip-actions [role="status"]')
        self.driver.refresh()
        self.assert_trip(ref, 4, self.extended)
        self.checkpoint()

    def test_08_cancel(self):
        """08  Cancellation removes the trip and releases the car"""
        ref = self.create_fixture()
        self.open_trip(ref)
        query = f"/cars?pickupDate={self.pickup}&returnDate={self.returned}"
        self.assertNotIn(self.car["id"], [c["id"] for c in api(query)["cars"]])
        self.click(".trip-actions .cancel")
        self.visible('.manage [name="phone"]').send_keys(PHONE)
        self.click(".manage .danger")
        self.visible(".status-chip.cancelled")
        self.click(".back-link")
        self.visible("#current-title span")  # Waiting for data avoids a false empty list.
        self.assertFalse(self.driver.find_elements(By.CSS_SELECTOR, f'a.current-trip[href*="{ref}"]'))
        self.assertIn(self.car["id"], [c["id"] for c in api(query)["cars"]])
        self.visible("#reference").send_keys(ref)
        self.click(".lookup-control button")
        self.assertEqual(self.visible(".summary-card .reference").text, ref)
        self.assertEqual(self.visible(".status-chip.cancelled").text.lower(), "cancelled")
        self.checkpoint()


if __name__ == "__main__":
    runner = unittest.TextTestRunner(stream=sys.stdout, verbosity=2, descriptions=False)
    unittest.main(testRunner=runner)
