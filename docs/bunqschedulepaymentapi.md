Here is a **clean README-style table** for the bunq Schedule Payment API based on the official documentation.

---

# 📅 Schedule Payment API – Overview

This endpoint allows you to:

* Create recurring or one-time scheduled payments
* Retrieve scheduled payments
* Update or cancel schedules

---

# 📊 API Table

| API Call                                                                                 | Function                                                                | Headers                                                                                                                                                                                                                                                              | Body Parameters                                                                                                                                                                                                                                                                                                                                                                               | Example Usage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **POST /user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment**            | Create a scheduled payment (recurring or one-time)                      | `User-Agent` (required)<br>`X-Bunq-Client-Authentication` (required)<br>`Cache-Control` (required for signed)<br>`X-Bunq-Client-Signature` (required for payments)<br>Optional: `X-Bunq-Language`, `X-Bunq-Region`, `X-Bunq-Client-Request-Id`, `X-Bunq-Geolocation` | **payment**:<br>- amount.value (string)<br>- amount.currency (string)<br>- counterparty_alias.iban (string)<br>- counterparty_alias.display_name (string)<br>- description (string)<br><br>**schedule**:<br>- time_start (datetime)<br>- time_end (datetime, optional)<br>- recurrence_unit (DAILY, WEEKLY, MONTHLY, YEARLY)<br>- recurrence_size (int)<br><br>**purpose** (string, optional) | `bash\ncurl -X POST https://public-api.sandbox.bunq.com/v1/user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment \\\n  -H \"User-Agent: my-app/1.0\" \\\n  -H \"X-Bunq-Client-Authentication: {SESSION_TOKEN}\" \\\n  -H \"X-Bunq-Client-Signature: {SIGNATURE}\" \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\n    \"payment\": {\n      \"amount\": {\n        \"value\": \"10.00\",\n        \"currency\": \"EUR\"\n      },\n      \"counterparty_alias\": {\n        \"iban\": \"NL00BUNQ0000000000\",\n        \"display_name\": \"John Doe\"\n      },\n      \"description\": \"Monthly subscription\"\n    },\n    \"schedule\": {\n      \"time_start\": \"2026-05-01T10:00:00Z\",\n      \"recurrence_unit\": \"MONTHLY\",\n      \"recurrence_size\": 1\n    }\n  }'\n` |
| **GET /user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment**             | List all scheduled payments                                             | Same headers as above (no signature needed usually)                                                                                                                                                                                                                  | None                                                                                                                                                                                                                                                                                                                                                                                          | `bash\ncurl -X GET https://public-api.sandbox.bunq.com/v1/user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment \\\n  -H \"User-Agent: my-app/1.0\" \\\n  -H \"X-Bunq-Client-Authentication: {SESSION_TOKEN}\"\n`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **GET /user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment/{itemId}**    | Retrieve a specific scheduled payment                                   | Same headers                                                                                                                                                                                                                                                         | None                                                                                                                                                                                                                                                                                                                                                                                          | `bash\ncurl -X GET https://public-api.sandbox.bunq.com/v1/user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment/{itemId} \\\n  -H \"User-Agent: my-app/1.0\" \\\n  -H \"X-Bunq-Client-Authentication: {SESSION_TOKEN}\"\n`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **PUT /user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment/{itemId}**    | Update an existing schedule (e.g. change recurrence or payment details) | Same as POST (signature required)                                                                                                                                                                                                                                    | Same structure as POST:<br>payment + schedule + purpose                                                                                                                                                                                                                                                                                                                                       | `bash\ncurl -X PUT https://public-api.sandbox.bunq.com/v1/user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment/{itemId} \\\n  -H \"User-Agent: my-app/1.0\" \\\n  -H \"X-Bunq-Client-Authentication: {SESSION_TOKEN}\" \\\n  -H \"X-Bunq-Client-Signature: {SIGNATURE}\" \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\n    \"schedule\": {\n      \"recurrence_unit\": \"WEEKLY\",\n      \"recurrence_size\": 1\n    }\n  }'\n`                                                                                                                                                                                                                                                                                                                                                   |
| **DELETE /user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment/{itemId}** | Cancel a scheduled payment                                              | `User-Agent` (required)<br>`X-Bunq-Client-Authentication` (required)                                                                                                                                                                                                 | None                                                                                                                                                                                                                                                                                                                                                                                          | `bash\ncurl -X DELETE https://public-api.sandbox.bunq.com/v1/user/{userID}/monetary-account/{monetaryAccountID}/schedule-payment/{itemId} \\\n  -H \"User-Agent: my-app/1.0\" \\\n  -H \"X-Bunq-Client-Authentication: {SESSION_TOKEN}\"\n`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

---

# 🧠 Notes & Gotchas

* **Authentication is always required** via `X-Bunq-Client-Authentication` except installation. ([bunq API Documentation][1])
* **Signing is required** for:

  * Creating schedules (POST)
  * Updating schedules (PUT)
* **Schedule object controls recurrence**:

  * `recurrence_unit` → interval type
  * `recurrence_size` → every X units
* **Payment object mirrors normal payment API**
* You can embed **full payment details inside schedule.object** for advanced use cases ([bunq API Documentation][1])

---

# ✅ Minimal Working Example (Recurring Payment)

```bash
curl -X POST https://public-api.sandbox.bunq.com/v1/user/1234/monetary-account/5678/schedule-payment \
  -H "User-Agent: my-app/1.0" \
  -H "X-Bunq-Client-Authentication: SESSION_TOKEN" \
  -H "X-Bunq-Client-Signature: SIGNATURE" \
  -H "Content-Type: application/json" \
  -d '{
    "payment": {
      "amount": {
        "value": "25.00",
        "currency": "EUR"
      },
      "counterparty_alias": {
        "iban": "NL00BUNQ0000000000",
        "display_name": "Gym Membership"
      },
      "description": "Monthly gym fee"
    },
    "schedule": {
      "time_start": "2026-05-01T08:00:00Z",
      "recurrence_unit": "MONTHLY",
      "recurrence_size": 1
    }
  }'
```

---

[1]: https://doc.bunq.com/schedule/schedule-payment?utm_source=chatgpt.com "Schedule Payment | API Documentation"
