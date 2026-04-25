#!/usr/bin/env bash
# Night Out Pool — AWS App Runner deployment
# Usage: ./deploy.sh [--region eu-west-1] [--skip-frontend] [--skip-backend]
#
# Pre-requisites:
#   aws-cli v2 configured with credentials that can push to ECR + manage App Runner
#   docker (for image builds)
#
# What this script does:
#   1. Creates ECR repos (idempotent)
#   2. Creates SSM parameters (idempotent)
#   3. Builds & pushes backend image → ECR
#   4. Creates/updates backend App Runner service
#   5. Builds & pushes frontend image (NEXT_PUBLIC_API_URL baked in) → ECR
#   6. Creates/updates frontend App Runner service

set -euo pipefail

# ── Config ────────────────────────────────────────────────────────────────────
AWS_REGION="${AWS_REGION:-eu-west-1}"
AWS_ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
BACKEND_SERVICE="nightout-backend"
FRONTEND_SERVICE="nightout-frontend"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

SKIP_FRONTEND=false
SKIP_BACKEND=false
for arg in "$@"; do
  case $arg in
    --region=*)    AWS_REGION="${arg#*=}" ;;
    --region)      shift; AWS_REGION="$1" ;;
    --skip-frontend) SKIP_FRONTEND=true ;;
    --skip-backend)  SKIP_BACKEND=true ;;
  esac
done

ECR_BASE="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; CYAN='\033[0;36m'; NC='\033[0m'
ok()   { echo -e "${GREEN}✅  $*${NC}"; }
info() { echo -e "${CYAN}ℹ   $*${NC}"; }
warn() { echo -e "${YELLOW}⚠   $*${NC}"; }
die()  { echo -e "${RED}❌  $*${NC}"; exit 1; }

# ── Check prerequisites ───────────────────────────────────────────────────────
command -v aws    >/dev/null 2>&1 || die "aws-cli not installed"
command -v docker >/dev/null 2>&1 || die "docker not installed"
ok "Prerequisites OK  (account=${AWS_ACCOUNT_ID}  region=${AWS_REGION})"

# ── Load .env if present ──────────────────────────────────────────────────────
ENV_FILE="$ROOT_DIR/.env.production"
if [[ -f "$ENV_FILE" ]]; then
  info "Loading $ENV_FILE"
  set -o allexport
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +o allexport
else
  warn "No $ENV_FILE found — expecting env vars already exported"
fi

# Required vars (abort early if missing)
: "${ANTHROPIC_API_KEY:?Set ANTHROPIC_API_KEY}"
: "${DATABASE_URL:?Set DATABASE_URL (e.g. postgresql+pg8000://user:pass@host:5432/db)}"
: "${APP_SECRET_KEY:?Set APP_SECRET_KEY}"
: "${BUNQ_CLIENT_ID:?Set BUNQ_CLIENT_ID}"
: "${BUNQ_CLIENT_SECRET:?Set BUNQ_CLIENT_SECRET}"

# ── Create ECR repos (idempotent) ────────────────────────────────────────────
for repo in nightout-backend nightout-frontend; do
  aws ecr describe-repositories --repository-names "$repo" --region "$AWS_REGION" \
    --query 'repositories[0].repositoryUri' --output text >/dev/null 2>&1 \
    || aws ecr create-repository --repository-name "$repo" --region "$AWS_REGION" \
         --image-scanning-configuration scanOnPush=true >/dev/null
done
ok "ECR repos ready"

# ── Store secrets in SSM Parameter Store ────────────────────────────────────
# These can be referenced by App Runner as {{resolve:ssm:/nightout/<name>}}
info "Upserting SSM parameters…"
ssm_put() {
  aws ssm put-parameter \
    --region "$AWS_REGION" \
    --name "/nightout/$1" \
    --value "$2" \
    --type "SecureString" \
    --overwrite >/dev/null 2>&1
}
ssm_put "anthropic_api_key"  "$ANTHROPIC_API_KEY"
ssm_put "database_url"       "$DATABASE_URL"
ssm_put "app_secret_key"     "$APP_SECRET_KEY"
ssm_put "bunq_client_id"     "$BUNQ_CLIENT_ID"
ssm_put "bunq_client_secret" "$BUNQ_CLIENT_SECRET"
ok "SSM parameters stored"

# ── ECR login ────────────────────────────────────────────────────────────────
aws ecr get-login-password --region "$AWS_REGION" \
  | docker login --username AWS --password-stdin "$ECR_BASE"
ok "Logged in to ECR"

# ── BACKEND ──────────────────────────────────────────────────────────────────
if [[ "$SKIP_BACKEND" == "false" ]]; then
  echo ""
  info "Building backend image…"
  docker build -f "$ROOT_DIR/backend/Dockerfile.prod" \
    -t "$ECR_BASE/nightout-backend:latest" \
    "$ROOT_DIR/backend"
  docker push "$ECR_BASE/nightout-backend:latest"
  ok "Backend image pushed"

  # Resolve current/expected App Runner backend URL
  BACKEND_URL="$(aws apprunner list-services \
    --region "$AWS_REGION" \
    --query "ServiceSummaryList[?ServiceName=='$BACKEND_SERVICE'].ServiceUrl | [0]" \
    --output text 2>/dev/null || echo "")"

  if [[ -z "$BACKEND_URL" || "$BACKEND_URL" == "None" ]]; then
    # First deploy — URL not known yet; set placeholder and update after creation
    BACKEND_URL="placeholder.awsapprunner.com"
  else
    BACKEND_URL="https://$BACKEND_URL"
  fi

  FRONTEND_URL="${FRONTEND_URL:-https://placeholder.awsapprunner.com}"

  # Build service config from template
  BACKEND_CFG="$(cat "$SCRIPT_DIR/apprunner-backend.json" \
    | sed "s|<ACCOUNT_ID>|$AWS_ACCOUNT_ID|g" \
    | sed "s|<REGION>|$AWS_REGION|g" \
    | sed "s|<BACKEND_APPRUNNER_DOMAIN>|$BACKEND_URL|g" \
    | sed "s|<FRONTEND_APPRUNNER_DOMAIN>|$FRONTEND_URL|g")"

  BACKEND_SVC_ARN="$(aws apprunner list-services \
    --region "$AWS_REGION" \
    --query "ServiceSummaryList[?ServiceName=='$BACKEND_SERVICE'].ServiceArn | [0]" \
    --output text 2>/dev/null || echo "")"

  if [[ -z "$BACKEND_SVC_ARN" || "$BACKEND_SVC_ARN" == "None" ]]; then
    info "Creating App Runner backend service…"
    BACKEND_SVC_ARN="$(aws apprunner create-service \
      --region "$AWS_REGION" \
      --cli-input-json "$BACKEND_CFG" \
      --query 'Service.ServiceArn' --output text)"
    ok "Backend service created — waiting for it to start…"
    aws apprunner wait service-running --service-arn "$BACKEND_SVC_ARN" --region "$AWS_REGION" || true
  else
    info "Triggering backend re-deployment…"
    aws apprunner start-deployment --service-arn "$BACKEND_SVC_ARN" --region "$AWS_REGION" >/dev/null
    ok "Backend deployment started"
  fi

  BACKEND_URL="https://$(aws apprunner describe-service \
    --service-arn "$BACKEND_SVC_ARN" --region "$AWS_REGION" \
    --query 'Service.ServiceUrl' --output text)"
  ok "Backend URL: $BACKEND_URL"
fi

# ── FRONTEND ─────────────────────────────────────────────────────────────────
if [[ "$SKIP_FRONTEND" == "false" ]]; then
  echo ""
  # NEXT_PUBLIC_API_URL is baked in at build time — must point to the live backend
  BACKEND_API_URL="${BACKEND_URL:-${NEXT_PUBLIC_API_URL:-http://localhost:8000}}"
  info "Building frontend image (NEXT_PUBLIC_API_URL=$BACKEND_API_URL)…"

  docker build -f "$ROOT_DIR/frontend/Dockerfile.prod" \
    --build-arg NEXT_PUBLIC_API_URL="$BACKEND_API_URL" \
    -t "$ECR_BASE/nightout-frontend:latest" \
    "$ROOT_DIR/frontend"
  docker push "$ECR_BASE/nightout-frontend:latest"
  ok "Frontend image pushed"

  FRONTEND_CFG="$(cat "$SCRIPT_DIR/apprunner-frontend.json" \
    | sed "s|<ACCOUNT_ID>|$AWS_ACCOUNT_ID|g" \
    | sed "s|<REGION>|$AWS_REGION|g")"

  FRONTEND_SVC_ARN="$(aws apprunner list-services \
    --region "$AWS_REGION" \
    --query "ServiceSummaryList[?ServiceName=='$FRONTEND_SERVICE'].ServiceArn | [0]" \
    --output text 2>/dev/null || echo "")"

  if [[ -z "$FRONTEND_SVC_ARN" || "$FRONTEND_SVC_ARN" == "None" ]]; then
    info "Creating App Runner frontend service…"
    FRONTEND_SVC_ARN="$(aws apprunner create-service \
      --region "$AWS_REGION" \
      --cli-input-json "$FRONTEND_CFG" \
      --query 'Service.ServiceArn' --output text)"
    ok "Frontend service created — waiting for it to start…"
    aws apprunner wait service-running --service-arn "$FRONTEND_SVC_ARN" --region "$AWS_REGION" || true
  else
    info "Triggering frontend re-deployment…"
    aws apprunner start-deployment --service-arn "$FRONTEND_SVC_ARN" --region "$AWS_REGION" >/dev/null
    ok "Frontend deployment started"
  fi

  FRONTEND_URL="https://$(aws apprunner describe-service \
    --service-arn "$FRONTEND_SVC_ARN" --region "$AWS_REGION" \
    --query 'Service.ServiceUrl' --output text)"
  ok "Frontend URL: $FRONTEND_URL"

  # Back-fill APP_BASE_URL + FRONTEND_URL on backend service now that both URLs are known
  if [[ -n "$BACKEND_SVC_ARN" ]] && [[ "$SKIP_BACKEND" == "false" ]]; then
    info "Updating backend env vars with final URLs…"
    aws apprunner update-service \
      --region "$AWS_REGION" \
      --service-arn "$BACKEND_SVC_ARN" \
      --source-configuration "{
        \"ImageRepository\": {
          \"ImageIdentifier\": \"$ECR_BASE/nightout-backend:latest\",
          \"ImageConfiguration\": {
            \"RuntimeEnvironmentVariables\": {
              \"APP_BASE_URL\": \"$BACKEND_URL\",
              \"FRONTEND_URL\": \"$FRONTEND_URL\"
            }
          },
          \"ImageRepositoryType\": \"ECR\"
        }
      }" >/dev/null
    ok "Backend env updated with live URLs"
  fi
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}🎉  Deployment complete!${NC}"
echo ""
[[ -n "${BACKEND_URL:-}" ]]  && echo "  Backend  → $BACKEND_URL"
[[ -n "${FRONTEND_URL:-}" ]] && echo "  Frontend → $FRONTEND_URL"
echo ""
echo "  Next steps:"
echo "  1. Open $FRONTEND_URL in a browser"
echo "  2. Navigate to /bunq to verify the Bunq + Anthropic config"
echo "  3. Set Bunq OAuth redirect URI to $BACKEND_URL/api/bunq/callback in the Bunq developer portal"
echo "  4. Run ngrok (or use the App Runner URL directly) for Bunq webhooks:"
echo "     Webhook URL: $BACKEND_URL/api/webhooks/bunq"
