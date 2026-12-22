# Section B · CI/CD with GitHub Actions

## B1 · What the pipeline does

GitHub runs [ci-cd.yml](../.github/workflows/ci-cd.yml) on temporary Ubuntu machines. Each job waits for the previous job to succeed.

| Job | What happens | Evidence in the job log |
| --- | --- | --- |
| 1. Build | Docker Compose uses the three Section A Dockerfiles. Vite builds the frontend, Node installs the API dependencies and PostgreSQL gets the initialization script. The job checks the API entry point and generated HTML. | Three built images and an uploaded archive named `rentwheels-images`. |
| 2. Test | The next machine loads those images, starts a clean Compose stack and runs the Node API suite and headless Selenium. | Two API tests and eight browser tests pass. |
| 3. Publish | The job loads the same tested images and pushes them to Docker Hub with commit-specific tags. | Three successful pushes with image digests. |
| 4. Deploy | Kind creates a temporary Kubernetes cluster. The job configures registry access and generates a fresh database password, then applies the [Kubernetes template](../k8s/rentwheels.yaml). | All three rollouts finish, the volume binds, and the web service returns the homepage, a connected database and a non-empty fleet. |

The archive passes the tested images between jobs. It expires after one day. Docker Hub holds the published images for later deployment. The temporary Kubernetes cluster is deleted at the end of the run. Section C uses a separate cluster on the laptop.

## B2 · What starts a run

- A push to `main` starts all four jobs. This is the run to capture for grading.
- A pull request targeting `main` builds and tests only. Docker Hub credentials are used only for publication and deployment on `main`.
- **Actions → RentWheels CI/CD → Run workflow** starts a manual run after the workflow is present on the default branch. Choose `main` for all four jobs.

## First push from VS Code

The repository needs two **Actions repository secrets**. `DOCKERHUB_USERNAME` is the Docker ID that owns the repository. `DOCKERHUB_TOKEN` is a Docker Hub access token with read and write permissions. The workflow expects a Docker Hub repository named `rentwheels`. If you chose a different name, edit `DOCKERHUB_REPOSITORY` in the workflow before pushing. Keep both secret values out of the code, terminal output and report.

Open PowerShell in VS Code and run these commands in order.

```powershell
Set-Location D:\RentWheels
git status -sb
git add .github/workflows/ci-cd.yml k8s/rentwheels.yaml docs/section-b.md README.md
git diff --cached --stat
git commit -m "Add GitHub Actions build, test, Docker Hub publish and Kubernetes deployment"
git push origin main
```

Before committing, check that the branch is `main` and the staged summary lists the four intended files. The push starts the pipeline automatically. The laptop's Docker Desktop and local Kubernetes are not required for this run.

## Check the result and collect evidence

1. Open [GitHub Actions](https://github.com/faizanarif2/RentWheels-Pakistan/actions) and select **RentWheels CI/CD**, then the run for your push.
2. Open each job to see its commands. If one fails, expand its first failed step. Fix the cause before rerunning. If the one-day artifact has expired, choose **Re-run all jobs**.
3. For the required screenshot, capture the summary showing the workflow name, the commit, and all four green jobs. Submit the YAML workflow with the report. A local test run alone cannot demonstrate a successful GitHub pipeline.
4. Optional supporting evidence includes the test output, the Kubernetes rollout and health checks, and the Docker Hub **Tags** tab. Expect `web-<commit>`, `api-<commit>` and `db-<commit>`, all with the same full Git commit ID. Find the ID with `git rev-parse HEAD` immediately after the push.

## If a step fails

| Message or symptom | Check |
| --- | --- |
| No workflow appears | Check the pushed branch, the workflow path and Settings → Actions → General. |
| Docker login fails | Verify the two secret names, the Docker ID and token expiry. |
| Push denied | Check repository ownership, the name in the workflow and token write access. |
| ImagePullBackOff | Read the deployment job's events and compare the requested image tags to Docker Hub. |
| A deployment is skipped | Check the earlier jobs and confirm the run was a push to `main` or a manual run on `main`. |
