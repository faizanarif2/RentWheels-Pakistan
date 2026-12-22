# RentWheels · Section D — Selenium automated testing

Section D is worth 5 marks. The exam labels its two tasks E1 and E2. It asks for at least three relevant Selenium tests, their code and screenshots showing execution. RentWheels covers all four suggested areas with eight cases.

## Run the tests in PowerShell

Open Docker Desktop and wait for the engine. The existing Section A images, Google Chrome and the project's Python environment are enough. In the VS Code terminal, run the following commands.

```powershell
Set-Location D:\RentWheels
$env:HEADLESS = "false"
$env:PAUSE_FOR_SCREENSHOT = "false"
.\.venv\Scripts\python.exe selenium\run_isolated.py
```

Chrome opens automatically. Let Selenium control the window. The runner starts an independent copy of the three Section A images on a free local port with fresh sample data. The port may change on each run. It removes its own containers, network and volume when finished. The normal app on port 8080 keeps its bookings.

**Required evidence** · Capture the terminal with the eight test names, the individual results, `Ran 8 tests` and the final `OK`. Use your own run time. Expand the terminal if any line is cut off. A failure or error means the run needs attention before you report success.

### Optional browser screenshots

For an additional screenshot of one case, set the pause option and give its method name. The example below shows case 06.

```powershell
$env:HEADLESS = "false"
$env:PAUSE_FOR_SCREENSHOT = "true"
.\.venv\Scripts\python.exe selenium\run_isolated.py RentWheels.test_06_manage_bookings
```

When prompted, capture Chrome with **Windows + Shift + S**. Return to the terminal and press **Enter** so the test can finish. Running without the method name pauses at each of the eight checkpoints. Reset the option after capturing.

```powershell
$env:PAUSE_FOR_SCREENSHOT = "false"
```

Cases 04, 05, 06 and 08 are useful illustrations of validation, confirmation, the automatic list and the cancelled status. The terminal result is the main evidence of a completed execution.

## Case descriptions and pass conditions

| ID and method | What Selenium does | What must be true |
| --- | --- | --- |
| 01 · `test_01_homepage` | Opens the homepage in Chrome. | Title and headline identify RentWheels, search is enabled and featured cars appear. |
| 02 · `test_02_explore` | Clicks Explore Cars and opens the first vehicle. | The details page shows the selected brand and model with a booking form. |
| 03 · `test_03_city_filter` | Selects Lahore in the city filter. | Every card shows Lahore. The car IDs and count match the filtered API response. |
| 04 · `test_04_invalid_phone` | Fills a valid trip but submits `12345` as the phone number. | Chrome flags the phone field. No confirmation or new active booking appears for that customer. |
| 05 · `test_05_create_booking` | Submits a two-day rental using fictional customer details. | The reference matches the expected format. The estimate, confirmation and API agree on dates and total price. |
| 06 · `test_06_manage_bookings` | Opens Manage bookings with an empty reference field and selects a specific trip. | The card shows the customer, contact information, car and reference automatically. Opening it shows the same reference. |
| 07 · `test_07_reschedule` | Extends a two-day trip to four days, saves and refreshes. | The original reference remains. The new dates and four-day price match the saved API record. |
| 08 · `test_08_cancel` | Cancels a booking, returns to the list and searches by reference. | The booking leaves the current list, the car becomes available for the same dates and the reference still shows a cancelled trip. |

The tests check the API and database health before opening Chrome. Cases 06–08 create their own starting bookings through the API, so each can run independently of case 05. Selenium performs the user action under test. The suite uses explicit waits for page updates, and each booking test cancels its own active demo booking during cleanup.

## Execution report

I ran the suite with Python 3.13.7, Selenium 4.51.0 and Chrome on Windows. The application ran in Docker Desktop using the three Section A images. The API returned a connected PostgreSQL status before both runs.

| Chrome mode | Passed | Failures | Errors | Test time |
| --- | ---: | ---: | ---: | ---: |
| Visible | 8 of 8 | 0 | 0 | 12.102 s |
| Headless | 8 of 8 | 0 | 0 | 19.023 s |

Times cover the Python test suite and exclude Docker startup and cleanup. The main application still had eight bookings after testing. For the submitted report, use the results and times from your own screenshots.

## What to submit

Include [the eight tests](../selenium/test_app.py), [the isolated runner](../selenium/run_isolated.py), [the dependency list](../selenium/requirements.txt) and your execution screenshot in the submission folder. In the report include the objective, environment, case table, actual results and screenshots. Record any failures accurately. A short caption for a passing run could read “All eight Selenium cases passed in Chrome against the Dockerized RentWheels application.”

## Unattended run

```powershell
$env:HEADLESS = "true"
.\.venv\Scripts\python.exe selenium\run_isolated.py
```

The runner passes the test exit code back to the shell. Headless mode ignores screenshot pauses. For a pipeline that already starts a disposable application, set `BASE_URL` to its address and run `selenium/test_app.py` directly. Direct runs default to the main app at port 8080 and can leave cancelled test records in its database.

## First setup on another machine

Install Python 3, Chrome and Docker Desktop. Run this from the project root only if the environment or images are missing. A first run may need internet access for dependencies and ChromeDriver.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r selenium\requirements.txt
docker compose -p rentwheels build
```

If you change application source in the future, rebuild the Section A images before testing the new version. Changes to the Selenium scripts alone require no image rebuild.
