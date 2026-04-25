# ✅ AWS App Runner Deployment Checklist

## Pre-Deployment Verification

### ✅ Files Ready
- [x] `backend/Dockerfile.prod` - EXISTS ✅
- [x] `frontend/Dockerfile.prod` - EXISTS ✅
- [x] `frontend/next.config.ts` - UPDATED with `output: 'standalone'` ✅
- [x] `backend/main.py` - Has `/health` endpoint ✅
- [x] `backend/requirements.txt` - Complete with all dependencies ✅

### ✅ Backend Features
- [x] Health check endpoint: `/health`
- [x] CORS configured for frontend
- [x] Rate limiting enabled (slowapi)
- [x] Database migrations on startup
- [x] Multi-worker support (2 workers)
- [x] PostgreSQL client installed in Docker

### ✅ Frontend Features
- [x] Standalone mode enabled
- [x] Multi-stage Docker build
- [x] Production optimizations
- [x] Environment variable support
- [x] Non-root user (nextjs)

---

## Deployment Steps

### 1. Prerequisites ✅
```bash
# Verify AWS CLI
aws --version

# Configure credentials
aws configure
```

### 2. Create RDS Database
```bash
# Option A: Via CLI
aws rds create-db-instance \
  --db-instance-identifier nightout-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version 16.1 \
  --master-username nightout \
  --master-user-password "YOUR_STRONG_PASSWORD" \
  --allocated-storage 20 \
  --publicly-accessible \
  --backup-retention-period 7

# Wait for creation
aws rds wait db-instance-available --db-instance-identifier nightout-db

# Get endpoint
aws rds describe-db-instances \
  --db-instance-identifier nightout-db \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text
```

**Option B: Via Console**
- Go to RDS → Create database
- PostgreSQL 16, db.t3.micro
- Public access: Yes (for now)
- Save the endpoint URL

### 3. Deploy Backend to App Runner

**Via AWS Console:**
1. Go to https://console.aws.amazon.com/apprunner/
2. Create service → Source code repository
3. Connect GitHub → Select repo → Branch: `main`
4. Source directory: `backend`
5. **Build settings:**
   - Configuration: **Use Dockerfile**
   - Dockerfile: `Dockerfile.prod`
6. **Service settings:**
   - Name: `nightout-backend`
   - Port: `8000`
   - CPU: 1 vCPU, Memory: 2 GB
7. **Environment variables:**
   ```
   DATABASE_URL=postgresql+pg8000://nightout:PASSWORD@RDS_ENDPOINT:5432/nightout
   ANTHROPIC_API_KEY=sk-ant-...
   AWS_ACCESS_KEY_ID=AKIA...
   AWS_SECRET_ACCESS_KEY=...
   AWS_SESSION_TOKEN=  (leave empty if using permanent creds)
   AWS_DEFAULT_REGION=us-east-1
   AWS_S3_BUCKET=nightout-receipts
   BUNQ_CLIENT_ID=...
   BUNQ_CLIENT_SECRET=...
   BUNQ_ENVIRONMENT=SANDBOX
   APP_SECRET_KEY=GENERATE_RANDOM_32_CHAR_STRING
   APP_BASE_URL=https://WILL_FILL_AFTER_CREATION
   FRONTEND_URL=https://WILL_FILL_AFTER_CREATION
   ```
8. **Health check:**
   - Path: `/health`
   - Interval: 10s, Timeout: 5s
9. Create service (wait 5-10 minutes)
10. **Copy the service URL** (e.g., `https://abc123.us-east-1.awsapprunner.com`)

### 4. Deploy Frontend to App Runner

**Via AWS Console:**
1. Go to https://console.aws.amazon.com/apprunner/
2. Create service → Source code repository
3. Connect GitHub → Select repo → Branch: `main`
4. Source directory: `frontend`
5. **Build settings:**
   - Configuration: **Use Dockerfile**
   - Dockerfile: `Dockerfile.prod`
   - Build argument: `NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_URL`
6. **Service settings:**
   - Name: `nightout-frontend`
   - Port: `3000`
   - CPU: 1 vCPU, Memory: 2 GB
7. **Environment variables:**
   ```
   NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_APPRUNNER_URL
   NODE_ENV=production
   ```
8. Create service (wait 5-10 minutes)
9. **Copy the service URL**

### 5. Update Cross-References

**Update Backend Environment:**
1. Go to App Runner → nightout-backend → Configuration → Edit
2. Update:
   - `APP_BASE_URL` = backend URL
   - `FRONTEND_URL` = frontend URL
3. Deploy new version

**Update Frontend Environment:**
1. Go to App Runner → nightout-frontend → Configuration → Edit
2. Verify `NEXT_PUBLIC_API_URL` = backend URL
3. Deploy new version

### 6. Configure Networking

**Allow App Runner to access RDS:**
```bash
# Get RDS security group
aws rds describe-db-instances \
  --db-instance-identifier nightout-db \
  --query 'DBInstances[0].VpcSecurityGroups[0].VpcSecurityGroupId' \
  --output text

# Allow all IPs (for testing - not recommended for production)
aws ec2 authorize-security-group-ingress \
  --group-id sg-XXXXXXXX \
  --protocol tcp \
  --port 5432 \
  --cidr 0.0.0.0/0
```

**Better: Use VPC Connector (Production)**
1. Create VPC Connector in App Runner
2. Attach to your VPC
3. Update RDS security group to allow VPC CIDR only

---

## Post-Deployment Testing

### Test Backend
```bash
# Health check
curl https://YOUR_BACKEND_URL/health
# Expected: {"status":"ok"}

# API test
curl https://YOUR_BACKEND_URL/api/night-outs
# Expected: [] or list of night outs
```

### Test Frontend
```bash
# Open in browser
https://YOUR_FRONTEND_URL

# Should load the home page
```

### Test Database Connection
```bash
# From your local machine
psql "postgresql://nightout:PASSWORD@RDS_ENDPOINT:5432/nightout"

# Run a test query
SELECT COUNT(*) FROM night_outs;
```

### Test Full Flow
1. Open frontend URL
2. Create a night out
3. Check backend logs for database writes
4. Verify data in database

---

## Monitoring

### View Logs
```bash
# Backend logs
aws logs tail /aws/apprunner/nightout-backend/application --follow

# Frontend logs
aws logs tail /aws/apprunner/nightout-frontend/application --follow
```

### CloudWatch Metrics
- Go to CloudWatch → Metrics → AppRunner
- Monitor: CPU, Memory, Requests, Errors

---

## Cost Estimate

| Service | Configuration | Monthly Cost |
|---------|--------------|--------------|
| Backend App Runner | 1 vCPU, 2GB, 24/7 | ~$60 |
| Frontend App Runner | 1 vCPU, 2GB, 24/7 | ~$60 |
| RDS db.t3.micro | 20GB storage | ~$15 |
| S3 | 10GB storage | ~$0.23 |
| Data Transfer | 100GB | ~$9 |
| **Total** | | **~$145/month** |

**With auto-scaling (low traffic):** ~$30-50/month

---

## Troubleshooting

### Backend won't start
```bash
# Check logs
aws logs tail /aws/apprunner/nightout-backend/application --follow

# Common issues:
# 1. DATABASE_URL format incorrect
# 2. Missing environment variables
# 3. Database not accessible
# 4. Port mismatch
```

### Frontend build fails
```bash
# Check logs
aws logs tail /aws/apprunner/nightout-frontend/build --follow

# Common issues:
# 1. next.config.ts missing 'standalone' output
# 2. NEXT_PUBLIC_API_URL not set during build
# 3. npm ci fails (check package-lock.json)
```

### Database connection fails
```bash
# Test from local
psql "postgresql://nightout:PASSWORD@RDS_ENDPOINT:5432/nightout"

# Check:
# 1. Security group allows port 5432
# 2. RDS is publicly accessible
# 3. Password is correct
# 4. Database name is 'nightout'
```

### CORS errors
```bash
# Check backend/main.py CORS settings
# Ensure frontend URL is in allow_origins list
# Update and redeploy backend
```

---

## Rollback Plan

### Rollback Backend
1. Go to App Runner → nightout-backend
2. Deployments tab
3. Select previous deployment
4. Click "Redeploy"

### Rollback Frontend
1. Go to App Runner → nightout-frontend
2. Deployments tab
3. Select previous deployment
4. Click "Redeploy"

---

## Security Hardening (Production)

### 1. Use AWS Secrets Manager
```bash
# Store database password
aws secretsmanager create-secret \
  --name nightout/prod/db-password \
  --secret-string "YOUR_STRONG_PASSWORD"

# Store API keys
aws secretsmanager create-secret \
  --name nightout/prod/anthropic-key \
  --secret-string "sk-ant-..."
```

### 2. Restrict RDS Access
- Remove public access
- Use VPC Connector
- Allow only App Runner security group

### 3. Enable WAF
- Protect against common attacks
- Rate limiting
- IP filtering

### 4. Enable CloudWatch Alarms
```bash
# High error rate alarm
aws cloudwatch put-metric-alarm \
  --alarm-name nightout-high-errors \
  --metric-name 5XXError \
  --namespace AWS/AppRunner \
  --statistic Sum \
  --period 300 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold
```

---

## ✅ Final Checklist

- [ ] RDS database created and accessible
- [ ] Backend deployed to App Runner
- [ ] Frontend deployed to App Runner
- [ ] Environment variables set correctly
- [ ] Cross-references updated (URLs)
- [ ] Health checks passing
- [ ] Database migrations ran successfully
- [ ] S3 bucket accessible
- [ ] Logs visible in CloudWatch
- [ ] Auto-deployment enabled
- [ ] Test create night out flow
- [ ] Test join flow
- [ ] Test AI plan generation
- [ ] Test receipt upload
- [ ] Test settlement calculation
- [ ] Custom domain configured (optional)
- [ ] Monitoring alarms set up
- [ ] Backup strategy in place

---

## 🎉 Success!

Your Night Out Pool app is now deployed on AWS App Runner!

**URLs:**
- Backend: `https://YOUR_BACKEND_URL`
- Frontend: `https://YOUR_FRONTEND_URL`
- Database: `RDS_ENDPOINT:5432`

**Next Steps:**
1. Test all features end-to-end
2. Set up custom domain (optional)
3. Enable monitoring and alerts
4. Plan for scaling
5. Implement security hardening

**Support:**
- AWS App Runner Docs: https://docs.aws.amazon.com/apprunner/
- Your deployment guide: `DEPLOY_APPRUNNER.md`
