#!/bin/bash

# Night Out Pool - AWS Deployment Script
# Usage: ./deploy.sh [environment]
# Example: ./deploy.sh production

set -e

ENVIRONMENT=${1:-production}
AWS_REGION=${AWS_REGION:-us-east-1}
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

echo "🚀 Deploying Night Out Pool to AWS"
echo "Environment: $ENVIRONMENT"
echo "Region: $AWS_REGION"
echo "Account: $AWS_ACCOUNT_ID"
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check prerequisites
echo "📋 Checking prerequisites..."
command -v aws >/dev/null 2>&1 || { echo -e "${RED}❌ AWS CLI not installed${NC}"; exit 1; }
command -v docker >/dev/null 2>&1 || { echo -e "${RED}❌ Docker not installed${NC}"; exit 1; }
echo -e "${GREEN}✅ Prerequisites OK${NC}"
echo ""

# Load environment variables
if [ -f "../.env.$ENVIRONMENT" ]; then
    echo "📝 Loading environment variables from .env.$ENVIRONMENT"
    export $(cat "../.env.$ENVIRONMENT" | grep -v '^#' | xargs)
else
    echo -e "${YELLOW}⚠️  No .env.$ENVIRONMENT file found, using current environment${NC}"
fi
echo ""

# Create ECR repository if it doesn't exist
echo "🐳 Setting up ECR repository..."
aws ecr describe-repositories --repository-names nightout-backend --region $AWS_REGION >/dev/null 2>&1 || \
    aws ecr create-repository --repository-name nightout-backend --region $AWS_REGION
echo -e "${GREEN}✅ ECR repository ready${NC}"
echo ""

# Login to ECR
echo "🔐 Logging in to ECR..."
aws ecr get-login-password --region $AWS_REGION | \
    docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com
echo -e "${GREEN}✅ Logged in to ECR${NC}"
echo ""

# Build and push backend
echo "🏗️  Building backend Docker image..."
cd ../backend
docker build -f Dockerfile.prod -t nightout-backend:latest .
docker tag nightout-backend:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/nightout-backend:latest
docker tag nightout-backend:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/nightout-backend:$ENVIRONMENT
echo -e "${GREEN}✅ Backend image built${NC}"
echo ""

echo "📤 Pushing backend image to ECR..."
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/nightout-backend:latest
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/nightout-backend:$ENVIRONMENT
echo -e "${GREEN}✅ Backend image pushed${NC}"
echo ""

# Deploy to App Runner (if service exists, update it)
echo "🚀 Deploying to App Runner..."
SERVICE_ARN=$(aws apprunner list-services --region $AWS_REGION --query "ServiceSummaryList[?ServiceName=='nightout-backend'].ServiceArn" --output text)

if [ -z "$SERVICE_ARN" ]; then
    echo "Creating new App Runner service..."
    # Create service (you'll need to do this manually first time or use CloudFormation)
    echo -e "${YELLOW}⚠️  No App Runner service found. Please create it manually first.${NC}"
    echo "Service name: nightout-backend"
    echo "Image: $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/nightout-backend:latest"
else
    echo "Updating existing App Runner service..."
    aws apprunner start-deployment --service-arn $SERVICE_ARN --region $AWS_REGION
    echo -e "${GREEN}✅ Deployment started${NC}"
fi
echo ""

# Build frontend
echo "🏗️  Building frontend..."
cd ../frontend
npm run build
echo -e "${GREEN}✅ Frontend built${NC}"
echo ""

# Deploy frontend to Amplify (if connected to git, it auto-deploys)
echo "📤 Frontend deployment..."
echo -e "${YELLOW}ℹ️  If using Amplify with Git, it will auto-deploy on push${NC}"
echo -e "${YELLOW}ℹ️  If using manual deploy, run: amplify publish${NC}"
echo ""

echo -e "${GREEN}🎉 Deployment complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Check App Runner deployment status in AWS Console"
echo "2. Update DNS records if using custom domain"
echo "3. Test the deployment"
echo ""
echo "Backend URL: Check App Runner console"
echo "Frontend URL: Check Amplify console"
