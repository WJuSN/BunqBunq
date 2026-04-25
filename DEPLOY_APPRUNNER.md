# Deploy to AWS App Runner (Like Google Cloud Run)

## 🚀 AWS App Runner = Google Cloud Run Equivalent

**AWS App Runner** is the direct equivalent to Google Cloud Run:
- Deploy containers from source code or container images
- Automatic scaling (including scale to zero)
- Pay only for what you use
- Fully managed (no servers to manage)
- Built-in load balancing and HTTPS

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AWS App Runner                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────────┐         ┌──────────────────┐        │
│  │  Backend Service │         │ Frontend Service │        │
│  │   (FastAPI)      │◄────────┤   (Next.js)      │        │
│  │   Port 8000      │         │   Port 3000      │        │
│  └────────┬─────────┘         └──────────────────┘        │
│           │                                                 │
└───────────┼─────────────────────────────────────────────────┘
            │
            ▼
    ┌───────────────┐
    │  RDS Postgres │
    │  (Database)   │
    └───────────────┘
            │
            ▼
    ┌───────────────┐
    │  S3 Bucket    │
    │  (Receipts)   │
    └───────────────┘
```

---

## 📦 Step-by-Step Deployment

### Prerequisites

```bash
# Install AWS CLI
# Windows (PowerShell as Admin):
msiexec.exe /i https://awscli.amazonaws.com/AWSCLIV2.msi

# Verify
aws --version

# Configure AWS credentials
aws configure
# Enter your AWS Access Key ID
# Enter your AWS Secret Access Key
# Default region: us-east-1
# Default output format: json
```

---

## 1️⃣ Deploy Backend to App Runner

### Backend Dockerfile (Already Created!)

✅ **Your backend already has `backend/Dockerfile.prod`** - ready to use!

```dockerfile
# backend/Dockerfile.prod (already exists)
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create uploads directory
RUN mkdir -p uploads

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD python -c "import requests; requests.get('http://localhost:8000/health')"

# Run database migrations and start server
CMD python init_db.py && uvicorn main:app --host 0.0.0.0 --port 8000 --workers 2
```

**Note:** Your backend also includes:
- ✅ Rate limiting (slowapi)
- ✅ Health check endpoint at `/health`
- ✅ CORS configured
- ✅ Multiple workers for production

### Create App Runner Configuration

```yaml
# backend/apprunner.yaml
version: 1.0
runtime: python3
build:
  commands:
    build:
      - pip install -r requirements.txt
run:
  runtime-version: 3.11
  command: python init_db.py && uvicorn main:app --host 0.0.0.0 --port 8000
  network:
    port: 8000
    env: APP_PORT
  env:
    - name: PORT
      value: "8000"
```

### Deploy Backend via AWS Console

1. **Go to AWS App Runner Console**
   - https://console.aws.amazon.com/apprunner/

2. **Create Service**
   - Click "Create service"

3. **Source Configuration**
   - Repository type: **Source code repository**
   - Connect to GitHub (or use ECR for container image)
   - Repository: Select your repo
   - Branch: `main`
   - Source directory: `backend`

4. **Build Configuration**
   - **Use Dockerfile** (recommended):
     - Configuration source: **Use a configuration file**
     - Configuration file: `Dockerfile.prod`
   - Or manual (without Docker):
     - Runtime: Python 3.11
     - Build command: `pip install -r requirements.txt`
     - Start command: `python init_db.py && uvicorn main:app --host 0.0.0.0 --port 8000 --workers 2`

5. **Service Configuration**
   - Service name: `nightout-backend`
   - Port: `8000`
   - CPU: 1 vCPU
   - Memory: 2 GB
   - Environment variables:
     ```
     DATABASE_URL=postgresql+pg8000://nightout:PASSWORD@RDS_ENDPOINT:5432/nightout
     ANTHROPIC_API_KEY=sk-ant-...
     AWS_ACCESS_KEY_ID=AKIA...
     AWS_SECRET_ACCESS_KEY=...
     AWS_DEFAULT_REGION=us-east-1
     AWS_S3_BUCKET=nightout-receipts
     BUNQ_CLIENT_ID=...
     BUNQ_CLIENT_SECRET=...
     BUNQ_ENVIRONMENT=SANDBOX
     APP_SECRET_KEY=random-secret-key-here
     APP_BASE_URL=https://YOUR_BACKEND_URL (fill after creation)
     FRONTEND_URL=https://YOUR_FRONTEND_URL (fill after creation)
     ```

6. **Auto Scaling**
   - Min instances: 1
   - Max instances: 10
   - Max concurrency: 100

7. **Health Check**
   - Path: `/health`
   - Interval: 10 seconds
   - Timeout: 5 seconds
   - Unhealthy threshold: 3

8. **Create Service**
   - Wait 5-10 minutes for deployment
   - Copy the service URL (e.g., `https://abc123.us-east-1.awsapprunner.com`)

### Deploy Backend via CLI

```bash
# Create service from source code
aws apprunner create-service \
  --service-name nightout-backend \
  --source-configuration '{
    "CodeRepository": {
      "RepositoryUrl": "https://github.com/YOUR_USERNAME/YOUR_REPO",
      "SourceCodeVersion": {
        "Type": "BRANCH",
        "Value": "main"
      },
      "CodeConfiguration": {
        "ConfigurationSource": "API",
        "CodeConfigurationValues": {
          "Runtime": "PYTHON_3",
          "BuildCommand": "pip install -r requirements.txt",
          "StartCommand": "uvicorn main:app --host 0.0.0.0 --port 8000",
          "Port": "8000",
          "RuntimeEnvironmentVariables": {
            "DATABASE_URL": "postgresql+pg8000://...",
            "ANTHROPIC_API_KEY": "sk-ant-..."
          }
        }
      }
    },
    "AutoDeploymentsEnabled": true
  }' \
  --instance-configuration '{
    "Cpu": "1 vCPU",
    "Memory": "2 GB"
  }' \
  --health-check-configuration '{
    "Protocol": "HTTP",
    "Path": "/health",
    "Interval": 10,
    "Timeout": 5,
    "HealthyThreshold": 1,
    "UnhealthyThreshold": 3
  }'

# Get service URL
aws apprunner describe-service \
  --service-arn YOUR_SERVICE_ARN \
  --query 'Service.ServiceUrl' \
  --output text
```

---

## 2️⃣ Deploy Frontend to App Runner

### Frontend Dockerfile (Already Created!)

✅ **Your frontend already has `frontend/Dockerfile.prod`** - ready to use!

```dockerfile
# frontend/Dockerfile.prod (already exists)
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package*.json ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Set build-time environment variables
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
```

### ⚠️ Update next.config.ts for Standalone

**ACTION REQUIRED:** You need to update `frontend/next.config.ts` to enable standalone mode:

```typescript
// frontend/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone', // ← ADD THIS for Docker deployment
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },
};

export default nextConfig;
```

**Current config is missing `output: 'standalone'`** - this is required for the Docker build to work properly.

### Deploy Frontend via AWS Console

1. **Go to AWS App Runner Console**

2. **Create Service**
   - Click "Create service"

3. **Source Configuration**
   - Repository type: **Source code repository**
   - Repository: Select your repo
   - Branch: `main`
   - Source directory: `frontend`

4. **Build Configuration**
   - **Use Dockerfile** (recommended):
     - Configuration source: **Use a configuration file**
     - Configuration file: `Dockerfile.prod`
     - Build argument: `NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_URL`
   - Or manual (without Docker):
     - Runtime: Node.js 20
     - Build command: `npm ci && npm run build`
     - Start command: `npm start`

5. **Service Configuration**
   - Service name: `nightout-frontend`
   - Port: `3000`
   - CPU: 1 vCPU
   - Memory: 2 GB
   - Environment variables:
     ```
     NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_APPRUNNER_URL
     NODE_ENV=production
     ```

6. **Create Service**
   - Wait 5-10 minutes
   - Copy the service URL

---

## 3️⃣ Set Up Database (RDS)

### Quick RDS Setup

```bash
# Create RDS Postgres instance
aws rds create-db-instance \
  --db-instance-identifier nightout-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 16.1 \
  --master-username nightout \
  --master-user-password "YourStrongPassword123!" \
  --allocated-storage 20 \
  --publicly-accessible \
  --backup-retention-period 7 \
  --tags Key=Project,Value=NightOutPool

# Wait for creation (5-10 minutes)
aws rds wait db-instance-available --db-instance-identifier nightout-db

# Get endpoint
aws rds describe-db-instances \
  --db-instance-identifier nightout-db \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text
```

### Or Use AWS Console

1. Go to RDS → Create database
2. Choose PostgreSQL 16
3. Template: **Free tier** (or Dev/Test)
4. Settings:
   - DB instance identifier: `nightout-db`
   - Master username: `nightout`
   - Master password: (strong password)
5. Instance configuration: `db.t3.micro`
6. Storage: 20 GB
7. Connectivity: **Public access: Yes** (for now)
8. Create database

---

## 4️⃣ Update Environment Variables

### Update Backend App Runner Service

```bash
# Update backend with database URL
aws apprunner update-service \
  --service-arn YOUR_BACKEND_SERVICE_ARN \
  --source-configuration '{
    "CodeRepository": {
      "CodeConfiguration": {
        "CodeConfigurationValues": {
          "RuntimeEnvironmentVariables": {
            "DATABASE_URL": "postgresql+pg8000://nightout:PASSWORD@nightout-db.XXXXX.rds.amazonaws.com:5432/nightout",
            "FRONTEND_URL": "https://YOUR_FRONTEND_APPRUNNER_URL"
          }
        }
      }
    }
  }'
```

### Update Frontend App Runner Service

```bash
# Update frontend with backend URL
aws apprunner update-service \
  --service-arn YOUR_FRONTEND_SERVICE_ARN \
  --source-configuration '{
    "CodeRepository": {
      "CodeConfiguration": {
        "CodeConfigurationValues": {
          "RuntimeEnvironmentVariables": {
            "NEXT_PUBLIC_API_URL": "https://YOUR_BACKEND_APPRUNNER_URL"
          }
        }
      }
    }
  }'
```

---

## 5️⃣ Configure Networking

### Allow App Runner to Access RDS

```bash
# Get App Runner VPC connector (if using VPC)
# Or allow public access from App Runner IPs

# Update RDS security group
aws ec2 authorize-security-group-ingress \
  --group-id sg-XXXXXXXX \
  --protocol tcp \
  --port 5432 \
  --cidr 0.0.0.0/0  # For public access (not recommended for production)
```

### Better: Use VPC Connector

1. Create VPC Connector in App Runner
2. Attach to your VPC
3. Update RDS security group to allow VPC CIDR

---

## 📊 Monitoring & Logs

### View Logs

```bash
# Backend logs
aws logs tail /aws/apprunner/nightout-backend/application --follow

# Frontend logs
aws logs tail /aws/apprunner/nightout-frontend/application --follow
```

### Set Up Alarms

```bash
# Create alarm for backend errors
aws cloudwatch put-metric-alarm \
  --alarm-name nightout-backend-errors \
  --metric-name 4XXError \
  --namespace AWS/AppRunner \
  --statistic Sum \
  --period 300 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold
```

---

## 💰 Pricing Comparison

### AWS App Runner Pricing

| Resource | Price |
|----------|-------|
| Compute | $0.064/vCPU-hour + $0.007/GB-hour |
| Build | $0.005/build minute |
| Requests | Free (included) |

**Example Monthly Cost:**
- Backend: 1 vCPU, 2GB RAM, 24/7 = ~$60/month
- Frontend: 1 vCPU, 2GB RAM, 24/7 = ~$60/month
- RDS db.t3.micro = ~$15/month
- **Total: ~$135/month**

**With Auto-Scaling (scale to 0):**
- If traffic is low, can scale to 0 instances
- Pay only for active time
- Could be as low as $20-40/month

---

## 🚀 Quick Deploy Script

Create this script to deploy everything:

```bash
#!/bin/bash
# deploy.sh

set -e

echo "🚀 Deploying Night Out Pool to AWS App Runner..."

# Variables
BACKEND_SERVICE_NAME="nightout-backend"
FRONTEND_SERVICE_NAME="nightout-frontend"
DB_INSTANCE_ID="nightout-db"
REGION="us-east-1"

# 1. Create RDS if not exists
echo "📦 Setting up database..."
aws rds create-db-instance \
  --db-instance-identifier $DB_INSTANCE_ID \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --master-username nightout \
  --master-user-password "$DB_PASSWORD" \
  --allocated-storage 20 \
  --publicly-accessible \
  --region $REGION \
  || echo "Database already exists"

# Wait for DB
echo "⏳ Waiting for database..."
aws rds wait db-instance-available --db-instance-identifier $DB_INSTANCE_ID

# Get DB endpoint
DB_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier $DB_INSTANCE_ID \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text)

echo "✅ Database ready at: $DB_ENDPOINT"

# 2. Deploy Backend
echo "🔧 Deploying backend..."
# (Use AWS Console or CLI commands from above)

# 3. Deploy Frontend
echo "🎨 Deploying frontend..."
# (Use AWS Console or CLI commands from above)

echo "✅ Deployment complete!"
echo "Backend: https://YOUR_BACKEND_URL"
echo "Frontend: https://YOUR_FRONTEND_URL"
```

---

## 🔄 Auto-Deploy on Git Push

### Enable Auto-Deployment

In App Runner console:
1. Go to your service
2. Configuration → Source
3. Enable "Automatic deployment"
4. Now every git push to `main` triggers a deploy!

---

## ✅ Post-Deployment Checklist

- [ ] Backend service running and healthy
- [ ] Frontend service running and healthy
- [ ] Database accessible from backend
- [ ] S3 bucket accessible
- [ ] Environment variables set correctly
- [ ] CORS configured in backend
- [ ] Health checks passing
- [ ] Logs visible in CloudWatch
- [ ] Auto-deployment enabled
- [ ] Custom domain configured (optional)

---

## 🆘 Troubleshooting

### Backend won't start
```bash
# Check logs
aws logs tail /aws/apprunner/nightout-backend/application --follow

# Common issues:
# 1. DATABASE_URL incorrect
# 2. Missing environment variables
# 3. Port mismatch (must be 8000)
```

### Frontend can't reach backend
```bash
# Check CORS in backend/main.py
# Verify NEXT_PUBLIC_API_URL is correct
# Check backend health: curl https://BACKEND_URL/health
```

### Database connection fails
```bash
# Test connection
psql "postgresql://nightout:PASSWORD@DB_ENDPOINT:5432/nightout"

# Check security group allows port 5432
# Check RDS is publicly accessible
```

---

## 🎯 Summary

**AWS App Runner = Google Cloud Run**

✅ **Advantages:**
- Fully managed (no servers)
- Auto-scaling (including scale to zero)
- Built-in HTTPS
- Easy deployment from GitHub
- Pay only for what you use

✅ **Perfect for:**
- Hackathon demos
- MVPs
- Low-traffic apps
- Containerized apps

✅ **Your Stack:**
- Backend: App Runner (FastAPI)
- Frontend: App Runner (Next.js)
- Database: RDS Postgres
- Storage: S3

**Total setup time: 30-60 minutes** 🚀
