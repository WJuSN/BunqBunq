from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+pg8000://nightout:nightout@localhost:5432/nightout"
    app_secret_key: str = "change-me-in-production"
    app_base_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:3000"

    anthropic_api_key: str = ""

    # Bunq OAuth2 credentials
    bunq_client_id: str = ""
    bunq_client_secret: str = ""
    bunq_environment: str = "SANDBOX"
    bunq_access_token: str = ""
    # Bunq installation context (written by setup_bunq_sandbox.py)
    bunq_api_key: str = ""
    bunq_installation_token: str = ""
    bunq_private_key: str = ""  # base64-encoded PKCS8 PEM

    # AWS — used for S3 receipt storage AND AWS Location Service geo-places
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_session_token: str = ""  # Required for temporary/STS credentials
    aws_default_region: str = "us-east-1"
    aws_s3_bucket: str = "nightout-receipts"
    # Optional dedicated API key for Amazon Location Service (Key param auth)
    aws_location_api_key: str = ""

    # AWS Polly TTS configuration
    # Good neural voices — en-US: Matthew, Joanna, Kendra, Salli, Joey
    #                      en-GB: Amy, Emma, Brian
    #                      nl-NL: Laura
    # Note: "Danielle" requires Engine="long-form", not "neural"
    aws_polly_voice_id: str = "Matthew"
    aws_polly_engine: str = "neural"

    # SES email notifications (leave blank to disable)
    ses_from_email: str = ""

    # SQS webhook queue URL (leave blank to process synchronously)
    aws_sqs_webhook_url: str = ""

    # GIPHY — meme agent
    giphy_api_key: str = "uRtmwBweI5jgME9fzmOXbScaWawu6Gsw"

    default_contribution_cents: int = 2000
    default_low_balance_threshold_cents: int = 500

    @property
    def aws_location_enabled(self) -> bool:
        return bool(self.aws_access_key_id and self.aws_secret_access_key)

    @property
    def aws_s3_enabled(self) -> bool:
        return bool(self.aws_access_key_id and self.aws_secret_access_key and self.aws_s3_bucket)


settings = Settings()
