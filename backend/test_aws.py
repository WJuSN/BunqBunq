#!/usr/bin/env python3
"""
Quick test script to verify AWS credentials and check permissions.
"""
import os
import sys

# Load from .env if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import boto3
    from botocore.exceptions import ClientError, NoCredentialsError
except ImportError:
    print("❌ boto3 not installed. Run: pip install boto3")
    sys.exit(1)


def test_credentials():
    """Test if AWS credentials are valid and check what identity they belong to."""
    print("🔍 Testing AWS credentials...\n")
    
    access_key = os.getenv("AWS_ACCESS_KEY_ID", "")
    secret_key = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    session_token = os.getenv("AWS_SESSION_TOKEN", "")
    region = os.getenv("AWS_DEFAULT_REGION", "us-east-1")
    bucket = os.getenv("AWS_S3_BUCKET", "nightout-receipts")
    
    if not access_key or not secret_key:
        print("❌ AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY not set in environment")
        return False
    
    print(f"✓ Access Key ID: {access_key[:10]}...")
    print(f"✓ Region: {region}")
    print(f"✓ Session Token: {'Yes' if session_token else 'No'}")
    print(f"✓ Target S3 Bucket: {bucket}\n")
    
    # Build session
    kwargs = {
        "aws_access_key_id": access_key,
        "aws_secret_access_key": secret_key,
        "region_name": region,
    }
    if session_token:
        kwargs["aws_session_token"] = session_token
    
    try:
        # Test 1: Get caller identity
        print("📋 Test 1: Checking identity (sts:GetCallerIdentity)...")
        sts = boto3.client("sts", **kwargs)
        identity = sts.get_caller_identity()
        print(f"   ✅ Account: {identity['Account']}")
        print(f"   ✅ User ARN: {identity['Arn']}")
        print(f"   ✅ User ID: {identity['UserId']}\n")
        
        # Test 2: List S3 buckets
        print("📋 Test 2: Listing S3 buckets (s3:ListAllMyBuckets)...")
        s3 = boto3.client("s3", **kwargs)
        response = s3.list_buckets()
        buckets = [b["Name"] for b in response.get("Buckets", [])]
        print(f"   ✅ Found {len(buckets)} bucket(s)")
        if bucket in buckets:
            print(f"   ✅ Target bucket '{bucket}' exists!")
        else:
            print(f"   ⚠️  Target bucket '{bucket}' NOT found in your account")
            if buckets:
                print(f"   Available buckets: {', '.join(buckets[:5])}")
        print()
        
        # Test 3: Check bucket access
        if bucket in buckets:
            print(f"📋 Test 3: Testing write access to '{bucket}'...")
            try:
                s3.put_object(
                    Bucket=bucket,
                    Key="test/connection-test.txt",
                    Body=b"Connection test from nightout app",
                )
                print(f"   ✅ Successfully wrote test object to s3://{bucket}/test/connection-test.txt")
                
                # Clean up
                s3.delete_object(Bucket=bucket, Key="test/connection-test.txt")
                print(f"   ✅ Cleaned up test object\n")
            except ClientError as e:
                print(f"   ❌ Write failed: {e.response['Error']['Code']} - {e.response['Error']['Message']}\n")
        
        # Test 4: Check AWS Location Service (geo-places)
        print("📋 Test 4: Testing AWS Location Service (geo-places)...")
        try:
            geo = boto3.client("geo-places", **kwargs)
            # Simple search test with BiasPosition
            result = geo.search_text(
                QueryText="restaurants in Amsterdam",
                MaxResults=1,
                BiasPosition=[4.9, 52.37],  # [lng, lat] for Amsterdam
            )
            count = len(result.get("ResultItems", []))
            print(f"   ✅ geo-places:SearchText works! Found {count} result(s)\n")
        except ClientError as e:
            error_code = e.response['Error']['Code']
            if error_code == "AccessDeniedException":
                print(f"   ❌ Access denied to AWS Location Service")
                print(f"   💡 You need 'geo-places:SearchText' and 'geo-places:GetPlace' permissions\n")
            else:
                print(f"   ❌ Error: {error_code} - {e.response['Error']['Message']}\n")
        except Exception as e:
            print(f"   ❌ Unexpected error: {e}\n")
        
        print("=" * 60)
        print("✅ AWS credentials are valid and working!")
        if session_token:
            print("⚠️  Note: You're using temporary credentials (session token)")
            print("   These will expire. Check expiration with: aws sts get-session-token")
        print("=" * 60)
        return True
        
    except NoCredentialsError:
        print("❌ No credentials found")
        return False
    except ClientError as e:
        print(f"❌ AWS Error: {e.response['Error']['Code']} - {e.response['Error']['Message']}")
        return False
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        return False


if __name__ == "__main__":
    success = test_credentials()
    sys.exit(0 if success else 1)
