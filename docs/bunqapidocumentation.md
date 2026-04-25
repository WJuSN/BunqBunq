Below is a single comprehensive table combining the API endpoints from the documentation pages you provided. Following the table, you will find the step-by-step flow required to set up request signing.

### 📊 Consolidated API Endpoints Table

| Documentation Page & Subtabs | API Endpoint (Method + Path) | Function | Required Headers (All require `User-Agent`, `X-Bunq-Client-Authentication`. `Cache-Control` is required for signed requests.) | Body Parameters (Required / Optional) | Example Call (Replace placeholders `{userID}`, `{monetary-accountID}`, `{itemId}`, `{oauth-clientID}`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **bunqme Tab** | | | | | |
| Create bunq.me tab | `POST /v1/user/{userID}/monetary-account/{monetary-accountID}/bunqme-tab` | Create a payment request link. | `X-Bunq-Client-Signature`**¹** | **Body:** `bunqme_tab_entry.amount_inquired.value` (string, required), `bunqme_tab_entry.amount_inquired.currency` (string, required), `bunqme_tab_entry.description` (string, required), `bunqme_tab_entry.redirect_url` (string, optional), `status` (string, optional, ignored in POST), `event_id` (int, optional) | `curl -X POST https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/bunqme-tab -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"bunqme_tab_entry":{"amount_inquired":{"value":"10.00","currency":"EUR"},"description":"Pizza money"}}'` |
| List bunq.me tabs | `GET /v1/user/{userID}/monetary-account/{monetary-accountID}/bunqme-tab` | List all payment requests for an account. | None | **Query Parameters:** `count` (int, optional, default 10, max 200), `newer_id`/`older_id` (int, optional for pagination) | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/bunqme-tab -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Get single bunq.me tab | `GET /v1/user/{userID}/monetary-account/{monetary-accountID}/bunqme-tab/{itemId}` | Get details of a specific payment request. | None | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/bunqme-tab/123456 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Cancel bunq.me tab | `PUT /v1/user/{userID}/monetary-account/{monetary-accountID}/bunqme-tab/{itemId}` | Cancel an existing payment request. | `X-Bunq-Client-Signature`**¹** | **Body:** `status` (string, required, set to `"CANCELLED"`) | `curl -X PUT https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/bunqme-tab/123456 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"status":"CANCELLED"}'` |
| **Callback URL OAuth** | | | | | |
| List callback URLs | `GET /v1/user/{userID}/oauth-client/{oauth-clientID}/callback-url` | List all callback URLs for an OAuth client. | None | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890/callback-url -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Create callback URL | `POST /v1/user/{userID}/oauth-client/{oauth-clientID}/callback-url` | Add a new callback URL to an OAuth client. | `X-Bunq-Client-Signature`**¹** (if required for this endpoint) | **Body:** `url` (string, required) | `curl -X POST https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890/callback-url -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"url":"https://yourapp.com/callback"}'` |
| Get single callback URL | `GET /v1/user/{userID}/oauth-client/{oauth-clientID}/callback-url/{itemId}` | Get details of a specific callback URL. | None | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890/callback-url/98765 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Update callback URL | `PUT /v1/user/{userID}/oauth-client/{oauth-clientID}/callback-url/{itemId}` | Update an existing callback URL. | `X-Bunq-Client-Signature`**¹** | **Body:** `url` (string, required) | `curl -X PUT https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890/callback-url/98765 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"url":"https://yourapp.com/new-callback"}'` |
| Delete callback URL | `DELETE /v1/user/{userID}/oauth-client/{oauth-clientID}/callback-url/{itemId}` | Remove a callback URL. | `X-Bunq-Client-Signature`**¹** | None | `curl -X DELETE https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890/callback-url/98765 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..."` |
| **Installation** | | | | | |
| Create installation | `POST /v1/installation` | Register your public key with bunq. **No `X-Bunq-Client-Authentication` header needed.** | None (except `User-Agent`) | **Body:** `client_public_key` (string, write-only, required) - Your RSA public key. | `curl -X POST https://public-api.sandbox.bunq.com/v1/installation -H "User-Agent: MyApp" -d '{"client_public_key":"-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"}'` |
| Get current installation | `GET /v1/installation` | Get the ID of your active installation. | `X-Bunq-Client-Authentication` (Installation Token) | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/installation -H "X-Bunq-Client-Authentication: YOUR_INSTALLATION_TOKEN" -H "User-Agent: MyApp"` |
| Get specific installation | `GET /v1/installation/{itemId}` | Check if an installation ID is yours. | `X-Bunq-Client-Authentication` (Session Token) | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/installation/12345 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Get server public key | `GET /v1/installation/{installationID}/server-public-key` | Retrieve bunq's public key for an installation. | `X-Bunq-Client-Authentication` (Session Token) | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/installation/12345/server-public-key -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| **Monetary Account** | | | | | |
| List accounts (generic) | `GET /v1/user/{userID}/monetary-account` | List all monetary accounts of any type for a user. | None | **Query Parameters:** `count` (int, optional, default 10, max 200), `newer_id`/`older_id` (int, optional for pagination) | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| List joint accounts | `GET /v1/user/{userID}/monetary-account-joint` | List only joint accounts. | None | Same as above | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account-joint -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| **OAuth** | | | | | |
| Create OAuth client | `POST /v1/user/{userID}/oauth-client` | Create a new OAuth client. | `X-Bunq-Client-Signature`**¹** | **Body:** `status` (string, optional, e.g., "ACTIVE") | `curl -X POST https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"status":"ACTIVE"}'` |
| List OAuth clients | `GET /v1/user/{userID}/oauth-client` | List all OAuth clients for a user. | None | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Get single OAuth client | `GET /v1/user/{userID}/oauth-client/{itemId}` | Get details of a specific OAuth client. | None | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Update OAuth client | `PUT /v1/user/{userID}/oauth-client/{itemId}` | Update an OAuth client (e.g., cancel it). | `X-Bunq-Client-Signature`**¹** | **Body:** `status` (string, optional, e.g., "CANCELLED") | `curl -X PUT https://public-api.sandbox.bunq.com/v1/user/12345/oauth-client/67890 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"status":"CANCELLED"}'` |
| (Callback URL endpoints for OAuth) | *(See "Callback URL OAuth" section above)* | | | | |
| **Payment** | | | | | |
| Create payment | `POST /v1/user/{userID}/monetary-account/{monetary-accountID}/payment` | Send money to another account. | `X-Bunq-Client-Signature`**¹** | **Body:** `amount.value` (string, required), `amount.currency` (string, required), `counterparty_alias` (object, required - contains `type` e.g., "IBAN/EMAIL", and `value`), `description` (string, required, max length depends on destination), `attachment` (array of `id`s, optional), `merchant_reference` (string, optional), `allow_bunqto` (bool, optional) | `curl -X POST https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/payment -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp" -H "X-Bunq-Client-Signature: ..." -d '{"amount":{"value":"15.00","currency":"EUR"},"counterparty_alias":{"type":"IBAN","value":"NL32BUNQ2025313705"},"description":"Drinks"}'` |
| List payments | `GET /v1/user/{userID}/monetary-account/{monetary-accountID}/payment` | List all incoming/outgoing payments. | None | **Query Parameters:** `count` (int, optional, default 10, max 200), `newer_id`/`older_id` (int, optional for pagination) | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/payment -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |
| Get single payment | `GET /v1/user/{userID}/monetary-account/{monetary-accountID}/payment/{itemId}` | Get details of a specific payment. | None | None | `curl -X GET https://public-api.sandbox.bunq.com/v1/user/12345/monetary-account/67890/payment/26174613 -H "X-Bunq-Client-Authentication: YOUR_SESSION_TOKEN" -H "User-Agent: MyApp"` |

> **¹ `X-Bunq-Client-Signature`:** Required for POST, PUT, and DELETE requests that create or accept a payment or modify state. This includes all Payment and bunq.me POST/PUT/DELETE requests, as well as OAuth and Callback URL modification requests. If you forget to sign it, bunq will respond with error `466`.

---

### 🔐 Step-by-Step Flow to Set Up Request Signing

The goal of signing is to create the `X-Bunq-Client-Signature` header for requests that modify data. This process uses the RSA key pair you generated.

**Prerequisites:**
1.  **Generate your RSA Key Pair**:
    ```bash
    openssl genrsa -out private.key 2048
    openssl rsa -in private.key -outform PEM -pubout -out public.key
    ```
2.  **Complete the Installation Flow** to get your `Installation Token` and `Session Token`. (The `POST /installation` call provides bunq with your `public.key`.)

**Signing Flow (for a POST /payment request):**

1.  **Prepare the Request Body String** (`dataToSign`):
    - Use the **exact JSON string** you will send in the request body.
    - **Do not include extra whitespace or newlines** unless they are part of the actual transmitted string. The signature must be generated on the byte-for-byte identical string that is sent over the wire.

2.  **Generate the Digital Signature**:
    - **Hash** the `dataToSign` using the **SHA256** algorithm.
    - **Sign** the resulting hash using your **RSA private key** (`private.key` from step 1) with **PKCS #1 v1.5 padding**.
    - This produces a raw binary signature.

3.  **Encode the Signature**:
    - Take the binary signature from step 2 and encode it using **Base64**.

4.  **Add the Signature Header**:
    - Add the Base64-encoded signature as the value for the header **`X-Bunq-Client-Signature`** in your HTTP request.

**Example Implementation (Conceptual PHP, from bunq documentation):**
```php
// $dataToSign is the JSON request body string
// $privateKey is your RSA private key resource
openssl_sign($dataToSign, $signature, $privateKey, OPENSSL_ALGO_SHA256);
$signatureBase64 = base64_encode($signature);
// Now add $signatureBase64 as the 'X-Bunq-Client-Signature' header
```

**Critical Points from the Documentation:**
- **Sign the *body*, not the full request.**
- You must also validate bunq's responses using their public key (obtained from `GET /installation/{id}/server-public-key`), following the same process in reverse.
- If you receive a `466` error, the signature is missing or the `dataToSign` does not exactly match the request body sent. Check for differences in formatting (e.g., newlines, spaces, character encoding).

This flow transforms your request from an instruction to a provable, tamper-proof order that bunq will execute.