# AWS Deployment Guide - Night Out Pool App

## Overview

This guide covers deploying your Next.js + FastAPI app to AWS using a production-ready architecture.

## Architecture Options

### Option 1: Simple & Fast (Recommended for Hackathon)
- **Frontend:** AWS Amplify (Next.js)
- **Backend:** AWS App Runner (FastAPI container)
- **Database:** AWS RDS Postgres
- **Storage:** S3 (already configured)
- **Cost:** ~$50-100/month
- **Deploy time:** 30-60 minutes

### Option 2: Scalable (Production)
- **Frontend:** Vercel or AWS Amplify
- **Backend:** ECS Fargate + ALB
- **Database:** RDS Postgres (Multi-AZ)
- **Queue:** SQS for webhooks
- **Workers:** Lambda or ECS tasks
- **Cost:** ~$200-500/month
- **Deploy time:** 2-4 hours

### Option 3: Serverless (Most Cost-Effective)
- **Frontend:** Vercel
- **Backend:** Lambda + API Gateway
- **Database:** RDS Serverless v2
- **Storage:** S3
- **Cost:** ~$20-50/month (pay per use)
- **Deploy time:** 1-2 hours

---

## 🚀 OPTION 1: Quick Deploy (Recommended)

### Prerequisites
1. AWS Account with billing enabled
2. AWS CLI installed and configured
3. Docker installed locally
4. Domain name (optional but recommended)

### Step 1: Set Up RDS Database

```bash
# Create RDS Postgres instance
aws rds create-db-instance \
  --db-instance-identifier nightout-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 16.1 \
  --master-username nightout \
  --master-user-password "CHANGE_ME_STRONG_PASSWORD" \
  --allocated-storage 20 \
  --vpc-security-group-ids sg-XXXXXXXX \
  --db-subnet-group-name default \
  --backup-retention-period 7 \
  --publicly-accessible \
  --tags Key=Project,Value=NightOutPool
```

**Or use AWS Console:**
1. Go to RDS → Create database
2. Choose PostgreSQL 16
3. Template: Free tier (or Dev/Test)
4. DB instance identifier: `nightout-db`
5. Master username: `nightout`
6. Master password: (strong password)
7. Instance type: `db.t3.micro`
8. Storage: 20 GB
9. Enable public access (for now)
10. Create database

**Get connection string:**
```bash
aws rds describe-db-instances \
  --db-instance-identifier nightout-db \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text
```

### Step 2: Deploy Backend to AWS App Runner

**Create Dockerfile for production:**

```dockerfile
# backend/Dockerfile.prod
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY . .

# Run migrations on startup
CMD alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port 8000
```

**Build and push to ECR:**

```bash
# Create ECR repository
aws ecr create-repository --repository-name nightout-backend

# Get login token
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

# Build and tag
cd backend
docker build -f Dockerfile.prod -t nightout-backend .
docker tag nightout-backend:latest YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/nightout-backend:latest

# Push
docker push YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/nightout-backend:latest
```

**Create App Runner service:**

```bash
# Create apprunner.yaml
cat > apprunner.yaml << 'EOF'
version: 1.0
runtime: python3
build:
  commands:
    build:
      - pip install -r requirements.txt
run:
  command: uvicorn main:app --host 0.0.0.0 --port 8000
  network:
    port: 8000
  env:
    - name: DATABASE_URL
      value: "postgresql+pg8000://nightout:PASSWORD@nightout-db.XXXXX.us-east-1.rds.amazonaws.com:5432/nightout"
    - name: ANTHROPIC_API_KEY
      value: "sk-ant-..."
    - name: AWS_ACCESS_KEY_ID
      value: "AKIA..."
    - name: AWS_SECRET_ACCESS_KEY
      value: "..."
    - name: AWS_DEFAULT_REGION
      value: "us-east-1"
    - name: AWS_S3_BUCKET
      value: "nightout-receipts"
    - name: BUNQ_CLIENT_ID
      value: "..."
    - name: BUNQ_CLIENT_SECRET
      value: "..."
EOF
```

**Or use AWS Console:**
1. Go to App Runner → Create service
2. Source: Container registry → Amazon ECR
3. Select your ECR image
4. Service name: `nightout-backend`
5. Port: 8000
6. Add environment variables (from .env)
7. Create service

**Get backend URL:**
```bash
aws apprunner list-services --query 'ServiceSummaryList[0].ServiceUrl' --output text
```

### Step 3: Deploy Frontend to AWS Amplify

**Option A: Via GitHub (Recommended)**

1. Push your code to GitHub
2. Go to AWS Amplify → New app → Host web app
3. Connect GitHub repository
4. Framework: Next.js
5. Build settings (auto-detected):
```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: .next
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
```
6. Add environment variable:
   - `NEXT_PUBLIC_API_URL` = `https://YOUR_APPRUNNER_URL`
7. Deploy

**Option B: Manual Deploy**

```bash
# Install Amplify CLI
npm install -g @aws-amplify/cli

# Initialize
cd frontend
amplify init

# Add hosting
amplify add hosting

# Configure
# Choose: Hosting with Amplify Console
# Choose: Manual deployment

# Deploy
amplify publish
```

### Step 4: Configure Custom Domain (Optional)

**For Backend (App Runner):**
1. Go to App Runner service → Custom domains
2. Add domain: `api.yourdomain.com`
3. Add DNS records as shown

**For Frontend (Amplify):**
1. Go to Amplify app → Domain management
2. Add domain: `yourdomain.com`
3. Add DNS records as shown

### Step 5: Set Up Environment Variables

**Backend (App Runner):**
```bash
DATABASE_URL=postgresql+pg8000://nightout:PASSWORD@nightout-db.XXXXX.rds.amazonaws.com:5432/nightout
ANTHROPIC_API_KEY=sk-ant-...
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_SESSION_TOKEN=  # Leave empty for permanent creds
AWS_DEFAULT_REGION=us-east-1
AWS_S3_BUCKET=nightout-receipts
BUNQ_CLIENT_ID=...
BUNQ_CLIENT_SECRET=...
BUNQ_ENVIRONMENT=SANDBOX
APP_SECRET_KEY=GENERATE_RANDOM_STRING
APP_BASE_URL=https://YOUR_APPRUNNER_URL
FRONTEND_URL=https://YOUR_AMPLIFY_URL
```

**Frontend (Amplify):**
```bash
NEXT_PUBLIC_API_URL=https://YOUR_APPRUNNER_URL
```

### Step 6: Run Database Migrations

```bash
# SSH into App Runner (or run locally pointing to RDS)
# Install psql client
sudo apt-get install postgresql-client

# Connect to RDS
psql "postgresql://nightout:PASSWORD@nightout-db.XXXXX.rds.amazonaws.com:5432/nightout"

# Or run migrations via Python
cd backend
python init_db.py
```

### Step 7: Test Deployment

```bash
# Test backend health
curl https://YOUR_APPRUNNER_URL/health

# Test frontend
curl https://YOUR_AMPLIFY_URL

# Test API
curl https://YOUR_APPRUNNER_URL/api/night-outs
```

---

## 🔒 Security Hardening

### 1. Use AWS Secrets Manager

```bash
# Store secrets
aws secretsmanager create-secret \
  --name nightout/prod/database \
  --secret-string '{"username":"nightout","password":"STRONG_PASSWORD"}'

aws secretsmanager create-secret \
  --name nightout/prod/anthropic \
  --secret-string '{"api_key":"sk-ant-..."}'

aws secretsmanager create-secret \
  --name nightout/prod/bunq \
  --secret-string '{"client_id":"...","client_secret":"..."}'
```

**Update backend to read from Secrets Manager:**

```python
# backend/config.py
import boto3
import json

def get_secret(secret_name):
    client = boto3.client('secretsmanager', region_name='us-east-1')
    response = client.get_secret_value(SecretId=secret_name)
    return json.loads(response['SecretString'])

# In Settings class
@property
def database_url(self):
    if os.getenv('USE_SECRETS_MANAGER') == 'true':
        secret = get_secret('nightout/prod/database')
        return f"postgresql+pg8000://{secret['username']}:{secret['password']}@..."
    return os.getenv('DATABASE_URL')
```

### 2. Restrict RDS Access

```bash
# Update security group to only allow App Runner
aws ec2 authorize-security-group-ingress \
  --group-id sg-XXXXXXXX \
  --protocol tcp \
  --port 5432 \
  --source-group sg-APPRUNNER_SG
```

### 3. Enable HTTPS Only

- App Runner: Automatic HTTPS
- Amplify: Automatic HTTPS
- Add CORS headers in FastAPI

### 4. Set Up WAF (Optional)

```bash
# Create WAF web ACL
aws wafv2 create-web-acl \
  --name nightout-waf \
  --scope REGIONAL \
  --default-action Allow={} \
  --rules file://waf-rules.json
```

---

## 📊 Monitoring & Logging

### CloudWatch Logs

**Backend logs:**
```bash
# View App Runner logs
aws logs tail /aws/apprunner/nightout-backend/application --follow
```

**Frontend logs:**
```bash
# View Amplify logs in console
# Go to Amplify → App → Monitoring
```

### Set Up Alarms

```bash
# Create alarm for backend errors
aws cloudwatch put-metric-alarm \
  --alarm-name nightout-backend-errors \
  --alarm-description "Alert on backend errors" \
  --metric-name 5XXError \
  --namespace AWS/AppRunner \
  --statistic Sum \
  --period 300 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1
```

---

## 💰 Cost Optimization

### Estimated Monthly Costs (Option 1)

| Service | Configuration | Cost |
|---------|--------------|------|
| RDS Postgres | db.t3.micro | $15 |
| App Runner | 1 vCPU, 2GB RAM | $25 |
| Amplify | Hosting + builds | $15 |
| S3 | 10GB storage | $0.23 |
| Data Transfer | 100GB | $9 |
| **Total** | | **~$65/month** |

### Free Tier Eligible (First 12 months)
- RDS: 750 hours/month of db.t3.micro
- S3: 5GB storage
- Data Transfer: 100GB out

### Cost Saving Tips
1. Use RDS Serverless v2 for variable load
2. Enable App Runner auto-scaling (scale to 0)
3. Use CloudFront CDN for static assets
4. Enable S3 lifecycle policies for old receipts

---

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow

```yaml
# .github/workflows/deploy.yml
name: Deploy to AWS

on:
  push:
    branches: [main]

jobs:
  deploy-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1
      
      - name: Login to ECR
        run: |
          aws ecr get-login-password --region us-east-1 | \
          docker login --username AWS --password-stdin ${{ secrets.ECR_REGISTRY }}
      
      - name: Build and push
        run: |
          cd backend
          docker build -f Dockerfile.prod -t nightout-backend .
          docker tag nightout-backend:latest ${{ secrets.ECR_REGISTRY }}/nightout-backend:latest
          docker push ${{ secrets.ECR_REGISTRY }}/nightout-backend:latest
      
      - name: Deploy to App Runner
        run: |
          aws apprunner start-deployment --service-arn ${{ secrets.APPRUNNER_SERVICE_ARN }}

  deploy-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Deploy to Amplify
        run: |
          # Amplify auto-deploys on git push
          echo "Amplify will auto-deploy"
```

---

## 🚨 Troubleshooting

### Backend won't start
```bash
# Check App Runner logs
aws logs tail /aws/apprunner/nightout-backend/application --follow

# Common issues:
# 1. Database connection - check DATABASE_URL
# 2. Missing env vars - check App Runner configuration
# 3. Port mismatch - ensure port 8000
```

### Frontend can't reach backend
```bash
# Check CORS settings in backend/main.py
# Ensure NEXT_PUBLIC_API_URL is correct
# Check App Runner security group allows inbound traffic
```

### Database connection fails
```bash
# Test connection
psql "postgresql://nightout:PASSWORD@nightout-db.XXXXX.rds.amazonaws.com:5432/nightout"

# Check security group allows your IP
# Check RDS is publicly accessible (for now)
```

---

## 📝 Post-Deployment Checklist

- [ ] Backend health check passes
- [ ] Frontend loads correctly
- [ ] Database migrations ran successfully
- [ ] S3 bucket accessible
- [ ] Bunq OAuth flow works
- [ ] AI agents can generate plans
- [ ] Receipts upload to S3
- [ ] Settlement calculations work
- [ ] CloudWatch alarms configured
- [ ] Secrets stored in Secrets Manager
- [ ] Custom domain configured (optional)
- [ ] SSL certificates active
- [ ] Backup strategy in place

---

## 🔄 Rollback Plan

```bash
# Rollback backend
aws apprunner update-service \
  --service-arn YOUR_SERVICE_ARN \
  --source-configuration ImageRepository={ImageIdentifier=PREVIOUS_IMAGE_TAG}

# Rollback frontend
# Go to Amplify console → Deployments → Redeploy previous version
```

---

## 📚 Additional Resources

- [AWS App Runner Docs](https://docs.aws.amazon.com/apprunner/)
- [AWS Amplify Docs](https://docs.amplify.aws/)
- [RDS Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html)
- [FastAPI Deployment](https://fastapi.tiangolo.com/deployment/)
- [Next.js Deployment](https://nextjs.org/docs/deployment)

---

## 🆘 Need Help?

Common issues and solutions documented in `TROUBLESHOOTING.md`

For AWS-specific issues, check CloudWatch Logs first.
