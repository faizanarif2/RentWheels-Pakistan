# Section C · Deploy RentWheels on Docker Desktop Kubernetes

Use PowerShell in VS Code. Section A stays on port 8080. Section C uses port 8081 and a separate PostgreSQL volume. The Kubernetes database starts with sample vehicles and no Compose bookings.

## C1 · Prepare the cluster and images

1. Open Docker Desktop, wait for Kubernetes to start, then check the context and node.

```powershell
Set-Location D:\RentWheels
kubectl config use-context docker-desktop
kubectl get nodes
kubectl create namespace rentwheels
```

Continue once the node is Ready. Create the namespace once. If it already exists from an earlier attempt, reuse it.

2. In Docker Hub, open your **rentwheels → Tags** page. Check that you have `db-`, `api-` and `web-` tags ending in the same commit ID as [the successful Section B run](https://github.com/faizanarif2/RentWheels-Pakistan/actions/runs/51153698460). It starts with `d361ca4`. The helper uses the full published ID, even if you make later local commits.

3. If the repository is private, create a short-lived [Docker Hub personal access token](https://docs.docker.com/security/access-tokens/personal-access-tokens/) with permission to read private images. Enter it only at the hidden prompt. A public repository can use anonymous pulls. The local cluster does not inherit GitHub Actions secrets.

```powershell
.\.venv\Scripts\python.exe k8s\prepare_local.py
kubectl get secrets -n rentwheels
kubectl apply --dry-run=server -n rentwheels -f k8s\local.generated.yaml
```

Enter the Docker ID that owns the repository, then type `private` or `public`. The [helper](../k8s/prepare_local.py) renders the [template](../k8s/rentwheels.yaml) and sets up the local Secrets. The manifest references Secrets by name. Never include token values or decoded Secrets in screenshots. The server dry run validates the definitions without deploying the app.

4. Apply the resources, then wait for each deployment. The first pull may take several minutes.

```powershell
kubectl apply -n rentwheels -f k8s\local.generated.yaml
kubectl rollout status deployment/db -n rentwheels --timeout=10m
kubectl rollout status deployment/api -n rentwheels --timeout=10m
kubectl rollout status deployment/web -n rentwheels --timeout=10m
```

## C2 · Verify the deployment

```powershell
kubectl get pods -n rentwheels
kubectl get svc -n rentwheels
kubectl get pvc -n rentwheels
kubectl get deployments -n rentwheels -o custom-columns="SERVICE:.metadata.name,IMAGE:.spec.template.spec.containers[0].image"
```

Expect three pods showing `1/1 Running`, services named `db`, `api` and `web`, and a `Bound` claim named `postgres-data`. The image column ties these workloads to the Docker Hub tags.

5. In the first terminal, forward the internal web service to the laptop.

```powershell
kubectl port-forward -n rentwheels service/web 8081:80 --address 127.0.0.1
```

Keep this terminal running. Open [RentWheels on Kubernetes](http://127.0.0.1:8081) on this laptop. The link is local to the laptop and works only while forwarding is active. Press Ctrl+C to stop forwarding. This leaves the pods and data intact. Run the forwarding command again for a later demo.

6. Open a second PowerShell terminal and confirm that Nginx reaches the API and PostgreSQL.

```powershell
Invoke-RestMethod http://127.0.0.1:8081/api/health
(Invoke-RestMethod http://127.0.0.1:8081/api/cars).cars.Count
```

Expect `ok`, `connected` and eight cars on a fresh database. The health endpoint runs a query against PostgreSQL.

7. Open [Explore Cars](http://127.0.0.1:8081/cars) and select **Lahore** as the city. Leave the other filters empty. Take the running-app screenshot with the address bar and both vehicles visible. In Terminal 2, compare the website with the API and the database.

```powershell
(Invoke-RestMethod "http://127.0.0.1:8081/api/cars?city=Lahore").cars | Format-Table id,brand,model,city
kubectl exec -n rentwheels deployment/db -- psql -U rentwheels -d rentwheels -c "SELECT id, brand, model, city FROM cars WHERE city='Lahore' AND is_active ORDER BY daily_rate;"
```

The seeded Lahore results are Suzuki Alto (ID 1) and Hyundai Tucson (ID 7). The first command asks the backend through the web service. The second reads the same vehicles directly from PostgreSQL. Capture the matching results as supporting evidence.

Optional write check: book a car with fictional details through port 8081 and compare its confirmation reference with the latest row in PostgreSQL.

```powershell
kubectl exec -n rentwheels deployment/db -- psql -U rentwheels -d rentwheels -c "SELECT booking_reference, pickup_city, total_price, status FROM bookings ORDER BY id DESC LIMIT 1;"
```

## Screenshots and submission

| Evidence | Capture |
| --- | --- |
| Required · Pods | `kubectl get pods -n rentwheels` showing three running and ready pods |
| Required · Services | `kubectl get svc -n rentwheels` showing the three service names and ports |
| Required · Running application | Browser with the address bar showing port 8081 and the loaded fleet |
| Supporting · Cluster | Node status Ready and the Docker Desktop context |
| Supporting · Image source | Docker Hub tags and the deployment image column |
| Supporting · Data | Bound volume, health response and matching Lahore cars in the browser, API and database |

Include the template and preparation script with your source. The generated local YAML is ignored by Git so that the deployment does not trigger a new pipeline. You can include that rendered manifest in the report folder too. Use your actual results for all captions.

## If a pod fails

```powershell
kubectl get events -n rentwheels --sort-by=.metadata.creationTimestamp
kubectl logs -n rentwheels deployment/api --tail=30
```

For `ImagePullBackOff`, compare the Docker ID, visibility and tags. For a private pull failure, rerun the helper and answer `n` when asked whether to reuse the Docker Hub secret. Reapply the manifest and wait for the pull retry. Keep the database secret and volume together.
