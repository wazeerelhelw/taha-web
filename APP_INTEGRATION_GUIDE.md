# Mobile / App Integration Guide — Placing Orders & Client Panel APIs

This guide documents the backend REST & WebSocket APIs for **placing orders**, **tracking orders**, and building the **Client Panel** (authentication, profile, addresses, favorites, and order history) against the `taha-api` backend.

---

## 1. Base Configuration & Conventions

| Setting | Value |
|---|---|
| **REST Base URL (Staging)** | `https://api-test.2-25-22-11.sslip.io` |
| **API Prefix** | `/api/v1` |
| **WebSocket URL (Staging)** | `wss://api-test.2-25-22-11.sslip.io/api/v1/ws` |
| **Content Type** | `application/json` |
| **Currency Unit** | **Minor units (piastres)** — `100` minor = `1.00 EGP` (`toMinor(egp) = Math.round(egp * 100)`) |

### Standard Headers
- **Authenticated Customer Requests**: `Authorization: Bearer <accessToken>`
- **Order Creation (`POST /api/v1/orders`)**: `Idempotency-Key: <uuid-v4>` (required to prevent duplicate orders on retries)
- **Token Refresh (`POST /api/v1/auth/refresh`)**: Send `X-Requested-With: fetch` and include refresh cookie (or mobile token flow depending on client)

### Error Format (`application/problem+json`)
All `4xx`/`5xx` errors return RFC 7807 problem JSON:
```json
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "messageAr": "تحقق من البيانات المدخلة",
  "requestId": "req_...",
  "errors": [
    { "path": "delivery.zoneId", "code": "invalid_string", "messageAr": "اختر منطقة توصيل صحيحة" }
  ]
}
```

---

## 2. Placing an Order (End-to-End Flow)

```
Load Config & Zones ──▶ Browse Products & Variants ──▶ POST /cart/quote ──▶ POST /orders ──▶ Track Order + WS
```

### Step 1: Load Store Config, Delivery Zones & Branches
Fetch these on app launch or checkout open:

1. **Site Config** — `GET /api/v1/site-config`
   - Returns `payments` (`{ cod, card, wallet }`), `acceptOrders`, `maintenanceMode`, `minOrderAmountMinor`, `freeDeliveryAboveMinor`, `deliveryZones[]`, and `contact`.
2. **Delivery Zones** — `GET /api/v1/delivery-zones`
   ```json
   {
     "data": [
       { "id": "uuid", "city": "القاهرة", "district": "مدينة نصر", "deliveryCostMinor": 5000, "active": true }
     ]
   }
   ```
3. **Branches** — `GET /api/v1/branches` (optional `?city=cairo|giza`)
   ```json
   {
     "data": [
       { "id": "uuid", "slug": "tahrir", "name": "فرع التحرير", "city": "cairo", "address": "...", "phone": "...", "lat": 30.0444, "lng": 31.2357 }
     ]
   }
   ```

### Step 2: Fetch Product Details & Variant IDs
`GET /api/v1/products` returns the catalog summary. To add a product with sizes, weights, or addons, fetch its detail endpoint:
- `GET /api/v1/products/{slug}`
- Returns `id`, `sizes[]` (`{ id, name, note, priceMinor }`), `weights[]` (`{ id, label, multiplier }`), and `addons[]` (`{ id, name, priceMinor }`).

### Step 3: Calculate Live Cart Quote & Validate Coupon
Always call `POST /api/v1/cart/quote` before checkout and whenever cart items, coupon code, or `zoneId` changes:

- **Endpoint**: `POST /api/v1/cart/quote`
- **Request Body**:
  ```json
  {
    "items": [
      {
        "productId": "uuid",
        "sizeId": "uuid-or-null",
        "weightId": "uuid-or-null",
        "addonIds": ["uuid"],
        "qty": 2
      }
    ],
    "couponCode": "TAHA100",
    "zoneId": "delivery-zone-uuid"
  }
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "lines": [
      {
        "productId": "uuid",
        "name": "كنافة نابلسية",
        "variantLabel": "كبير • 1 كجم",
        "unitPriceMinor": 32000,
        "qty": 2,
        "lineTotalMinor": 64000,
        "availability": "in_stock"
      }
    ],
    "coupon": { "code": "TAHA100", "applied": true, "discountMinor": 10000, "error": null },
    "totals": {
      "subtotalMinor": 64000,
      "discountMinor": 10000,
      "deliveryMinor": 0,
      "taxMinor": 0,
      "totalMinor": 54000,
      "freeDeliveryApplied": true
    },
    "problems": [],
    "canCheckout": true
  }
  ```
  > Check `canCheckout === true` and `problems.length === 0` before enabling the **Place Order** button.

### Step 4: Submit the Order
- **Endpoint**: `POST /api/v1/orders`
- **Headers**:
  - `Idempotency-Key: <unique-uuid-v4>` (required)
  - `Authorization: Bearer <customerAccessToken>` (optional; if sent, the order is linked to the customer's account)
- **Request Body**:
  ```json
  {
    "customer": {
      "name": "أحمد محمد",
      "phone": "01012345670",
      "email": "ahmed@example.com"
    },
    "delivery": {
      "zoneId": "delivery-zone-uuid",
      "address": "15 شارع عباس العقاد، الدور الثالث",
      "branchId": "branch-uuid",
      "slot": "asap"
    },
    "paymentMethod": "cod",
    "items": [
      {
        "productId": "uuid",
        "sizeId": null,
        "weightId": null,
        "addonIds": [],
        "qty": 2
      }
    ],
    "couponCode": "TAHA100",
    "notes": "يرجى الاتصال عند الوصول",
    "captchaToken": "local-dev"
  }
  ```
  - Allowed `delivery.slot` values: `"asap"`, `"12-15"`, `"15-18"`, `"18-21"`.
  - Allowed `paymentMethod` values: `"cod"`, `"card"`, `"wallet"`.
- **Response (`201 Created`)**:
  ```json
  {
    "orderNumber": "ORD-1042",
    "status": "new",
    "paymentStatus": "pending",
    "totals": { "subtotalMinor": 64000, "discountMinor": 10000, "deliveryMinor": 0, "taxMinor": 0, "totalMinor": 54000, "freeDeliveryApplied": true },
    "trackingToken": "trk_abc123...",
    "createdAt": "2026-12-19T15:00:00.000Z"
  }
  ```

### Step 5: Track an Order (Guest or Customer)
- **By Tracking Token**: `GET /api/v1/orders/track/{trackingToken}`
- **By Order Number + Last 4 Phone Digits**: `POST /api/v1/orders/track`
  ```json
  { "orderNumber": "ORD-1042", "phoneLast4": "5670" }
  ```
- **Response**:
  ```json
  {
    "orderNumber": "ORD-1042",
    "status": "preparing",
    "createdAt": "2026-12-19T15:00:00.000Z",
    "timeline": [
      { "status": "new", "at": "...", "note": null },
      { "status": "preparing", "at": "...", "note": null }
    ],
    "items": [ ... ],
    "totals": { ... }
  }
  ```

---

## 3. Client Panel APIs

### 3.1 Customer Authentication

| Action | Method & Path | Request Body | Notes |
|---|---|---|---|
| **Register** | `POST /api/v1/auth/register` | `{ "name", "phone", "email"?, "password" }` | Sends OTP verification code |
| **Verify OTP** | `POST /api/v1/auth/register/verify` | `{ "phone", "code" }` | Returns `{ accessToken }` |
| **Login** | `POST /api/v1/auth/login` | `{ "identifier", "password" }` | `identifier` accepts **mobile phone** or **email**; returns `{ accessToken }` |
| **Refresh Token** | `POST /api/v1/auth/refresh` | — | Requires `X-Requested-With: fetch` + refresh cookie; returns `{ accessToken }` |
| **Logout** | `POST /api/v1/auth/logout` | — | Clears refresh cookie/session |
| **Forgot Password** | `POST /api/v1/auth/password/forgot` | `{ "phone" }` | Sends reset OTP code |
| **Reset Password** | `POST /api/v1/auth/password/reset` | `{ "phone", "code", "password" }` | Updates password |

---

### 3.2 Profile Management (Requires `Authorization: Bearer <accessToken>`)

- **Get Profile**: `GET /api/v1/me`
  - Returns `{ id, name, phone, email, createdAt }`.
- **Update Profile**: `PATCH /api/v1/me`
  - Body: `{ "name": "الاسم الجديد", "email": "user@example.com" }` (or `email: null`).
- **Change Phone**: `POST /api/v1/me/phone`
  - Step 1 (request OTP): `{ "phone": "010..." }`
  - Step 2 (confirm OTP): `{ "phone": "010...", "code": "123456" }`
- **Delete Account**: `DELETE /api/v1/me`

---

### 3.3 Saved Delivery Addresses (Requires `Authorization: Bearer <accessToken>`)

| Action | Method & Path | Body / Response |
|---|---|---|
| **List Addresses** | `GET /api/v1/me/addresses` | `{ data: [{ id, label, zoneId, city, district, details, isDefault }] }` |
| **Create Address** | `POST /api/v1/me/addresses` | `{ "label": "المنزل", "zoneId": "uuid", "details": "العنوان بالتفصيل" }` |
| **Update Address** | `PATCH /api/v1/me/addresses/{id}` | `{ "label"?, "zoneId"?, "details"? }` |
| **Set Default** | `POST /api/v1/me/addresses/{id}/default` | Marks address as default |
| **Delete Address** | `DELETE /api/v1/me/addresses/{id}` | Deletes saved address |

---

### 3.4 Customer Orders & Reorder (Requires `Authorization: Bearer <accessToken>`)

- **List My Orders**: `GET /api/v1/me/orders?page=1&limit=20`
  - Response:
    ```json
    {
      "data": [
        {
          "orderNumber": "ORD-1042",
          "status": "done",
          "totalMinor": 54000,
          "itemsCount": 2,
          "createdAt": "2026-12-19T15:00:00.000Z",
          "trackingToken": "trk_abc123"
        }
      ],
      "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
    }
    ```
- **Reorder Previous Order**: `POST /api/v1/me/orders/{orderNumber}/reorder`
  - Response:
    ```json
    {
      "items": [
        { "productId": "uuid", "sizeId": null, "weightId": null, "addonIds": [], "qty": 2 }
      ],
      "skipped": 0
    }
    ```
    > Add returned `items` into the local cart and call `POST /api/v1/cart/quote` to refresh prices. `skipped` indicates how many unavailable/archived items were omitted.

---

### 3.5 Favorites Sync (Requires `Authorization: Bearer <accessToken>`)

- **List Favorite Product IDs**: `GET /api/v1/me/favorites` → `{ "data": ["product-uuid-1", "product-uuid-2"] }`
- **Add Favorite**: `PUT /api/v1/me/favorites/{productId}`
- **Remove Favorite**: `DELETE /api/v1/me/favorites/{productId}`

---

## 4. Real-Time Updates via WebSocket

Connect to:
```
wss://api-test.2-25-22-11.sslip.io/api/v1/ws
```

1. **Authenticate (Logged-in Customer)**:
   After `onopen`, send:
   ```json
   { "type": "auth", "token": "<customerAccessToken>" }
   ```
   Server replies with `{ "type": "auth_ok", "as": "customer" }` (or `{ "type": "auth_failed", "code": "..." }`).

2. **Track a Guest Order**:
   Send:
   ```json
   { "type": "track", "token": "<trackingToken>" }
   ```
   Server replies with `{ "type": "track_ok" }`.

3. **Handle Change Notifications**:
   The server does **not** push full payloads; it sends lightweight invalidation notices:
   ```json
   { "type": "changed", "resource": "orders", "at": "2026-12-19T15:05:00.000Z" }
   ```
   When you receive `resource`:
   - `"orders"` → Refetch `GET /api/v1/me/orders` or `GET /api/v1/orders/track/{trackingToken}`
   - `"products"` / `"inventory"` / `"branches"` / `"coupons"` / `"hero"` / `"delivery-zones"` / `"settings"` → Refetch the corresponding public endpoint.
