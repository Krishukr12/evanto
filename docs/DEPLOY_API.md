# Manual Deployment — Evanto API

| Item | Value |
|------|--------|
| AWS profile (local) | **`evanto`** |
| AWS account | `439869877411` |
| Region | **`ap-south-2`** |
| ECR repo | **`evanto-docker`** |
| ECR image | `439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest` |
| Local image tag | `evanto-api:latest` |
| Container name on EC2 | `evanto-api` |
| Port | **4000** |
| Health | `GET /api/v1/health` |
| Env on server | `/opt/evanto/backend/.env` |
| WhatsApp volume | `/opt/evanto/whatsapp` → `/app/storage/whatsapp` |


ssh -i ~/.ssh/evanto-aws-ec2-key.pem ubuntu@40.192.36.113

---

## 0. One-time AWS / EC2 prep (do before first deploy)

### 0.1 ECR repository

Already created:

```text
439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker
```

### 0.2 EC2 (same VPC as RDS + Redis)

- Ubuntu 22.04+, Docker installed
- IAM role or `aws configure --profile evanto` so the instance can pull from ECR
- Security group inbound: `22`, `80`, `443` (and `4000` only if you hit API without Nginx)
- **RDS SG**: allow `5432` from **this EC2 security group**
- **Redis SG**: allow `6379` from **this EC2 security group**
- Close laptop/`My IP` RDS access later when you no longer need it

### 0.3 Files on EC2

```bash
sudo mkdir -p /opt/evanto/backend /opt/evanto/whatsapp
sudo nano /opt/evanto/backend/.env
# paste from docs/env.production.api.example — fill RDS + Redis + strong JWTs
```

---

## 1. Build Docker Image (Linux AMD64)

From **monorepo root** (`evanto/`):

```bash
docker buildx build \
  --platform linux/amd64 \
  --load \
  -t evanto-api:latest .
```

---

## 2. Tag Docker Image

```bash
docker tag evanto-api:latest \
439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
```

---

## 3. Login to Amazon ECR (local — only if login expired)

Use the **`evanto`** profile (account `439869877411`), not the default Meeting Desk account.

```bash
aws ecr get-login-password \
  --region ap-south-2 \
  --profile evanto | \
docker login \
  --username AWS \
  --password-stdin \
  439869877411.dkr.ecr.ap-south-2.amazonaws.com
```

---

## 4. Push Image to ECR

```bash
docker push \
439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
```

---

## 5. SSH into Production Server

```bash
ssh -i /path/to/your-key.pem ubuntu@EC2_PUBLIC_IP
```

---

## 6. Login to Amazon ECR (on EC2)

Use `sudo docker login` so credentials are stored for root (`sudo docker pull` / `run` ignore the ubuntu user’s `~/.docker/config.json`).

On EC2, use instance credentials / IAM role, or configure the same Evanto account keys:

```bash
aws ecr get-login-password --region ap-south-2 | \
sudo docker login \
  --username AWS \
  --password-stdin \
  439869877411.dkr.ecr.ap-south-2.amazonaws.com
```

---

## 7. Pull Latest Docker Image

```bash
docker pull 439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
```

---

## 8. Stop Existing Container

```bash
sudo docker stop evanto-api
```

(First deploy: ignore error if container does not exist.)

---

## 9. Remove Existing Container

```bash
sudo docker rm evanto-api
```

---

## 10. Start New Container

```bash
sudo docker run -d \
  --name evanto-api \
  --restart unless-stopped \
  --env-file /opt/evanto/backend/.env \
  -v /opt/evanto/whatsapp:/app/storage/whatsapp \
  -p 4000:4000 \
  439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
```

---

## 11. Verify Running Containers

```bash
sudo docker ps
```

Expect `evanto-api` with `0.0.0.0:4000->4000/tcp`.

---

## 12. Check Application Logs

```bash
sudo docker logs --tail 100 evanto-api
```

Look for: API on port 4000, Redis connected, no JWT fatal error.

---

## 13. Verify Local Health (on EC2)

```bash
curl http://localhost:4000/api/v1/health
```

Expect roughly:

```json
{"success":true,"data":{"database":true,"redis":true,...}}
```

If `database`/`redis` is false: check SG rules to RDS/Redis and `.env` URLs.

---

## 13b. Update CORS for Vercel frontends

On EC2, edit `/opt/evanto/backend/.env` (no quotes around values):

```env
CORS_ORIGINS=https://evanto-super-admin-clu6.vercel.app,https://evanto-venue-people.vercel.app,https://evanto-customer-app.vercel.app,http://localhost:3000,http://localhost:3001,http://localhost:3002
CUSTOMER_APP_URL=https://evanto-customer-app.vercel.app
VENUE_MANAGER_URL=https://evanto-venue-people.vercel.app
SUPER_ADMIN_URL=https://evanto-super-admin-clu6.vercel.app
```

Restart the API container so it reloads env:

```bash
sudo docker stop evanto-api
sudo docker rm evanto-api
sudo docker run -d \
  --name evanto-api \
  --restart unless-stopped \
  --env-file /opt/evanto/backend/.env \
  -p 4000:4000 \
  -v /opt/evanto/whatsapp:/app/storage/whatsapp \
  439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
sudo docker logs --tail 50 evanto-api
```

---

## 14. Verify via Nginx / public URL (after reverse proxy)

```bash
curl https://api.YOUR_DOMAIN/api/v1/health
```

---

## 15. Verify Nginx Configuration (if modified)

```bash
sudo nginx -t
```

Example upstream (API on host port 4000):

```nginx
# Default is 1m — too small for POST /api/v1/uploads (app limit 50MB).
# Set in the server { } block (or http { }) so it applies to all locations.
# Keep this slightly above 50m so a 50 MB file + multipart headers still reach the API.
client_max_body_size 55m;

location / {
  proxy_pass http://127.0.0.1:4000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_read_timeout 86400;
  proxy_request_buffering off;
}
```

(`Upgrade` / long timeout help Socket.io.)

If image uploads return **413 Request Entity Too Large**, Nginx is rejecting the body
before Express/multer sees it. On EC2:

```bash
# find the site config
sudo grep -n client_max_body_size /etc/nginx/nginx.conf /etc/nginx/sites-enabled/*

# add client_max_body_size 55m; inside the server { } for api.evanto.co.in
sudo nano /etc/nginx/sites-enabled/api.evanto.co.in   # or whatever the file is named
sudo nginx -t && sudo systemctl reload nginx
```

Do **not** restart the Docker API container for this — it never received the request.

---

## 16. Reload Nginx (if config changed)

```bash
sudo systemctl reload nginx
```

---

## 17. Check Nginx Logs (optional)

```bash
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

---

## 18. Docker Cleanup (optional)

```bash
sudo docker image prune -a -f
sudo docker system df
```

---

# Deployment Flow

```
Local Development
        │
        ▼
Build Docker Image (linux/amd64)
        │
        ▼
Push Image to Amazon ECR (ap-south-2 / profile evanto)
        │
        ▼
SSH into EC2 (same VPC as RDS + Redis)
        │
        ▼
Pull Latest Image
        │
        ▼
Stop / Remove Existing Container
        │
        ▼
Start New Container (--env-file + whatsapp volume)
        │
        ▼
Verify Logs + /api/v1/health
        │
        ▼
API Live
```

---

# Quick copy-paste

```bash
# local (use profile evanto)
docker buildx build --platform linux/amd64 --load -t evanto-api:latest .
docker tag evanto-api:latest 439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
aws ecr get-login-password --region ap-south-2 --profile evanto | \
  docker login --username AWS --password-stdin 439869877411.dkr.ecr.ap-south-2.amazonaws.com
docker push 439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest

# on EC2
aws ecr get-login-password --region ap-south-2 | \
  sudo docker login --username AWS --password-stdin 439869877411.dkr.ecr.ap-south-2.amazonaws.com
sudo docker pull 439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
sudo docker stop evanto-api || true
sudo docker rm evanto-api || true
sudo docker run -d \
  --name evanto-api \
  --restart unless-stopped \
  --env-file /opt/evanto/backend/.env \
  -v /opt/evanto/whatsapp:/app/storage/whatsapp \
  -p 4000:4000 \
  439869877411.dkr.ecr.ap-south-2.amazonaws.com/evanto-docker:latest
sudo docker logs --tail 100 evanto-api
curl http://localhost:4000/api/v1/health
```
