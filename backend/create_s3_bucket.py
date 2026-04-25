#!/usr/bin/env python3
"""Create the S3 bucket for receipt storage."""
import os
import sys

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import boto3
    from botocore.exceptions import ClientError
except ImportError:
    print("❌ boto3 not installed")
    sys.exit(1)

bucket_name = os.getenv("AWS_S3_BUCKET", "nightout-receipts")
region = os.getenv("AWS_DEFAULT_REGION", "us-east-1")

kwargs = {
    "aws_access_key_id": os.getenv("AWS_ACCESS_KEY_ID"),
    "aws_secret_access_key": os.getenv("AWS_SECRET_ACCESS_KEY"),
    "region_name": region,
}
session_token = os.getenv("AWS_SESSION_TOKEN")
if session_token:
    kwargs["aws_session_token"] = session_token

s3 = boto3.client("s3", **kwargs)

try:
    print(f"Creating S3 bucket: {bucket_name} in {region}...")
    
    if region == "us-east-1":
        # us-east-1 doesn't need LocationConstraint
        s3.create_bucket(Bucket=bucket_name)
    else:
        s3.create_bucket(
            Bucket=bucket_name,
            CreateBucketConfiguration={"LocationConstraint": region}
        )
    
    print(f"✅ Bucket '{bucket_name}' created successfully!")
    
    # Block public access
    print("Setting bucket to private (blocking public access)...")
    s3.put_public_access_block(
        Bucket=bucket_name,
        PublicAccessBlockConfiguration={
            "BlockPublicAcls": True,
            "IgnorePublicAcls": True,
            "BlockPublicPolicy": True,
            "RestrictPublicBuckets": True,
        }
    )
    print("✅ Bucket is now private")
    
except ClientError as e:
    error_code = e.response["Error"]["Code"]
    if error_code == "BucketAlreadyOwnedByYou":
        print(f"✅ Bucket '{bucket_name}' already exists and is owned by you")
    elif error_code == "BucketAlreadyExists":
        print(f"❌ Bucket name '{bucket_name}' is already taken by another AWS account")
        print("   Try a different name in AWS_S3_BUCKET")
    else:
        print(f"❌ Error: {error_code} - {e.response['Error']['Message']}")
        sys.exit(1)
