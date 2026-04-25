# AWS Integration Setup

## ✅ Status: Configured and Working

Your Night Out Pool app is now connected to AWS with temporary credentials.

## What's Enabled

### 1. **S3 Receipt Storage**
- Bucket: `nightout-receipts` (us-east-1)
- Receipts uploaded via `/api/night-outs/{night_id}/receipts` are stored in S3
- Falls back to local storage if S3 is unavailable
- S3 path format: `s3://nightout-receipts/receipts/{night_id}/{uuid}.{ext}`

### 2. **AWS Location Service (geo-places)**
- Venue search using `geo-places:SearchText` API
- Venue details using `geo-places:GetPlace` API
- Falls back to mock venues if AWS is unavailable
- Used by the AI agent for planning night outs

## Current Credentials

**Type:** Temporary (STS session token)  
**Account:** 038462782059  
**Role:** WSParticipantRole  
**Region:** us-east-1  
**Expiration:** These credentials will expire (typically 1-12 hours)

### Environment Variables (in `backend/.env`)
```env
AWS_ACCESS_KEY_ID=ASIAQR5EPPJVRTEVRU5C
AWS_SECRET_ACCESS_KEY=axaBoJ6nrKkO4AHXtMas0IWDAQrAoM8beTSbebKw
AWS_SESSION_TOKEN=IQoJb3JpZ2luX2VjEMD//////////wEa...
AWS_DEFAULT_REGION=us-east-1
AWS_S3_BUCKET=nightout-receipts
```

## When Credentials Expire

Your temporary credentials will eventually expire. When that happens:

### Option 1: Get New Temporary Credentials
Run the same PowerShell commands you used before to get fresh STS credentials, then update `backend/.env` with the new values.

### Option 2: Switch to Permanent Credentials
Ask your AWS account admin to:
1. Create an IAM user or attach policies to your existing user
2. Grant these permissions:
   - `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `arn:aws:s3:::nightout-receipts/*`
   - `s3:ListBucket` on `arn:aws:s3:::nightout-receipts`
   - `geo-places:SearchText`, `geo-places:GetPlace`
3. Generate permanent access keys (no session token needed)

Then update `backend/.env`:
```env
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_SESSION_TOKEN=  # Leave empty for permanent credentials
```

## Testing

Run the test script anytime to verify your AWS connection:
```bash
cd backend
python test_aws.py
```

This checks:
- ✅ Credential validity
- ✅ S3 bucket access
- ✅ S3 write permissions
- ✅ Location Service API access

## Files Modified

- `backend/config.py` - Added `aws_session_token` and `aws_s3_enabled` property
- `backend/services/maps_service.py` - Added session token support, fixed BiasPosition requirement
- `backend/api/receipts.py` - Added S3 upload with local fallback
- `backend/.env` - Added your AWS credentials
- `.env.example` - Updated template with session token field

## Files Created

- `backend/test_aws.py` - AWS credential testing script
- `backend/create_s3_bucket.py` - S3 bucket creation script (already run)
- `AWS_SETUP.md` - This file

## Next Steps

Your app is ready to use AWS! The backend will automatically:
- Upload receipts to S3 when users submit them
- Search for real venues using AWS Location Service
- Fall back gracefully to local storage/mock data if AWS is unavailable

No code changes needed — just start your backend and it will use AWS.
