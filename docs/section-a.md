# RentWheels Pakistan · Section A

The final-term app extends the midterm project. It runs locally on Docker Desktop with Linux containers. No cloud account is needed.

## What changed in the app

1. Search by city and dates. Each available car shows the price for the whole trip. Opening a car keeps the search dates and fixes the pickup city to the vehicle's location.
2. Submit a demo booking with fictional details. Express checks availability, counts rental days and calculates the price before saving to PostgreSQL.
3. Open [Manage bookings](http://127.0.0.1:8080/my-booking). The frontend requests `GET /api/bookings`. Express joins the bookings and cars tables on the car ID, selects pending and confirmed trips whose return date is after today in Pakistan, and sorts by pickup date. React shows the resulting cards automatically.
4. Select a card to see its details. Use **Change dates** and the original mobile number to save new dates. The server checks for conflicts and recalculates the price. A rejected change leaves the original reservation intact.
5. Choose **Cancel booking** and confirm. Express updates the status in PostgreSQL. The car becomes available again and the trip leaves the current list. Reference search still works for cancelled and past trips.

The local app shows all customers' names, phone numbers and emails. Anyone who can open it can see those details. Entering the mobile number confirms a change but does not authenticate the user. Use sample data only.

![RentWheels desktop homepage](screenshots/homepage.png)

[View the mobile layout](screenshots/mobile.png) · [Compare three-day prices](screenshots/fleet.png)

## A1 · Three Docker images

| Service | Build file | What the image does |
| --- | --- | --- |
| web | [Frontend Dockerfile](../frontend/Dockerfile) | Node builds the React app with Vite. Nginx serves the result and forwards requests under `/api/` to `api:3000`. |
| api | [Backend Dockerfile](../backend/Dockerfile) | Installs the locked production dependencies and runs Express as the unprivileged Node user on port 3000. |
| db | [Database Dockerfile](../database/Dockerfile) | Packages the table definitions and eight sample cars with PostgreSQL 16. The initialization script runs only when the data directory is empty. |

The database image contains the setup script. Actual bookings live in the database volume, which can be reused when a new container starts.

## A2 · Run the services together

Start Docker Desktop. Open PowerShell and run these commands from the project folder.

### 1. Check the configuration

```powershell
Set-Location D:\RentWheels
docker compose config --quiet
docker compose config --services
```

The first Compose command checks [docker-compose.yml](../docker-compose.yml). A successful check prints nothing. The second lists `db`, `api` and `web`. The existing local `.env` can stay in place. Keep it out of Git and the submission.

### 2. Build and start

```powershell
docker compose up --build -d --wait
docker compose ps
```

`--build` builds all three images. `-d` runs them in the background. `--wait` waits for the health checks to pass. PostgreSQL starts first. Express waits for PostgreSQL, then Nginx waits for Express.

**Submission screenshot** · Docker Desktop shows the expanded RentWheels project with green indicators beside db-1, api-1 and web-1. The separate BuildKit entry is Docker's image builder.

![Three running RentWheels containers in Docker Desktop](screenshots/section-a-containers.jpg)

### 3. Verify the website, API and common network

Open [RentWheels](http://127.0.0.1:8080) and run the following commands.

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/health
docker network inspect rentwheels_rentwheels --format '{{range .Containers}}{{.Name}} {{end}}'
```

The browser connects to Nginx on local port 8080. The API and database use the internal network and have no published host ports. The health request passes through Nginx to Express, which runs a PostgreSQL query. A working stack returns `status = ok` and `database = connected`. The network inspection should list all three containers.

### 4. Verify saved data

Create a demo booking and keep the reference. Run these commands while nobody is using the demo, since replacing containers briefly interrupts the site.

```powershell
docker compose exec -T db psql -U rentwheels -d rentwheels -c "SELECT count(*) FROM bookings;"
docker compose up -d --force-recreate --wait
docker compose exec -T db psql -U rentwheels -d rentwheels -c "SELECT count(*) FROM bookings;"
```

Look up the same reference again. The named volume `rentwheels_postgres_data` is mounted at `/var/lib/postgresql/data`. This keeps bookings when the database container is replaced.

**Observed result** · All eight car rows and seven booking rows matched field by field before and after the rebuild. Two bookings met the current or upcoming criteria. These numbers change as trips are booked, cancelled or completed.

### 5. Stop or restart

```powershell
docker compose stop
docker compose up -d --wait
```

Use the first command to stop the app when finished and the second to run it again. Avoid `docker compose down -v` because it deletes the database volume.

After a laptop shutdown, open Docker Desktop and wait for the engine. All three services use `restart: unless-stopped`. If you stopped or removed the containers, run `docker compose up -d --wait` from the project folder. You only need `--build` when you change the application or Dockerfiles.

## Report checklist

| Section | Evidence and details |
| --- | --- |
| Project | Describe the midterm app, the added features and the React → Nginx → Express → PostgreSQL request path. Use the running homepage and Manage bookings page as illustrations. |
| A · 10 marks | Include all three Dockerfiles and docker-compose.yml. Capture all three running containers together in Docker Desktop or with `docker compose ps`. Explain the network, startup order and named volume. The health response and a persistence check are useful extra evidence. |
| B · 10 marks | Include the pipeline file. State its trigger and capture a successful run showing the frontend and backend build, tests, image build and push, and deployment. |
| C · 10 marks | Include Kubernetes manifests, the reachable local IP link and screenshots of `kubectl get pods`, `kubectl get svc` and the running app. Show the frontend loading database records through the API. |
| D · 5 marks | Include Selenium code and a screenshot showing at least three executed tests and their results. Describe what each test checks. |
| E · 15 marks | Put the source, output screenshots and short Word or PDF report in one folder. Name the final ZIP with your registration number. |

For each screenshot, include the task number, command or action, and a short caption explaining what the result proves. Use fresh screenshots after the rebuild so the container IDs match your own run.
