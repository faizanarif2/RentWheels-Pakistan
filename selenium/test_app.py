"""Visible-browser Selenium checks for the local RentWheels application."""
import os
import json
import random
import unittest
from datetime import date, timedelta
from urllib.parse import urlparse
from urllib.request import urlopen
from uuid import uuid4

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


BASE_URL = os.getenv("BASE_URL", "http://127.0.0.1:8080").rstrip("/")
HEADLESS = os.getenv("HEADLESS", "false").lower() in ("1", "true", "yes")
WAIT_SECONDS = 25


class RentWheelsLocalBrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        try:
            with urlopen(f"{BASE_URL}/api/health", timeout=5) as response:
                health = json.load(response)
        except Exception as error:
            raise RuntimeError(
                f"Local app is not reachable at {BASE_URL}. Start it with "
                "`docker compose up --build -d` and confirm "
                "`/api/health` works before running Selenium."
            ) from error

        if health.get("status") != "ok" or health.get("database") != "connected":
            raise RuntimeError(
                f"Local app or database is unhealthy: {health!r}"
            )

        print(f"Preflight passed: {BASE_URL}/api/health -> {health}")

    def setUp(self):
        options = Options()
        if HEADLESS:
            options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,1000")
        options.add_argument("--disable-notifications")
        self.driver = webdriver.Chrome(options=options)
        self.driver.set_page_load_timeout(WAIT_SECONDS)
        self.wait = WebDriverWait(self.driver, WAIT_SECONDS)

    def tearDown(self):
        if hasattr(self, "driver"):
            self.driver.quit()

    def open_fleet_and_first_car(self):
        driver = self.driver
        driver.get(BASE_URL)
        explore_link = self.wait.until(
            EC.element_to_be_clickable((By.CSS_SELECTOR, 'nav a[href="/cars"]'))
        )
        explore_link.click()
        self.wait.until(
            lambda current: urlparse(current.current_url).path.rstrip("/") == "/cars"
        )

        def find_card_or_report_error(current):
            cards = current.find_elements(By.CSS_SELECTOR, '[data-testid="car-card"]')
            if cards:
                return cards[0]
            errors = current.find_elements(By.CSS_SELECTOR, ".notice-error")
            if errors and errors[0].is_displayed():
                raise AssertionError(f"Fleet page error: {errors[0].text}")
            return False

        card = self.wait.until(find_card_or_report_error)
        details_link = card.find_element(
            By.CSS_SELECTOR, '[data-testid="car-details-link"]'
        )
        driver.execute_script(
            "arguments[0].scrollIntoView({block: 'center'});", details_link
        )
        self.wait.until(EC.element_to_be_clickable(details_link)).click()
        def form_or_detail_error(current):
            forms = current.find_elements(
                By.CSS_SELECTOR, '[data-testid="booking-form"]'
            )
            if forms and forms[0].is_displayed():
                return forms[0]
            errors = current.find_elements(By.CSS_SELECTOR, ".notice-error")
            if errors and errors[0].is_displayed():
                raise AssertionError(f"Car details error: {errors[0].text}")
            return False

        self.wait.until(form_or_detail_error)

    def set_date_input(self, selector, value):
        """Update a React-controlled date field using the native input setter."""
        field = self.driver.find_element(By.CSS_SELECTOR, selector)
        self.driver.execute_script(
            """
            const input = arguments[0];
            const value = arguments[1];
            const setter = Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype, "value"
            ).set;
            setter.call(input, value);
            input.dispatchEvent(new Event("input", { bubbles: true }));
            input.dispatchEvent(new Event("change", { bubbles: true }));
            """,
            field,
            value,
        )
        self.wait.until(
            lambda driver: driver.find_element(
                By.CSS_SELECTOR, selector
            ).get_property("value") == value
        )

    def test_01_homepage_loads_in_chrome(self):
        self.driver.get(BASE_URL)
        heading = self.wait.until(
            EC.visibility_of_element_located((By.TAG_NAME, "h1"))
        )
        self.assertIn("RentWheels", self.driver.title)
        self.assertIn("Find the car", heading.text)
        print(f"PASS homepage: {self.driver.title}")

    def test_02_fleet_and_car_details_open(self):
        self.open_fleet_and_first_car()
        heading = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, ".detail-copy h1"))
        )
        self.assertTrue(heading.text.strip())
        self.assertTrue(
            self.driver.find_element(
                By.CSS_SELECTOR, '[data-testid="booking-form"]'
            ).is_displayed()
        )
        print(f"PASS fleet/details: opened {heading.text}")

    def test_03_booking_and_reference_lookup(self):
        driver = self.driver
        self.open_fleet_and_first_car()

        pickup = date.today() + timedelta(days=random.randint(60, 500))
        returned = pickup + timedelta(days=2)
        self.set_date_input(
            '[data-testid="pickup-date"]', pickup.isoformat()
        )
        self.set_date_input(
            '[data-testid="return-date"]', returned.isoformat()
        )

        estimate = self.wait.until(
            lambda current: current.find_element(
                By.CSS_SELECTOR, ".estimate-box"
            ).text
        )
        self.assertNotIn("NaN", estimate)

        unique_name = f"Local Selenium {uuid4().hex[:8]}"
        driver.find_element(
            By.CSS_SELECTOR, '[data-testid="customer-name"]'
        ).send_keys(unique_name)
        driver.find_element(
            By.CSS_SELECTOR, '[data-testid="customer-phone"]'
        ).send_keys("03001234567")

        submit = driver.find_element(
            By.CSS_SELECTOR, '[data-testid="submit-booking"]'
        )
        self.wait.until(lambda current: submit.is_enabled())
        driver.execute_script(
            "arguments[0].scrollIntoView({block: 'center'});", submit
        )
        submit.click()

        def booking_succeeded_or_failed(current):
            if "/booking-success/" in current.current_url:
                return True
            errors = current.find_elements(
                By.CSS_SELECTOR, '[data-testid="booking-form"] .notice-error'
            )
            if errors and errors[0].is_displayed():
                raise AssertionError(f"Booking submission error: {errors[0].text}")
            return False

        self.wait.until(booking_succeeded_or_failed)
        summary = self.wait.until(
            EC.visibility_of_element_located(
                (By.CSS_SELECTOR, '[data-testid="booking-summary"]')
            )
        )
        reference = summary.find_element(
            By.CSS_SELECTOR, '[data-testid="booking-reference"]'
        ).text.strip()
        self.assertRegex(reference, r"^RW-[A-F0-9]{12}$")

        driver.get(f"{BASE_URL}/my-booking")
        # A fresh page must show the trip without typing a reference.
        card = self.wait.until(EC.visibility_of_element_located((
            By.CSS_SELECTOR, f'[data-testid="current-trip"][href*="{reference}"]'
        )))
        self.assertIn(unique_name, card.text)
        self.assertIn("03001234567", card.text)
        card.click()
        self.wait.until(EC.text_to_be_present_in_element(
            (By.CSS_SELECTOR, '[data-testid="booking-summary"]'), unique_name
        ))
        driver.get(f"{BASE_URL}/my-booking")
        reference_input = self.wait.until(
            EC.visibility_of_element_located(
                (By.CSS_SELECTOR, '[data-testid="booking-reference-input"]')
            )
        )
        reference_input.send_keys(reference)
        driver.find_element(
            By.XPATH, "//button[contains(., 'Find booking')]"
        ).click()
        found = self.wait.until(
            EC.visibility_of_element_located(
                (By.CSS_SELECTOR, '[data-testid="booking-summary"]')
            )
        )
        self.assertIn(reference, found.text)
        print(f"PASS booking, automatic listing and reference lookup: {reference}")


if __name__ == "__main__":
    unittest.main(verbosity=2, failfast=True)
