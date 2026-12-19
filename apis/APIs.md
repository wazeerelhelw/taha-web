# Abu-Taha API — دليل الفرونت

المرجع ده مولّد من كود الباك إند. ملف `openapi.json` اللي جنبه فيه نفس المسارات بصيغة OpenAPI 3.1 (ينفع تعمله Import في Postman أو Swagger، أو تولّد منه types بـ `openapi-typescript`).

## 0. بيئة التجربة (Test)

| البند | القيمة |
|---|---|
| Base URL | `https://api-test.2-25-22-11.sslip.io/api/v1` |
| صندوق البريد (أكواد التسجيل والدعوات) | `https://mail.2-25-22-11.sslip.io` (بيانات الدخول تتطلب من صاحب المشروع) |
| حسابات التجربة | أدمن وعميل، تتطلب من صاحب المشروع |
| العناوين المسموحة في CORS | `http://localhost:3000` و`https://test.2-25-22-11.sslip.io` |

- دي بيانات تجريبية بس، ومتحطش فيها بيانات حقيقية.
- من `localhost` تسجيل الدخول والطلبات شغالين، لكن **تجديد الجلسة (`/auth/refresh`) مش هيشتغل** لأن الـ cookie ‏`SameSite=Strict`، فهتسجّل دخول تاني كل 15 دقيقة. ده بيتحل لما الفرونت يترفع على `https://test.2-25-22-11.sslip.io`.
- الأدمن محتاج رمز TOTP من تطبيق مصادقة.

## 1. الأساسيات

| البند | القاعدة |
|---|---|
| العنوان المحلي | `http://localhost:8080` وكل المسارات تحت `/api/v1` |
| الصيغة | JSON في الطلب والرد (`Content-Type: application/json`)، وأقصى حجم 100kb |
| الفلوس | أرقام صحيحة **بالقرش** وأسماؤها بتنتهي بـ `Minor`. ‏`52000` = 520 ج.م |
| التواريخ | ISO 8601 (`2026-12-14T14:26:38.239Z`)، والتاريخ بس `YYYY-MM-DD` |
| الموبايل | مصري: `01[0125]xxxxxxxx` (أو `+20...`) |
| الصفحات | `?page=1&limit=20` (أقصى `limit` هو 100)، والرد `{ data, meta: { page, limit, total, totalPages } }` |
| الصرامة | حقل زيادة في الـ body = `422`. ‏query parameter غير معروف أو متكرر = `400` |
| الأسعار | الفرونت **مبيبعتش أي سعر أو إجمالي**؛ بيبعت IDs وكميات والسيرفر يحسب |
| CORS | لازم عنوان الفرونت يتضاف في `CORS_ORIGINS` (المحلي: `http://localhost:3000`) |
| الصور | مسارات زي `/images/kunafa.jpg` هي صور الموقع الحالية (يقدمها الفرونت). الصور المرفوعة من الإدارة بترجع URL كامل |

## 2. الأخطاء

كل خطأ بيرجع `application/problem+json`:

```json
{
  "type": "https://api.abutaha.com/problems/validation-failed",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_FAILED",
  "messageAr": "تحقق من البيانات المدخلة",
  "requestId": "3acef87b-da0a-4e5b-bc29-bc0117a9ee8d",
  "errors": [{ "path": "delivery.address", "code": "too_small", "messageAr": "القيمة أقصر أو أصغر من المسموح" }]
}
```

اعتمد في الكود على `code`، واعرض `messageAr` للمستخدم، و`errors[].path` لتحديد الحقل الغلط. ‏`params` بتظهر في أخطاء زي `INSUFFICIENT_STOCK` (`available`).

| code | status | الرسالة |
|---|---|---|
| `BAD_REQUEST` | 400 | الطلب غير صالح |
| `UNAUTHENTICATED` | 401 | يرجى تسجيل الدخول |
| `TOKEN_EXPIRED` | 401 | انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى |
| `INVALID_CREDENTIALS` | 401 | بيانات الدخول غير صحيحة |
| `MFA_REQUIRED` | 401 | أدخل رمز التحقق من تطبيق المصادقة |
| `MFA_INVALID` | 401 | رمز التحقق غير صحيح |
| `OTP_INVALID` | 422 | رمز التحقق غير صحيح أو منتهي الصلاحية |
| `ACCOUNT_DISABLED` | 403 | هذا الحساب معطّل. تواصل مع المدير العام. |
| `CUSTOMER_BLOCKED` | 403 | لا يمكن إتمام الطلب، يرجى التواصل مع خدمة العملاء |
| `FORBIDDEN` | 403 | ليس لديك صلاحية لهذا الإجراء |
| `NOT_FOUND` | 404 | العنصر غير موجود |
| `CONFLICT` | 409 | البيانات موجودة بالفعل |
| `VERSION_MISMATCH` | 409 | تم تعديل هذه البيانات من مستخدم آخر، حدّث الصفحة |
| `INVALID_TRANSITION` | 409 | لا يمكن نقل الطلب إلى هذه الحالة |
| `IDEMPOTENCY_MISMATCH` | 409 | تم إرسال هذا الطلب من قبل ببيانات مختلفة |
| `LAST_GM` | 409 | يجب وجود مدير عام واحد نشط على الأقل |
| `VALIDATION_FAILED` | 422 | تحقق من البيانات المدخلة |
| `PRODUCT_UNAVAILABLE` | 422 | هذا المنتج غير متاح حالياً |
| `OPTION_INVALID` | 422 | الاختيار غير متاح لهذا المنتج |
| `OUT_OF_STOCK` | 422 | نفدت الكمية |
| `INSUFFICIENT_STOCK` | 422 | الكمية المتاحة {available} فقط |
| `COUPON_NOT_FOUND` | 422 | كود الخصم غير صحيح |
| `COUPON_EXPIRED` | 422 | انتهت صلاحية هذا الكود |
| `COUPON_NOT_STARTED` | 422 | هذا الكود غير مفعّل بعد |
| `COUPON_LIMIT_REACHED` | 422 | تم استخدام هذا الكود الحد الأقصى من المرات |
| `BELOW_MIN_ORDER` | 422 | الحد الأدنى للطلب {min} ج.م |
| `ZONE_INVALID` | 422 | منطقة التوصيل غير متاحة |
| `PAYMENT_METHOD_DISABLED` | 422 | طريقة الدفع غير متاحة حالياً |
| `CAPTCHA_FAILED` | 422 | فشل التحقق، حاول مرة أخرى |
| `FILE_TYPE_NOT_ALLOWED` | 422 | نوع الملف غير مسموح |
| `FILE_TOO_LARGE` | 413 | حجم الملف أكبر من المسموح |
| `IMPORT_INVALID` | 422 | يوجد أخطاء في ملف الاستيراد |
| `RATE_LIMITED` | 429 | محاولات كثيرة، حاول بعد قليل |
| `TOO_MANY_ATTEMPTS` | 429 | محاولات دخول كثيرة، حاول بعد {minutes} دقيقة |
| `OTP_UNAVAILABLE` | 503 | خدمة رسائل التحقق غير متاحة حالياً |
| `STORE_CLOSED` | 503 | المتجر لا يستقبل طلبات حالياً |
| `MAINTENANCE` | 503 | الموقع تحت الصيانة، نعود قريباً |
| `INTERNAL` | 500 | حدث خطأ غير متوقع، حاول مرة أخرى |

## 3. تسجيل الدخول

### العميل (الموقع)
1. `POST /auth/register` بالاسم والموبايل وكلمة السر ← ‏`202`، وكود 6 أرقام بيوصل للموبايل (محلياً على http://localhost:8025).
2. `POST /auth/register/verify` بالموبايل والكود ← `{ accessToken, expiresIn }` ومعاه cookie اسمه `customer_rt`.
3. ابعت `Authorization: Bearer <accessToken>` مع أي طلب محمي.
4. الـ access token عمره **15 دقيقة**. لما ييجي `401` (`TOKEN_EXPIRED`) اعمل `POST /auth/refresh`.

الـ cookie ‏`HttpOnly` و`Secure` و`SameSite=Strict`، فالفرونت مبيقراهوش، ولازم:

```js
// login / verify: علشان المتصفح يحفظ الـ cookie
fetch(`${API}/api/v1/auth/login`, {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone, password }),
});

// refresh: الـ header ده إجباري
fetch(`${API}/api/v1/auth/refresh`, {
  method: 'POST', credentials: 'include',
  headers: { 'X-Requested-With': 'fetch' },
});
```

- خلّي الـ access token في الذاكرة، مش في `localStorage`.
- كل refresh بيغيّر الـ token. **متبعتش طلبين refresh في نفس الوقت**: استخدام token قديم بيلغي الجلسة كلها.
- مدة الجلسة 30 يوم.

### العميل (تطبيق الموبايل)
ابعت `X-Client-Channel: app` في login / verify، فيرجع `refreshToken` في الرد، وابعته في body الـ refresh: `{ "refreshToken": "..." }`.

### الموظفين (لوحة الإدارة)
1. `POST /admin/auth/login` بالإيميل وكلمة السر:
   - لو `mfaRequired: true` ← ‏`POST /admin/auth/mfa/verify` بـ `{ mfaToken, code }` (‏`mfaToken` صالح 5 دقايق).
   - لو `mfaEnrollmentRequired: true` (مدير عام لسه معملش MFA) ← ‏`/admin/auth/mfa/enroll` (اعرض `otpauthUri` كـ QR) ثم `/admin/auth/mfa/confirm` (بيرجع recovery codes تتعرض مرة واحدة)، وبعدها سجّل دخول تاني.
2. الـ cookie اسمه `staff_rt`، والـ refresh بنفس شروط العميل. الجلسة بتنتهي بعد 12 ساعة خمول أو 7 أيام.
3. `GET /admin/auth/me` بيرجع `permissions`: ابني القايمة الجانبية عليها.
4. روابط الإيميل بتفتح صفحة في الفرونت: `/admin/set-password#token=...` ← ‏`POST /admin/auth/password/reset`.

**كلمة السر:** من 8 لـ 128 حرف، ومش من الكلمات الشائعة، ومش نفس الإيميل أو الموبايل.

## 4. Headers خاصة

### `Idempotency-Key` (عمل طلب)
إجباري في `POST /orders` و`POST /admin/orders`. اعمل `crypto.randomUUID()` **مرة واحدة لكل محاولة شراء**، ولو الشبكة قطعت ابعت نفس المفتاح ونفس البيانات، فيرجع نفس الطلب من غير تكرار. بيانات مختلفة بنفس المفتاح = `409 IDEMPOTENCY_MISMATCH`.

### `If-Match` (تعديلات الإدارة)
المسارات المعلّمة بـ **If-Match** محتاجة رقم إصدار العنصر: `If-Match: "3"`. خده من حقل `version` في الرد (أو من header ‏`ETag`). من غيره `400`، ولو حد عدّل قبلك `409 VERSION_MISMATCH` (اعمل reload واعرض التغيير).

لو الفرونت على origin مختلف، header ‏`ETag` مقروء من المتصفح (متعلن في CORS). **ترتيب السلايدر** و**مصفوفة الصلاحيات** مفيهمش `version` في الرد، فلازم تقرا `ETag` من رد الـ `GET` وتبعته في `If-Match`.

### CAPTCHA
`captchaToken` هو token من Cloudflare Turnstile (`POST /contact` و`POST /orders`). محلياً أي قيمة بتعدي.

## 5. رحلة الشراء
1. `GET /site-config`: لو `maintenanceMode` أو `acceptOrders: false` اقفل الشراء، واعرض طرق الدفع المفعّلة بس (الحالي: `cod`).
2. `GET /categories` و`GET /products` و`GET /products/{slug}`.
3. السلة تتخزن عندك كـ `{ productId, sizeId?, weightId?, addonIds, qty }`.
4. `GET /delivery-zones` و`GET /branches`.
5. `POST /cart/quote` بعد أي تغيير في السلة، واعرض `totals` و`problems`، وافتح زرار الشراء لو `canCheckout`.
6. `POST /orders` ← ‏`orderNumber` و`trackingToken`.
7. التتبع: `GET /orders/track/{trackingToken}` أو `POST /orders/track` برقم الطلب وآخر 4 أرقام من الموبايل.

مثال رد `POST /cart/quote`:

```json
{
  "lines": [
    {
      "productId": "12269671-184f-4e78-ab62-1d845190154a",
      "name": "كنافة نابلسية",
      "variantLabel": "وسط",
      "unitPriceMinor": 52000,
      "qty": 2,
      "lineTotalMinor": 104000,
      "availability": "in_stock"
    }
  ],
  "coupon": {
    "code": "TAHA100",
    "applied": true,
    "discountMinor": 10000
  },
  "totals": {
    "subtotalMinor": 104000,
    "discountMinor": 10000,
    "deliveryMinor": 5000,
    "taxMinor": 0,
    "totalMinor": 99000,
    "freeDeliveryApplied": false
  },
  "problems": [],
  "canCheckout": true
}
```

**حدود البيانات في الطلب:** `customer.name` من 3 لـ 100، `delivery.address` من 5 لـ 300، `notes` لحد 500، `qty` من 1 لـ 99، لحد 100 بند. ‏`slot`: ‏`asap` | `12-15` | `15-18` | `18-21`. الاسم في حساب العميل من 2 لـ 100.

**حالات الطلب:** `new` ← `confirmed` ← `preparing` ← `delivering` ← `done`، و`cancelled` من أي حالة قبل `done` (من `delivering` للمدير العام بس). الإلغاء والرجوع خطوة لازم معاهم `note`.

## 6. الأدوار
| الدور | الأقسام الافتراضية (المدير العام يقدر يغيّرها) |
|---|---|
| `gm` | كل الأقسام |
| `branch` | dashboard، orders، inventory، customers، reports |
| `orders` | dashboard، orders، customers |
| `content` | dashboard، products، offers، hero |

`branch` بيشوف بيانات فرعه بس؛ عنصر من فرع تاني بيرجع `404`.

## 7. حدود المحاولات
الحد العام 300 طلب في الدقيقة لكل IP، وبعض المسارات ليها حد أقل (مكتوب جنب كل مسار). التجاوز = `429`.


## 8. قائمة المسارات

### المتجر (عام)

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/categories` | أي حد | Active categories |
| GET | `/products` | أي حد | Catalogue list with filters |
| GET | `/products/{slug}` | أي حد | Product detail |
| GET | `/seo/sitemap` | أي حد | Slugs and last-modified dates for sitemap.xml |
| GET | `/branches` | أي حد | Branches |
| GET | `/delivery-zones` | أي حد | Active delivery zones with cost |
| GET | `/hero-slides` | أي حد | Active slides in order |
| GET | `/site-config` | أي حد | Public settings subset |
| GET | `/offers` | أي حد | Public active coupons |
| POST | `/contact` | أي حد | Send a contact message (CAPTCHA) |

### السلة والطلب والتتبع

| Method | المسار | مين | الوصف |
|---|---|---|---|
| POST | `/cart/quote` | أي حد (أو عميل داخل) | Server pricing for a cart |
| POST | `/orders` | أي حد (أو عميل داخل) | Place an order (Idempotency-Key required) |
| GET | `/orders/track/{token}` | أي حد | Track an order by its token |
| POST | `/orders/track` | أي حد | Track by order number and last four phone digits |

### دخول العميل وحسابه

| Method | المسار | مين | الوصف |
|---|---|---|---|
| POST | `/auth/register` | أي حد | Start registration; sends a code (always 202) |
| POST | `/auth/register/verify` | أي حد | Verify the code, activate and sign in |
| POST | `/auth/login` | أي حد | Phone and password |
| POST | `/auth/password/forgot` | أي حد | Send a reset code (always 202) |
| POST | `/auth/password/reset` | أي حد | Code and new password; ends every session |
| POST | `/auth/refresh` | cookie أو refreshToken | Rotate the refresh token |
| POST | `/auth/logout` | عميل | Revoke the current session |
| GET | `/me` | عميل | Profile |
| PATCH | `/me` | عميل | Update name or email |
| POST | `/me/phone` | عميل | Change phone: without a code sends one, with it applies the change |
| DELETE | `/me` | عميل | Delete the account and anonymise its data |
| GET | `/me/addresses` | عميل | Saved addresses |
| POST | `/me/addresses` | عميل | Add an address |
| PATCH | `/me/addresses/{id}` | عميل | Edit an address |
| DELETE | `/me/addresses/{id}` | عميل | Delete an address |
| POST | `/me/addresses/{id}/default` | عميل | Make an address the default |
| GET | `/me/favorites` | عميل | Favourite products |
| PUT | `/me/favorites/{productId}` | عميل | Add a favourite (idempotent) |
| DELETE | `/me/favorites/{productId}` | عميل | Remove a favourite |
| GET | `/me/orders` | عميل | My orders, newest first |
| GET | `/me/orders/{orderNumber}` | عميل | One of my orders |
| POST | `/me/orders/{orderNumber}/reorder` | عميل | Cart lines at current prices, and what could not be added |

### دخول الموظفين

| Method | المسار | مين | الوصف |
|---|---|---|---|
| POST | `/admin/auth/login` | أي حد | Email and password; returns a token or an MFA challenge |
| POST | `/admin/auth/mfa/verify` | mfaToken | Complete sign-in with a TOTP or recovery code |
| POST | `/admin/auth/refresh` | cookie | Rotate the refresh token |
| POST | `/admin/auth/mfa/enroll` | أي موظف | Start TOTP enrolment |
| POST | `/admin/auth/mfa/confirm` | أي موظف | Confirm TOTP enrolment |
| POST | `/admin/auth/password` | أي موظف | Change own password |
| POST | `/admin/auth/password/forgot` | أي حد | Email a reset link (always 202) |
| POST | `/admin/auth/password/reset` | أي حد | Set a password with a link token |
| POST | `/admin/auth/logout` | أي موظف | Revoke the current session |
| GET | `/admin/auth/me` | أي موظف | User, role, branch and permissions |
| GET | `/admin/auth/sessions` | أي موظف | Own active sessions |
| DELETE | `/admin/auth/sessions/{id}` | أي موظف | Revoke one of your sessions |

### الإدارة: الطلبات

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/orders` | موظف: orders | List orders with status counts |
| GET | `/admin/orders/summary` | موظف: orders | Counts per status and newest order time |
| GET | `/admin/orders/{id}` | موظف: orders | Order detail |
| POST | `/admin/orders` | موظف: orders | Take a phone order (Idempotency-Key required) |
| PATCH | `/admin/orders/{id}` | موظف: orders | Edit delivery details while new or confirmed |
| POST | `/admin/orders/{id}/status` | موظف: orders | Change order status |
| POST | `/admin/orders/{id}/archive` | مدير عام | Archive an order |
| POST | `/admin/orders/{id}/restore` | مدير عام | Restore an order |

### الإدارة: المنتجات والمخزون

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/products` | موظف: products | List products including hidden ones |
| GET | `/admin/products/{id}` | موظف: products | Product detail |
| POST | `/admin/products` | موظف: products | Create a product |
| PATCH | `/admin/products/{id}` | موظف: products | Update a product (not stock) |
| POST | `/admin/products/{id}/archive` | موظف: products | Archive a product |
| POST | `/admin/products/{id}/restore` | موظف: products | Restore a product |
| POST | `/admin/media` | موظف: products / branches / offers / hero | Upload an image (multipart field `file`, up to 5 MB) |
| GET | `/admin/inventory` | موظف: inventory | Stock per product |
| GET | `/admin/inventory/alerts` | موظف: inventory | Products at or under their minimum |
| GET | `/admin/inventory/movements` | موظف: inventory | Stock ledger |
| POST | `/admin/inventory/{productId}/adjustments` | موظف: inventory | Adjust stock by delta or set it, with a note |

### الإدارة: الفروع ومناطق التوصيل

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/branches` | موظف: branches | List branches with order counts |
| GET | `/admin/branches/{id}` | موظف: branches | Branch detail |
| POST | `/admin/branches` | موظف: branches | Create a branch |
| PATCH | `/admin/branches/{id}` | موظف: branches | Update a branch |
| POST | `/admin/branches/{id}/archive` | موظف: branches | Archive a branch |
| POST | `/admin/branches/{id}/restore` | موظف: branches | Restore a branch |
| GET | `/admin/delivery-zones` | موظف: settings | List delivery zones |
| POST | `/admin/delivery-zones` | موظف: settings | Create a delivery zone |
| PATCH | `/admin/delivery-zones/{id}` | موظف: settings | Update or deactivate a delivery zone |
| DELETE | `/admin/delivery-zones/{id}` | موظف: settings | Delete an unused delivery zone |

### الإدارة: العروض والسلايدر

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/hero-slides` | موظف: hero | List slides; the ETag is needed to reorder them |
| PUT | `/admin/hero-slides/order` | موظف: hero | Reorder all slides |
| POST | `/admin/hero-slides` | موظف: hero | Create a slide |
| PATCH | `/admin/hero-slides/{id}` | موظف: hero | Update, activate or deactivate a slide |
| DELETE | `/admin/hero-slides/{id}` | موظف: hero | Delete a slide |
| GET | `/admin/coupons` | موظف: offers | List coupons |
| GET | `/admin/coupons/{id}` | موظف: offers | Coupon detail |
| POST | `/admin/coupons` | موظف: offers | Create a coupon |
| PATCH | `/admin/coupons/{id}` | موظف: offers | Update a coupon |
| POST | `/admin/coupons/{id}/archive` | موظف: offers | Archive a coupon |
| POST | `/admin/coupons/{id}/restore` | موظف: offers | Restore a coupon |

### الإدارة: العملاء والرسائل

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/customers` | موظف: customers | Customers with order count and spend |
| GET | `/admin/customers/{id}` | موظف: customers | Customer and their orders |
| PATCH | `/admin/customers/{id}` | موظف: customers | Staff note, block or unblock |
| GET | `/admin/messages` | موظف: customers | Contact messages |
| GET | `/admin/messages/{id}` | موظف: customers | One message |
| PATCH | `/admin/messages/{id}` | موظف: customers | Mark read or archived |

### الإدارة: الرئيسية والتقارير

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/dashboard` | موظف: dashboard | Sales, orders, customers and low stock |
| GET | `/admin/reports/sales` | موظف: reports | Grouped sales report |

### الإدارة: المستخدمين والصلاحيات والإعدادات

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/users` | موظف: users | List staff |
| POST | `/admin/users` | موظف: users | Invite a staff member |
| PATCH | `/admin/users/{id}` | موظف: users | Update name, role, branch or active state |
| POST | `/admin/users/{id}/reset-password` | موظف: users | Email a set-password link |
| GET | `/admin/permissions` | مدير عام | Read the permission matrix |
| PUT | `/admin/permissions` | مدير عام | Replace the permission matrix |
| GET | `/admin/audit-logs` | موظف: audit | Search the audit log |
| GET | `/admin/settings/store` | موظف: settings | Read the store settings |
| PUT | `/admin/settings/store` | موظف: settings | Replace the store settings |
| GET | `/admin/settings/contact` | موظف: settings | Read the contact settings |
| PUT | `/admin/settings/contact` | موظف: settings | Replace the contact settings |
| GET | `/admin/settings/smtp` | موظف: settings | Read the smtp settings |
| PUT | `/admin/settings/smtp` | موظف: settings | Replace the smtp settings |
| GET | `/admin/settings/notifications` | موظف: settings | Read the notifications settings |
| PUT | `/admin/settings/notifications` | موظف: settings | Replace the notifications settings |
| GET | `/admin/settings/seo` | موظف: settings | Read the seo settings |
| PUT | `/admin/settings/seo` | موظف: settings | Replace the seo settings |
| POST | `/admin/settings/smtp/test` | موظف: settings | Send a test email to yourself |

### الإدارة: الاستيراد والتصدير

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/admin/export/products` | موظف: products | Download products as xlsx or csv |
| GET | `/admin/import/products/template` | موظف: products | Import template for products |
| GET | `/admin/export/branches` | موظف: branches | Download branches as xlsx or csv |
| GET | `/admin/import/branches/template` | موظف: branches | Import template for branches |
| GET | `/admin/export/coupons` | موظف: offers | Download coupons as xlsx or csv |
| GET | `/admin/import/coupons/template` | موظف: offers | Import template for coupons |
| GET | `/admin/export/customers` | موظف: customers | Download customers as xlsx or csv |
| GET | `/admin/import/customers/template` | موظف: customers | Import template for customers |
| GET | `/admin/export/orders` | موظف: orders | Download orders as xlsx or csv |
| GET | `/admin/import/orders/template` | موظف: orders | Import template for orders |
| GET | `/admin/export/delivery-zones` | موظف: settings | Download delivery-zones as xlsx or csv |
| GET | `/admin/import/delivery-zones/template` | موظف: settings | Import template for delivery-zones |
| POST | `/admin/import/products` | موظف: products | Import products (multipart field `file`); dryRun=true only reports |
| POST | `/admin/import/branches` | موظف: branches | Import branches (multipart field `file`); dryRun=true only reports |
| POST | `/admin/import/coupons` | موظف: offers | Import coupons (multipart field `file`); dryRun=true only reports |
| POST | `/admin/import/delivery-zones` | موظف: settings | Import delivery-zones (multipart field `file`); dryRun=true only reports |

### فحص السيرفر

| Method | المسار | مين | الوصف |
|---|---|---|---|
| GET | `/health/live` | أي حد | Process is up |
| GET | `/health/ready` | أي حد | Database and Redis are reachable |

## 9. التفاصيل

### المتجر (عام)

#### `GET /categories`

Active categories  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  data: {
    id: string
    name: string
    imageUrl: string | null
    sortOrder: number
  }[]
}
```

#### `GET /products`

Catalogue list with filters  
**مين:** أي حد · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `category?` string، `tags?` string، `weights?` string، `minPrice?` integer / null، `maxPrice?` integer / null، `sort?` "default" / "priceAsc" / "priceDesc" / "inStock" (افتراضي default)

Response:
```ts
{
  data: {
    id: string<uuid>
    slug: string
    name: string
    categoryId: string
    group: "eastern" | "western"
    unit: string
    priceMinor: number
    imageUrl: string
    description: string
    rating: number | null
    reviewsCount: number
    tags: string[]
    sizes: {
      id: string<uuid>
      code: string
      name: string
      note: string | null
      priceMinor: number
    }[]
    weights: {
      id: string<uuid>
      label: string
      multiplier: number | null
    }[]
    addons: {
      id: string<uuid>
      code: string
      name: string
      priceMinor: number
    }[]
    availability: "in_stock" | "low_stock" | "out_of_stock"
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /products/{slug}`

Product detail  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: number
  imageUrl: string
  description: string
  rating: number | null
  reviewsCount: number
  tags: string[]
  sizes: {
    id: string<uuid>
    code: string
    name: string
    note: string | null
    priceMinor: number
  }[]
  weights: {
    id: string<uuid>
    label: string
    multiplier: number | null
  }[]
  addons: {
    id: string<uuid>
    code: string
    name: string
    priceMinor: number
  }[]
  availability: "in_stock" | "low_stock" | "out_of_stock"
  images: string[]
  seo: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
}
```

#### `GET /seo/sitemap`

Slugs and last-modified dates for sitemap.xml  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  products: {
    slug: string
    updatedAt: string | null
  }[]
  categories: {
    id: string
    updatedAt: string | null
  }[]
}
```

#### `GET /branches`

Branches  
**مين:** أي حد · **الرد:** 200

Query: `city?` "cairo" / "giza"

Response:
```ts
{
  data: {
    id: string<uuid>
    slug: string
    name: string
    city: "cairo" | "giza"
    address: string
    hours: string
    phone: string
    lat: number | null
    lng: number | null
    mapUrl: string | null
    imageUrl: string | null
  }[]
}
```

#### `GET /delivery-zones`

Active delivery zones with cost  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    city: string
    district: string
    deliveryCostMinor: number
  }[]
}
```

#### `GET /hero-slides`

Active slides in order  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    imageUrl: string
    alt: string
    titleLine1: string
    titleLine2: string | null
    subLine1: string | null
    subLine2: string | null
    label: string | null
    ctaText: string | null
    linkKind: "products" | "offers" | "branches" | "product"
    linkProductId: string<uuid> | null
    linkProductSlug: string | null
  }[]
}
```

#### `GET /site-config`

Public settings subset  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  storeName: string
  currencyLabel: string
  currencyCode: string
  payments: {
    cod: boolean
    card: boolean
    wallet: boolean
  }
  acceptOrders: boolean
  maintenanceMode: boolean
  minOrderAmountMinor: integer
  freeDeliveryAboveMinor: integer
  contact: {
    phone: string
    whatsapp: string
    email: string<email>
    web: string
    address: string
    mapUrl: "" | string<uri>
    workingHours: string
    facebook: "" | string<uri>
    instagram: "" | string<uri>
    twitter: "" | string<uri>
    tiktok: "" | string<uri>
  }
  seo: {
    metaTitle: string
    metaDescription: string
    keywords: string
    canonicalUrl: "" | string<uri>
    robots: "index, follow" | "noindex, nofollow"
    googleAnalyticsId: string
    metaPixelId: string
    geo: {
      brandSummary: string
      serviceAreas: string
      entityFacts: string
      allowAiCrawlers: boolean
      llmsTxtEnabled: boolean
    }
    aeo: {
      schemaEnabled: boolean
      schemaType: "Bakery" | "FoodEstablishment" | "Store"
      faqs: {
        id: string
        question: string
        answer: string
      }[]
    }
  }
  deliveryZones: {
    id: string<uuid>
    city: string
    district: string
    deliveryCostMinor: number
  }[]
}
```

#### `GET /offers`

Public active coupons  
**مين:** أي حد · **الرد:** 200

Response:
```ts
{
  data: {
    code: string
    title: string
    description: string | null
    type: "percent" | "fixed"
    value: number
    minOrderMinor: number
    expiresOn: string
    imageUrl: string | null
  }[]
}
```

#### `POST /contact`

Send a contact message (CAPTCHA)  
**مين:** أي حد · **الرد:** 202 · **الحد:** 3 كل 1 ساعة

Body:
```ts
{
  name: string
  phone: string
  message: string
  captchaToken?: string | null
}
```

### السلة والطلب والتتبع

#### `POST /cart/quote`

Server pricing for a cart  
**مين:** أي حد (أو عميل داخل) · **الرد:** 200 · **الحد:** 60 كل 1 دقيقة

Body:
```ts
{
  items: {
    productId: string<uuid>
    sizeId?: string<uuid> | null
    weightId?: string<uuid> | null
    addonIds?: string<uuid>[]
    qty: integer
  }[]
  couponCode?: string | null
  zoneId?: string<uuid> | null
}
```

Response:
```ts
{
  lines: {
    productId: string<uuid>
    name: string
    variantLabel: string
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
    availability: "in_stock" | "low_stock" | "out_of_stock"
  }[]
  coupon: {
    code: string
    applied: boolean
    discountMinor: number
  } | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
    freeDeliveryApplied: boolean
  }
  problems: {
    code: string
    messageAr: string
    line?: number
    params?: { [key]: string | number }
  }[]
  canCheckout: boolean
}
```

#### `POST /orders`

Place an order (Idempotency-Key required)  
**مين:** أي حد (أو عميل داخل) · **الرد:** 201 · **Idempotency-Key** · **الحد:** 5 كل 10 دقيقة لكل رقم

Body:
```ts
{
  customer: {
    name: string
    phone: string
    email?: "" | string<email> | null
  }
  delivery: {
    zoneId: string<uuid>
    address: string
    branchId: string<uuid>
    slot: "asap" | "12-15" | "15-18" | "18-21"
  }
  notes?: string | null
  paymentMethod: "cod" | "card" | "wallet"
  items: {
    productId: string<uuid>
    sizeId?: string<uuid> | null
    weightId?: string<uuid> | null
    addonIds?: string<uuid>[]
    qty: integer
  }[]
  couponCode?: string | null
  captchaToken?: string | null
}
```

Response:
```ts
{
  orderNumber: string
  status: string
  paymentStatus: string
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  trackingToken: string
  createdAt: string | null
}
```

#### `GET /orders/track/{token}`

Track an order by its token  
**مين:** أي حد · **الرد:** 200 · **الحد:** 60 كل 10 دقيقة

Response:
```ts
{
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  createdAt: string | null
  timeline: {
    status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    at: string | null
  }[]
  items: {
    name: string
    imageUrl: string
    variantLabel: string
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
}
```

#### `POST /orders/track`

Track by order number and last four phone digits  
**مين:** أي حد · **الرد:** 200 · **الحد:** 10 كل 10 دقيقة

Body:
```ts
{
  orderNumber: string
  phoneLast4: string
}
```

Response:
```ts
{
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  createdAt: string | null
  timeline: {
    status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    at: string | null
  }[]
  items: {
    name: string
    imageUrl: string
    variantLabel: string
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
}
```

### دخول العميل وحسابه

#### `POST /auth/register`

Start registration; sends a code (always 202)  
**مين:** أي حد · **الرد:** 202

Body:
```ts
{
  name: string
  phone: string
  email?: "" | string<email> | null
  password: string
}
```

#### `POST /auth/register/verify`

Verify the code, activate and sign in  
**مين:** أي حد · **الرد:** 200 · **الحد:** 10 كل 15 دقيقة لكل رقم

Body:
```ts
{
  phone: string
  code: string
}
```

Response:
```ts
{
  accessToken: string
  expiresIn: number
  refreshToken?: string
}
```

#### `POST /auth/login`

Phone and password  
**مين:** أي حد · **الرد:** 200 · **الحد:** 20 كل 15 دقيقة · **الحد:** 10 كل 15 دقيقة لكل رقم

Body:
```ts
{
  phone: string
  password: string
}
```

Response:
```ts
{
  accessToken: string
  expiresIn: number
  refreshToken?: string
}
```

#### `POST /auth/password/forgot`

Send a reset code (always 202)  
**مين:** أي حد · **الرد:** 202

Body:
```ts
{
  phone: string
}
```

#### `POST /auth/password/reset`

Code and new password; ends every session  
**مين:** أي حد · **الرد:** 204 · **الحد:** 10 كل 15 دقيقة لكل رقم

Body:
```ts
{
  phone: string
  code: string
  password: string
}
```

#### `POST /auth/refresh`

Rotate the refresh token  
**مين:** cookie أو refreshToken · **الرد:** 200

Body:
```ts
{
  refreshToken?: string
}
```

Response:
```ts
{
  accessToken: string
  expiresIn: number
  refreshToken?: string
}
```

#### `POST /auth/logout`

Revoke the current session  
**مين:** عميل · **الرد:** 204

#### `GET /me`

Profile  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  name: string
  phone: string
  email: string | null
}
```

#### `PATCH /me`

Update name or email  
**مين:** عميل · **الرد:** 200

Body:
```ts
{
  name?: string
  email?: "" | string<email> | null
}
```

Response:
```ts
{
  name: string
  phone: string
  email: string | null
}
```

#### `POST /me/phone`

Change phone: without a code sends one, with it applies the change  
**مين:** عميل · **الرد:** 200

Body:
```ts
{
  phone: string
  code?: string
}
```

Response:
```ts
{
  name: string
  phone: string
  email: string | null
  codeSent: boolean
}
```

#### `DELETE /me`

Delete the account and anonymise its data  
**مين:** عميل · **الرد:** 204

#### `GET /me/addresses`

Saved addresses  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    label: string
    zoneId: string<uuid>
    governorate: string
    area: string
    details: string
    isDefault: boolean
  }[]
}
```

#### `POST /me/addresses`

Add an address  
**مين:** عميل · **الرد:** 201

Body:
```ts
{
  label: string
  zoneId: string<uuid>
  details: string
}
```

Response:
```ts
{
  data: {
    id: string<uuid>
    label: string
    zoneId: string<uuid>
    governorate: string
    area: string
    details: string
    isDefault: boolean
  }[]
}
```

#### `PATCH /me/addresses/{id}`

Edit an address  
**مين:** عميل · **الرد:** 200

Body:
```ts
{
  label?: string
  zoneId?: string<uuid>
  details?: string
}
```

Response:
```ts
{
  data: {
    id: string<uuid>
    label: string
    zoneId: string<uuid>
    governorate: string
    area: string
    details: string
    isDefault: boolean
  }[]
}
```

#### `DELETE /me/addresses/{id}`

Delete an address  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    label: string
    zoneId: string<uuid>
    governorate: string
    area: string
    details: string
    isDefault: boolean
  }[]
}
```

#### `POST /me/addresses/{id}/default`

Make an address the default  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    label: string
    zoneId: string<uuid>
    governorate: string
    area: string
    details: string
    isDefault: boolean
  }[]
}
```

#### `GET /me/favorites`

Favourite products  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    slug: string
    name: string
    categoryId: string
    group: "eastern" | "western"
    unit: string
    priceMinor: number
    imageUrl: string
    description: string
    rating: number | null
    reviewsCount: number
    tags: string[]
    sizes: {
      id: string<uuid>
      code: string
      name: string
      note: string | null
      priceMinor: number
    }[]
    weights: {
      id: string<uuid>
      label: string
      multiplier: number | null
    }[]
    addons: {
      id: string<uuid>
      code: string
      name: string
      priceMinor: number
    }[]
    availability: "in_stock" | "low_stock" | "out_of_stock"
  }[]
}
```

#### `PUT /me/favorites/{productId}`

Add a favourite (idempotent)  
**مين:** عميل · **الرد:** 204

#### `DELETE /me/favorites/{productId}`

Remove a favourite  
**مين:** عميل · **الرد:** 204

#### `GET /me/orders`

My orders, newest first  
**مين:** عميل · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)

Response:
```ts
{
  data: {
    orderNumber: string
    status: string
    paymentStatus: string
    paymentMethod: string
    createdAt: string | null
    totals: {
      subtotalMinor: number
      discountMinor: number
      deliveryMinor: number
      taxMinor: number
      totalMinor: number
    }
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /me/orders/{orderNumber}`

One of my orders  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  orderNumber: string
  status: string
  paymentStatus: string
  paymentMethod: string
  createdAt: string | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  governorate: string
  area: string
  address: string
  deliverySlot: string
  notes: string | null
  cancelReason: string | null
  branch: {
    name: string
    address: string
    phone: string
  }
  items: {
    productId: string<uuid>
    name: string
    imageUrl: string
    variantLabel: string
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  timeline: {
    status: string
    at: string | null
  }[]
}
```

#### `POST /me/orders/{orderNumber}/reorder`

Cart lines at current prices, and what could not be added  
**مين:** عميل · **الرد:** 200

Response:
```ts
{
  items: {
    productId: string<uuid>
    sizeId: string<uuid> | null
    weightId: string<uuid> | null
    addonIds: string<uuid>[]
    qty: number
    name: string
    variantLabel: string
    unitPriceMinor: number
  }[]
  skipped: {
    name: string
    reason: "PRODUCT_UNAVAILABLE" | "OPTION_INVALID" | "OUT_OF_STOCK"
    messageAr: string
  }[]
}
```

### دخول الموظفين

#### `POST /admin/auth/login`

Email and password; returns a token or an MFA challenge  
**مين:** أي حد · **الرد:** 200 · **الحد:** 20 كل 15 دقيقة

Body:
```ts
{
  email: string<email>
  password: string
}
```

Response:
```ts
{
  mfaRequired: boolean
  mfaToken?: string
  accessToken?: string
  expiresIn?: number
  mfaEnrollmentRequired?: boolean
}
```

#### `POST /admin/auth/mfa/verify`

Complete sign-in with a TOTP or recovery code  
**مين:** mfaToken · **الرد:** 200 · **الحد:** 20 كل 15 دقيقة

Body:
```ts
{
  mfaToken: string
  code: string
}
```

Response:
```ts
{
  accessToken: string
  expiresIn: number
}
```

#### `POST /admin/auth/refresh`

Rotate the refresh token  
**مين:** cookie · **الرد:** 200

Response:
```ts
{
  accessToken: string
  expiresIn: number
}
```

#### `POST /admin/auth/mfa/enroll`

Start TOTP enrolment  
**مين:** أي موظف · **الرد:** 200

Response:
```ts
{
  secret: string
  otpauthUri: string
}
```

#### `POST /admin/auth/mfa/confirm`

Confirm TOTP enrolment  
**مين:** أي موظف · **الرد:** 200

Body:
```ts
{
  code: string
}
```

Response:
```ts
{
  recoveryCodes?: string[]
}
```

#### `POST /admin/auth/password`

Change own password  
**مين:** أي موظف · **الرد:** 200 · **الحد:** 20 كل 15 دقيقة

Body:
```ts
{
  currentPassword: string
  newPassword: string
}
```

Response:
```ts
{
  accessToken: string
  expiresIn: number
}
```

#### `POST /admin/auth/password/forgot`

Email a reset link (always 202)  
**مين:** أي حد · **الرد:** 202 · **الحد:** 20 كل 15 دقيقة

Body:
```ts
{
  email: string<email>
}
```

#### `POST /admin/auth/password/reset`

Set a password with a link token  
**مين:** أي حد · **الرد:** 204 · **الحد:** 20 كل 15 دقيقة

Body:
```ts
{
  token: string
  newPassword: string
}
```

#### `POST /admin/auth/logout`

Revoke the current session  
**مين:** أي موظف · **الرد:** 204

#### `GET /admin/auth/me`

User, role, branch and permissions  
**مين:** أي موظف · **الرد:** 200

Response:
```ts
{
  user: {
    id: string<uuid>
    name: string
    email: string
    role: "gm" | "branch" | "orders" | "content"
    branchId: string<uuid> | null
  }
  permissions: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[]
  mfaEnabled: boolean
}
```

#### `GET /admin/auth/sessions`

Own active sessions  
**مين:** أي موظف · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    ip: string | null
    userAgent: string | null
    lastUsedAt: string
    current: boolean
  }[]
}
```

#### `DELETE /admin/auth/sessions/{id}`

Revoke one of your sessions  
**مين:** أي موظف · **الرد:** 204

### الإدارة: الطلبات

#### `GET /admin/orders`

List orders with status counts  
**مين:** موظف: orders · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `status?` "new" / "confirmed" / "preparing" / "delivering" / "done" / "cancelled"، `branchId?` string<uuid>، `paymentMethod?` "cod" / "card" / "wallet"، `source?` "website" / "app" / "phone"، `from?` string<date>، `to?` string<date>، `archived?` "exclude" / "include" / "only" (افتراضي exclude)، `sort?` "createdAt" / "-createdAt" / "totalMinor" / "-totalMinor" (افتراضي -createdAt)

Response:
```ts
{
  data: {
    id: string<uuid>
    orderNumber: string
    status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    paymentMethod: "cod" | "card" | "wallet"
    paymentStatus: string
    source: "website" | "app" | "phone"
    customerName: string
    phone: string
    branchId: string<uuid>
    totalMinor: number
    createdAt: string | null
    archivedAt: string | null
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  statusCounts: { [key]: number }
}
```

#### `GET /admin/orders/summary`

Counts per status and newest order time  
**مين:** موظف: orders · **الرد:** 200

Response:
```ts
{
  statusCounts: { [key]: number }
  newestOrderAt: string | null
}
```

#### `GET /admin/orders/{id}`

Order detail  
**مين:** موظف: orders · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  paymentMethod: "cod" | "card" | "wallet"
  paymentStatus: string
  source: "website" | "app" | "phone"
  customerName: string
  phone: string
  branchId: string<uuid>
  totalMinor: number
  createdAt: string | null
  archivedAt: string | null
  version: number
  paymentMethodLabel: string
  email: string | null
  customerId: string<uuid>
  zoneId: string<uuid>
  governorate: string
  area: string
  address: string
  deliverySlot: string
  notes: string | null
  cancelReason: string | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  branch: {
    id: string<uuid>
    name: string
    address: string
    phone: string
  }
  items: {
    productId: string<uuid>
    name: string
    imageUrl: string
    variantLabel: string
    addons: {
      id: string<uuid>
      name: string
      priceMinor: number
    }[]
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  history: {
    from: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled" | "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    to: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    actorType: string
    actorId: string<uuid> | null
    actorName: string | null
    note: string | null
    createdAt: string | null
  }[]
  allowedTransitions: ("new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled")[]
}
```

#### `POST /admin/orders`

Take a phone order (Idempotency-Key required)  
**مين:** موظف: orders · **الرد:** 201 · **Idempotency-Key**

Body:
```ts
{
  customer: {
    name: string
    phone: string
    email?: "" | string<email> | null
  }
  delivery: {
    zoneId: string<uuid>
    address: string
    branchId: string<uuid>
    slot: "asap" | "12-15" | "15-18" | "18-21"
  }
  notes?: string | null
  paymentMethod: "cod" | "card" | "wallet"
  items: {
    productId: string<uuid>
    sizeId?: string<uuid> | null
    weightId?: string<uuid> | null
    addonIds?: string<uuid>[]
    qty: integer
  }[]
  couponCode?: string | null
  captchaToken?: string | null
}
```

Response:
```ts
{
  orderNumber: string
  status: string
  paymentStatus: string
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  trackingToken: string
  createdAt: string | null
  id: string<uuid>
}
```

#### `PATCH /admin/orders/{id}`

Edit delivery details while new or confirmed  
**مين:** موظف: orders · **الرد:** 200 · **If-Match**

Body:
```ts
{
  zoneId?: string<uuid>
  address?: string
  branchId?: string<uuid>
  slot?: "asap" | "12-15" | "15-18" | "18-21"
  notes?: string | null
}
```

Response:
```ts
{
  id: string<uuid>
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  paymentMethod: "cod" | "card" | "wallet"
  paymentStatus: string
  source: "website" | "app" | "phone"
  customerName: string
  phone: string
  branchId: string<uuid>
  totalMinor: number
  createdAt: string | null
  archivedAt: string | null
  version: number
  paymentMethodLabel: string
  email: string | null
  customerId: string<uuid>
  zoneId: string<uuid>
  governorate: string
  area: string
  address: string
  deliverySlot: string
  notes: string | null
  cancelReason: string | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  branch: {
    id: string<uuid>
    name: string
    address: string
    phone: string
  }
  items: {
    productId: string<uuid>
    name: string
    imageUrl: string
    variantLabel: string
    addons: {
      id: string<uuid>
      name: string
      priceMinor: number
    }[]
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  history: {
    from: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled" | "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    to: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    actorType: string
    actorId: string<uuid> | null
    actorName: string | null
    note: string | null
    createdAt: string | null
  }[]
  allowedTransitions: ("new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled")[]
}
```

#### `POST /admin/orders/{id}/status`

Change order status  
**مين:** موظف: orders · **الرد:** 200 · **If-Match**

Body:
```ts
{
  to: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  note?: string
}
```

Response:
```ts
{
  id: string<uuid>
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  paymentMethod: "cod" | "card" | "wallet"
  paymentStatus: string
  source: "website" | "app" | "phone"
  customerName: string
  phone: string
  branchId: string<uuid>
  totalMinor: number
  createdAt: string | null
  archivedAt: string | null
  version: number
  paymentMethodLabel: string
  email: string | null
  customerId: string<uuid>
  zoneId: string<uuid>
  governorate: string
  area: string
  address: string
  deliverySlot: string
  notes: string | null
  cancelReason: string | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  branch: {
    id: string<uuid>
    name: string
    address: string
    phone: string
  }
  items: {
    productId: string<uuid>
    name: string
    imageUrl: string
    variantLabel: string
    addons: {
      id: string<uuid>
      name: string
      priceMinor: number
    }[]
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  history: {
    from: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled" | "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    to: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    actorType: string
    actorId: string<uuid> | null
    actorName: string | null
    note: string | null
    createdAt: string | null
  }[]
  allowedTransitions: ("new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled")[]
}
```

#### `POST /admin/orders/{id}/archive`

Archive an order  
**مين:** مدير عام · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  paymentMethod: "cod" | "card" | "wallet"
  paymentStatus: string
  source: "website" | "app" | "phone"
  customerName: string
  phone: string
  branchId: string<uuid>
  totalMinor: number
  createdAt: string | null
  archivedAt: string | null
  version: number
  paymentMethodLabel: string
  email: string | null
  customerId: string<uuid>
  zoneId: string<uuid>
  governorate: string
  area: string
  address: string
  deliverySlot: string
  notes: string | null
  cancelReason: string | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  branch: {
    id: string<uuid>
    name: string
    address: string
    phone: string
  }
  items: {
    productId: string<uuid>
    name: string
    imageUrl: string
    variantLabel: string
    addons: {
      id: string<uuid>
      name: string
      priceMinor: number
    }[]
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  history: {
    from: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled" | "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    to: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    actorType: string
    actorId: string<uuid> | null
    actorName: string | null
    note: string | null
    createdAt: string | null
  }[]
  allowedTransitions: ("new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled")[]
}
```

#### `POST /admin/orders/{id}/restore`

Restore an order  
**مين:** مدير عام · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  orderNumber: string
  status: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
  paymentMethod: "cod" | "card" | "wallet"
  paymentStatus: string
  source: "website" | "app" | "phone"
  customerName: string
  phone: string
  branchId: string<uuid>
  totalMinor: number
  createdAt: string | null
  archivedAt: string | null
  version: number
  paymentMethodLabel: string
  email: string | null
  customerId: string<uuid>
  zoneId: string<uuid>
  governorate: string
  area: string
  address: string
  deliverySlot: string
  notes: string | null
  cancelReason: string | null
  totals: {
    subtotalMinor: number
    discountMinor: number
    deliveryMinor: number
    taxMinor: number
    totalMinor: number
  }
  branch: {
    id: string<uuid>
    name: string
    address: string
    phone: string
  }
  items: {
    productId: string<uuid>
    name: string
    imageUrl: string
    variantLabel: string
    addons: {
      id: string<uuid>
      name: string
      priceMinor: number
    }[]
    unitPriceMinor: number
    qty: number
    lineTotalMinor: number
  }[]
  history: {
    from: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled" | "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    to: "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled"
    actorType: string
    actorId: string<uuid> | null
    actorName: string | null
    note: string | null
    createdAt: string | null
  }[]
  allowedTransitions: ("new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled")[]
}
```

### الإدارة: المنتجات والمخزون

#### `GET /admin/products`

List products including hidden ones  
**مين:** موظف: products · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `category?` string، `archived?` "exclude" / "include" / "only" (افتراضي exclude)، `sort?` "name" / "-name" / "createdAt" / "-createdAt" / "priceMinor" / "-priceMinor" (افتراضي name)

Response:
```ts
{
  data: {
    id: string<uuid>
    slug: string
    name: string
    categoryId: string
    group: "eastern" | "western"
    unit: string
    priceMinor: number
    imageUrl: string
    description: string
    rating: number | null
    reviewsCount: number
    tags: string[]
    sizes: {
      id: string<uuid>
      code: string
      name: string
      note: string | null
      priceMinor: number
    }[]
    weights: {
      id: string<uuid>
      label: string
      multiplier: number | null
    }[]
    addons: {
      id: string<uuid>
      code: string
      name: string
      priceMinor: number
      isActive: boolean
    }[]
    images: string[]
    seo: {
      metaTitle?: string
      metaDescription?: string
      keywords?: string
      slug?: string
      canonicalUrl?: "" | string<uri>
      ogImage?: string
      aiSummary?: string
      faqQuestion?: string
      faqAnswer?: string
    }
    sku: string
    stock: number | null
    minStock: number | null
    visibleWeb: boolean
    visibleApp: boolean
    archivedAt: string | null
    version: number
    createdAt: string | null
    updatedAt: string | null
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/products/{id}`

Product detail  
**مين:** موظف: products · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: number
  imageUrl: string
  description: string
  rating: number | null
  reviewsCount: number
  tags: string[]
  sizes: {
    id: string<uuid>
    code: string
    name: string
    note: string | null
    priceMinor: number
  }[]
  weights: {
    id: string<uuid>
    label: string
    multiplier: number | null
  }[]
  addons: {
    id: string<uuid>
    code: string
    name: string
    priceMinor: number
    isActive: boolean
  }[]
  images: string[]
  seo: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sku: string
  stock: number | null
  minStock: number | null
  visibleWeb: boolean
  visibleApp: boolean
  archivedAt: string | null
  version: number
  createdAt: string | null
  updatedAt: string | null
}
```

#### `POST /admin/products`

Create a product  
**مين:** موظف: products · **الرد:** 201

Body:
```ts
{
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: integer
  imageUrl: string
  images: string[]
  description: string
  rating?: number
  reviewsCount?: integer
  tags?: string[]
  sku: string
  minStock?: number
  visibleWeb?: boolean
  visibleApp?: boolean
  seo?: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sizes?: {
    code: string
    name: string
    note?: string | null
    priceMinor: integer
  }[]
  weights?: {
    label: string
    multiplier: number
  }[]
  addons?: {
    code: string
    name: string
    priceMinor: integer
    isActive?: boolean
  }[]
}
```

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: number
  imageUrl: string
  description: string
  rating: number | null
  reviewsCount: number
  tags: string[]
  sizes: {
    id: string<uuid>
    code: string
    name: string
    note: string | null
    priceMinor: number
  }[]
  weights: {
    id: string<uuid>
    label: string
    multiplier: number | null
  }[]
  addons: {
    id: string<uuid>
    code: string
    name: string
    priceMinor: number
    isActive: boolean
  }[]
  images: string[]
  seo: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sku: string
  stock: number | null
  minStock: number | null
  visibleWeb: boolean
  visibleApp: boolean
  archivedAt: string | null
  version: number
  createdAt: string | null
  updatedAt: string | null
}
```

#### `PATCH /admin/products/{id}`

Update a product (not stock)  
**مين:** موظف: products · **الرد:** 200 · **If-Match**

Body:
```ts
{
  slug?: string
  name?: string
  categoryId?: string
  group?: "eastern" | "western"
  unit?: string
  priceMinor?: integer
  imageUrl?: string
  images?: string[]
  description?: string
  rating?: number
  reviewsCount?: integer
  tags?: string[]
  sku?: string
  minStock?: number
  visibleWeb?: boolean
  visibleApp?: boolean
  seo?: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sizes?: {
    code: string
    name: string
    note?: string | null
    priceMinor: integer
  }[]
  weights?: {
    label: string
    multiplier: number
  }[]
  addons?: {
    code: string
    name: string
    priceMinor: integer
    isActive?: boolean
  }[]
}
```

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: number
  imageUrl: string
  description: string
  rating: number | null
  reviewsCount: number
  tags: string[]
  sizes: {
    id: string<uuid>
    code: string
    name: string
    note: string | null
    priceMinor: number
  }[]
  weights: {
    id: string<uuid>
    label: string
    multiplier: number | null
  }[]
  addons: {
    id: string<uuid>
    code: string
    name: string
    priceMinor: number
    isActive: boolean
  }[]
  images: string[]
  seo: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sku: string
  stock: number | null
  minStock: number | null
  visibleWeb: boolean
  visibleApp: boolean
  archivedAt: string | null
  version: number
  createdAt: string | null
  updatedAt: string | null
}
```

#### `POST /admin/products/{id}/archive`

Archive a product  
**مين:** موظف: products · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: number
  imageUrl: string
  description: string
  rating: number | null
  reviewsCount: number
  tags: string[]
  sizes: {
    id: string<uuid>
    code: string
    name: string
    note: string | null
    priceMinor: number
  }[]
  weights: {
    id: string<uuid>
    label: string
    multiplier: number | null
  }[]
  addons: {
    id: string<uuid>
    code: string
    name: string
    priceMinor: number
    isActive: boolean
  }[]
  images: string[]
  seo: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sku: string
  stock: number | null
  minStock: number | null
  visibleWeb: boolean
  visibleApp: boolean
  archivedAt: string | null
  version: number
  createdAt: string | null
  updatedAt: string | null
}
```

#### `POST /admin/products/{id}/restore`

Restore a product  
**مين:** موظف: products · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  categoryId: string
  group: "eastern" | "western"
  unit: string
  priceMinor: number
  imageUrl: string
  description: string
  rating: number | null
  reviewsCount: number
  tags: string[]
  sizes: {
    id: string<uuid>
    code: string
    name: string
    note: string | null
    priceMinor: number
  }[]
  weights: {
    id: string<uuid>
    label: string
    multiplier: number | null
  }[]
  addons: {
    id: string<uuid>
    code: string
    name: string
    priceMinor: number
    isActive: boolean
  }[]
  images: string[]
  seo: {
    metaTitle?: string
    metaDescription?: string
    keywords?: string
    slug?: string
    canonicalUrl?: "" | string<uri>
    ogImage?: string
    aiSummary?: string
    faqQuestion?: string
    faqAnswer?: string
  }
  sku: string
  stock: number | null
  minStock: number | null
  visibleWeb: boolean
  visibleApp: boolean
  archivedAt: string | null
  version: number
  createdAt: string | null
  updatedAt: string | null
}
```

#### `POST /admin/media`

Upload an image (multipart field `file`, up to 5 MB)  
**مين:** موظف: products / branches / offers / hero · **الرد:** 201 · **multipart:** حقل `file` لحد 5MB

Response:
```ts
{
  id: string<uuid>
  url: string
  width: number
  height: number
  bytes: number
}
```

#### `GET /admin/inventory`

Stock per product  
**مين:** موظف: inventory · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `category?` string، `status?` "in" / "low" / "out"، `sort?` "name" / "-name" / "stock" / "-stock" (افتراضي name)

Response:
```ts
{
  data: {
    id: string<uuid>
    name: string
    sku: string
    categoryId: string
    unit: string
    stock: number | null
    minStock: number | null
    status: "in" | "low" | "out"
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/inventory/alerts`

Products at or under their minimum  
**مين:** موظف: inventory · **الرد:** 200

Response:
```ts
{
  data: {
    id: string<uuid>
    name: string
    sku: string
    categoryId: string
    unit: string
    stock: number | null
    minStock: number | null
    status: "in" | "low" | "out"
  }[]
}
```

#### `GET /admin/inventory/movements`

Stock ledger  
**مين:** موظف: inventory · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `productId?` string<uuid>، `reason?` "order" / "order_cancel" / "manual_adjust" / "import" / "correction"، `actorId?` string<uuid>، `from?` string<date>، `to?` string<date>

Response:
```ts
{
  data: {
    id: string<uuid>
    productId: string<uuid>
    productName: string
    delta: number | null
    stockAfter: number | null
    reason: string
    orderId: string<uuid> | null
    actorId: string<uuid> | null
    actorName: string | null
    note: string | null
    createdAt: string | null
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `POST /admin/inventory/{productId}/adjustments`

Adjust stock by delta or set it, with a note  
**مين:** موظف: inventory · **الرد:** 200

Body:
```ts
{
  delta?: number
  setTo?: number
  note: string
}
```

Response:
```ts
{
  id: string<uuid>
  name: string
  sku: string
  categoryId: string
  unit: string
  stock: number | null
  minStock: number | null
  status: "in" | "low" | "out"
}
```

### الإدارة: الفروع ومناطق التوصيل

#### `GET /admin/branches`

List branches with order counts  
**مين:** موظف: branches · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `city?` "cairo" / "giza"، `archived?` "exclude" / "include" / "only" (افتراضي exclude)، `sort?` "name" / "-name" / "createdAt" / "-createdAt" (افتراضي name)، `from?` string<date>، `to?` string<date>

Response:
```ts
{
  data: {
    id: string<uuid>
    slug: string
    name: string
    city: "cairo" | "giza"
    address: string
    hours: string
    phone: string
    lat: number | null
    lng: number | null
    mapUrl: string | null
    imageUrl: string | null
    archivedAt: string | null
    version: number
    orderCount: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/branches/{id}`

Branch detail  
**مين:** موظف: branches · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  city: "cairo" | "giza"
  address: string
  hours: string
  phone: string
  lat: number | null
  lng: number | null
  mapUrl: string | null
  imageUrl: string | null
  archivedAt: string | null
  version: number
}
```

#### `POST /admin/branches`

Create a branch  
**مين:** موظف: branches · **الرد:** 201

Body:
```ts
{
  slug: string
  name: string
  city: "cairo" | "giza"
  address: string
  hours: string
  phone: string
  lat: number
  lng: number
  mapUrl?: string<uri> | null
  imageUrl?: string | null
}
```

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  city: "cairo" | "giza"
  address: string
  hours: string
  phone: string
  lat: number | null
  lng: number | null
  mapUrl: string | null
  imageUrl: string | null
  archivedAt: string | null
  version: number
}
```

#### `PATCH /admin/branches/{id}`

Update a branch  
**مين:** موظف: branches · **الرد:** 200 · **If-Match**

Body:
```ts
{
  slug?: string
  name?: string
  city?: "cairo" | "giza"
  address?: string
  hours?: string
  phone?: string
  lat?: number
  lng?: number
  mapUrl?: string<uri> | null
  imageUrl?: string | null
}
```

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  city: "cairo" | "giza"
  address: string
  hours: string
  phone: string
  lat: number | null
  lng: number | null
  mapUrl: string | null
  imageUrl: string | null
  archivedAt: string | null
  version: number
}
```

#### `POST /admin/branches/{id}/archive`

Archive a branch  
**مين:** موظف: branches · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  city: "cairo" | "giza"
  address: string
  hours: string
  phone: string
  lat: number | null
  lng: number | null
  mapUrl: string | null
  imageUrl: string | null
  archivedAt: string | null
  version: number
}
```

#### `POST /admin/branches/{id}/restore`

Restore a branch  
**مين:** موظف: branches · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  slug: string
  name: string
  city: "cairo" | "giza"
  address: string
  hours: string
  phone: string
  lat: number | null
  lng: number | null
  mapUrl: string | null
  imageUrl: string | null
  archivedAt: string | null
  version: number
}
```

#### `GET /admin/delivery-zones`

List delivery zones  
**مين:** موظف: settings · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)

Response:
```ts
{
  data: {
    id: string<uuid>
    city: string
    district: string
    deliveryCostMinor: number
    isActive: boolean
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `POST /admin/delivery-zones`

Create a delivery zone  
**مين:** موظف: settings · **الرد:** 201

Body:
```ts
{
  city: string
  district: string
  deliveryCostMinor: integer
  isActive?: boolean
}
```

Response:
```ts
{
  id: string<uuid>
  city: string
  district: string
  deliveryCostMinor: number
  isActive: boolean
  version: number
}
```

#### `PATCH /admin/delivery-zones/{id}`

Update or deactivate a delivery zone  
**مين:** موظف: settings · **الرد:** 200 · **If-Match**

Body:
```ts
{
  city?: string
  district?: string
  deliveryCostMinor?: integer
  isActive?: boolean
}
```

Response:
```ts
{
  id: string<uuid>
  city: string
  district: string
  deliveryCostMinor: number
  isActive: boolean
  version: number
}
```

#### `DELETE /admin/delivery-zones/{id}`

Delete an unused delivery zone  
**مين:** موظف: settings · **الرد:** 204 · **If-Match**

### الإدارة: العروض والسلايدر

#### `GET /admin/hero-slides`

List slides; the ETag is needed to reorder them  
**مين:** موظف: hero · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)

Response:
```ts
{
  data: {
    id: string<uuid>
    imageUrl: string
    alt: string
    titleLine1: string
    titleLine2: string | null
    subLine1: string | null
    subLine2: string | null
    label: string | null
    ctaText: string | null
    linkKind: "products" | "offers" | "branches" | "product"
    linkProductId: string<uuid> | null
    isActive: boolean
    sortOrder: number
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `PUT /admin/hero-slides/order`

Reorder all slides  
**مين:** موظف: hero · **الرد:** 204 · **If-Match**

Body:
```ts
{
  ids: string<uuid>[]
}
```

#### `POST /admin/hero-slides`

Create a slide  
**مين:** موظف: hero · **الرد:** 201

Body:
```ts
{
  imageUrl: string
  alt: string
  titleLine1: string
  titleLine2?: string | null
  subLine1?: string | null
  subLine2?: string | null
  label?: string | null
  ctaText?: string | null
  linkKind: "products" | "offers" | "branches" | "product"
  linkProductId?: string<uuid> | null
  isActive?: boolean
}
```

Response:
```ts
{
  id: string<uuid>
  imageUrl: string
  alt: string
  titleLine1: string
  titleLine2: string | null
  subLine1: string | null
  subLine2: string | null
  label: string | null
  ctaText: string | null
  linkKind: "products" | "offers" | "branches" | "product"
  linkProductId: string<uuid> | null
  isActive: boolean
  sortOrder: number
  version: number
}
```

#### `PATCH /admin/hero-slides/{id}`

Update, activate or deactivate a slide  
**مين:** موظف: hero · **الرد:** 200 · **If-Match**

Body:
```ts
{
  imageUrl?: string
  alt?: string
  titleLine1?: string
  titleLine2?: string | null
  subLine1?: string | null
  subLine2?: string | null
  label?: string | null
  ctaText?: string | null
  linkKind?: "products" | "offers" | "branches" | "product"
  linkProductId?: string<uuid> | null
  isActive?: boolean
}
```

Response:
```ts
{
  id: string<uuid>
  imageUrl: string
  alt: string
  titleLine1: string
  titleLine2: string | null
  subLine1: string | null
  subLine2: string | null
  label: string | null
  ctaText: string | null
  linkKind: "products" | "offers" | "branches" | "product"
  linkProductId: string<uuid> | null
  isActive: boolean
  sortOrder: number
  version: number
}
```

#### `DELETE /admin/hero-slides/{id}`

Delete a slide  
**مين:** موظف: hero · **الرد:** 204 · **If-Match**

#### `GET /admin/coupons`

List coupons  
**مين:** موظف: offers · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `status?` "active" / "expired" / "scheduled"، `type?` "percent" / "fixed"، `archived?` "exclude" / "include" / "only" (افتراضي exclude)، `sort?` "code" / "-code" / "expiresOn" / "-expiresOn" (افتراضي code)

Response:
```ts
{
  data: {
    code: string
    title: string
    description: string | null
    type: "percent" | "fixed"
    value: number
    minOrderMinor: number
    expiresOn: string
    imageUrl: string | null
    id: string<uuid>
    startsOn: string | null
    isPublic: boolean
    usageLimit: number | null
    perCustomerLimit: number | null
    archivedAt: string | null
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/coupons/{id}`

Coupon detail  
**مين:** موظف: offers · **الرد:** 200

Response:
```ts
{
  code: string
  title: string
  description: string | null
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  expiresOn: string
  imageUrl: string | null
  id: string<uuid>
  startsOn: string | null
  isPublic: boolean
  usageLimit: number | null
  perCustomerLimit: number | null
  archivedAt: string | null
  version: number
}
```

#### `POST /admin/coupons`

Create a coupon  
**مين:** موظف: offers · **الرد:** 201

Body:
```ts
{
  code: string
  title: string
  description?: string | null
  type: "percent" | "fixed"
  value: integer
  minOrderMinor?: integer
  startsOn?: string<date> | null
  expiresOn: string<date>
  isPublic?: boolean
  usageLimit?: integer | null
  perCustomerLimit?: integer | null
  imageUrl?: string | null
}
```

Response:
```ts
{
  code: string
  title: string
  description: string | null
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  expiresOn: string
  imageUrl: string | null
  id: string<uuid>
  startsOn: string | null
  isPublic: boolean
  usageLimit: number | null
  perCustomerLimit: number | null
  archivedAt: string | null
  version: number
}
```

#### `PATCH /admin/coupons/{id}`

Update a coupon  
**مين:** موظف: offers · **الرد:** 200 · **If-Match**

Body:
```ts
{
  code?: string
  title?: string
  description?: string | null
  type?: "percent" | "fixed"
  value?: integer
  minOrderMinor?: integer
  startsOn?: string<date> | null
  expiresOn?: string<date>
  isPublic?: boolean
  usageLimit?: integer | null
  perCustomerLimit?: integer | null
  imageUrl?: string | null
}
```

Response:
```ts
{
  code: string
  title: string
  description: string | null
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  expiresOn: string
  imageUrl: string | null
  id: string<uuid>
  startsOn: string | null
  isPublic: boolean
  usageLimit: number | null
  perCustomerLimit: number | null
  archivedAt: string | null
  version: number
}
```

#### `POST /admin/coupons/{id}/archive`

Archive a coupon  
**مين:** موظف: offers · **الرد:** 200

Response:
```ts
{
  code: string
  title: string
  description: string | null
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  expiresOn: string
  imageUrl: string | null
  id: string<uuid>
  startsOn: string | null
  isPublic: boolean
  usageLimit: number | null
  perCustomerLimit: number | null
  archivedAt: string | null
  version: number
}
```

#### `POST /admin/coupons/{id}/restore`

Restore a coupon  
**مين:** موظف: offers · **الرد:** 200

Response:
```ts
{
  code: string
  title: string
  description: string | null
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  expiresOn: string
  imageUrl: string | null
  id: string<uuid>
  startsOn: string | null
  isPublic: boolean
  usageLimit: number | null
  perCustomerLimit: number | null
  archivedAt: string | null
  version: number
}
```

### الإدارة: العملاء والرسائل

#### `GET /admin/customers`

Customers with order count and spend  
**مين:** موظف: customers · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `sort?` "name" / "-name" / "createdAt" / "-createdAt" / "spent" / "-spent" / "orders" / "-orders" (افتراضي -createdAt)

Response:
```ts
{
  data: {
    id: string<uuid>
    name: string
    phone: string
    email: string | null
    registered: boolean
    isBlocked: boolean
    ordersCount: number
    spentMinor: number
    createdAt: string | null
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/customers/{id}`

Customer and their orders  
**مين:** موظف: customers · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  name: string
  phone: string
  email: string | null
  registered: boolean
  isBlocked: boolean
  ordersCount: number
  spentMinor: number
  createdAt: string | null
  version: number
  staffNote: string | null
  orders: {
    id: string<uuid>
    orderNumber: string
    status: string
    totalMinor: number
    createdAt: string | null
  }[]
}
```

#### `PATCH /admin/customers/{id}`

Staff note, block or unblock  
**مين:** موظف: customers · **الرد:** 200 · **If-Match**

Body:
```ts
{
  staffNote?: string | null
  isBlocked?: boolean
}
```

Response:
```ts
{
  id: string<uuid>
  name: string
  phone: string
  email: string | null
  registered: boolean
  isBlocked: boolean
  ordersCount: number
  spentMinor: number
  createdAt: string | null
  version: number
  staffNote: string | null
  orders: {
    id: string<uuid>
    orderNumber: string
    status: string
    totalMinor: number
    createdAt: string | null
  }[]
}
```

#### `GET /admin/messages`

Contact messages  
**مين:** موظف: customers · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `status?` "new" / "read" / "archived"

Response:
```ts
{
  data: {
    id: string<uuid>
    name: string
    phone: string
    message: string
    status: "new" | "read" | "archived"
    createdAt: string | null
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/messages/{id}`

One message  
**مين:** موظف: customers · **الرد:** 200

Response:
```ts
{
  id: string<uuid>
  name: string
  phone: string
  message: string
  status: "new" | "read" | "archived"
  createdAt: string | null
  version: number
}
```

#### `PATCH /admin/messages/{id}`

Mark read or archived  
**مين:** موظف: customers · **الرد:** 200 · **If-Match**

Body:
```ts
{
  status: "new" | "read" | "archived"
}
```

Response:
```ts
{
  id: string<uuid>
  name: string
  phone: string
  message: string
  status: "new" | "read" | "archived"
  createdAt: string | null
  version: number
}
```

### الإدارة: الرئيسية والتقارير

#### `GET /admin/dashboard`

Sales, orders, customers and low stock  
**مين:** موظف: dashboard · **الرد:** 200

Query: `from?` string<date>، `to?` string<date>

Response:
```ts
{
  from: string
  to: string
  today: {
    salesMinor: number
    netSalesMinor: number
    discountMinor: number
    orders: number
    activeCustomers: number
  }
  range: {
    salesMinor: number
    netSalesMinor: number
    discountMinor: number
    orders: number
    activeCustomers: number
  }
  ordersByStatus: { [key]: number }
  lowStockCount: number
  latestOrders: {
    id: string<uuid>
    orderNumber: string
    customerName: string
    status: string
    totalMinor: number
    createdAt: string | null
  }[]
}
```

#### `GET /admin/reports/sales`

Grouped sales report  
**مين:** موظف: reports · **الرد:** 200

Query: `from?` string<date>، `to?` string<date>، `branchId?` string<uuid>، `status?` "new" / "confirmed" / "preparing" / "delivering" / "done" / "cancelled"، `groupBy?` "day" / "branch" / "category" / "product" / "paymentMethod" (افتراضي day)

Response:
```ts
{
  from: string
  to: string
  groupBy: string
  rows: {
    key: string
    label: string
    orders: number
    quantity: number
    salesMinor: number
  }[]
  totalSalesMinor: number
}
```

### الإدارة: المستخدمين والصلاحيات والإعدادات

#### `GET /admin/users`

List staff  
**مين:** موظف: users · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `sort?` "name" / "-name" / "createdAt" / "-createdAt" (افتراضي name)

Response:
```ts
{
  data: {
    id: string<uuid>
    name: string
    email: string
    role: "gm" | "branch" | "orders" | "content"
    branchId: string<uuid> | null
    isActive: boolean
    mfaEnabled: boolean
    lastLoginAt: string | null
    createdAt: string | null
    version: number
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `POST /admin/users`

Invite a staff member  
**مين:** موظف: users · **الرد:** 201

Body:
```ts
{
  name: string
  email: string<email>
  role: "gm" | "branch" | "orders" | "content"
  branchId?: string<uuid> | null
}
```

Response:
```ts
{
  id: string<uuid>
  name: string
  email: string
  role: "gm" | "branch" | "orders" | "content"
  branchId: string<uuid> | null
  isActive: boolean
  mfaEnabled: boolean
  lastLoginAt: string | null
  createdAt: string | null
  version: number
}
```

#### `PATCH /admin/users/{id}`

Update name, role, branch or active state  
**مين:** موظف: users · **الرد:** 200 · **If-Match**

Body:
```ts
{
  name?: string
  role?: "gm" | "branch" | "orders" | "content"
  branchId?: string<uuid> | null
  isActive?: boolean
}
```

Response:
```ts
{
  id: string<uuid>
  name: string
  email: string
  role: "gm" | "branch" | "orders" | "content"
  branchId: string<uuid> | null
  isActive: boolean
  mfaEnabled: boolean
  lastLoginAt: string | null
  createdAt: string | null
  version: number
}
```

#### `POST /admin/users/{id}/reset-password`

Email a set-password link  
**مين:** موظف: users · **الرد:** 202

#### `GET /admin/permissions`

Read the permission matrix  
**مين:** مدير عام · **الرد:** 200

Response:
```ts
{
  matrix: { [key]: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[] }
}
```

#### `PUT /admin/permissions`

Replace the permission matrix  
**مين:** مدير عام · **الرد:** 200 · **If-Match**

Body:
```ts
{
  matrix: {
    gm: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[]
    branch: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[]
    orders: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[]
    content: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[]
  }
}
```

Response:
```ts
{
  matrix: { [key]: ("dashboard" | "orders" | "products" | "inventory" | "branches" | "customers" | "offers" | "hero" | "reports" | "settings" | "users" | "audit")[] }
}
```

#### `GET /admin/audit-logs`

Search the audit log  
**مين:** موظف: audit · **الرد:** 200

Query: `page?` integer (افتراضي 1)، `limit?` integer (افتراضي 20)، `q?` string، `actorId?` string<uuid>، `entity?` string، `from?` string<date>، `to?` string<date>

Response:
```ts
{
  data: {
    id: number
    actorType: string
    actorId: string | null
    action: string
    entity: string
    entityId: string | null
    before?: unknown
    after?: unknown
    ip: string | null
    userAgent: string | null
    requestId: string | null
    createdAt: string | null
  }[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### `GET /admin/settings/store`

Read the store settings  
**مين:** موظف: settings · **الرد:** 200

Response:
```ts
{
  section: string
  value: {
    storeName: string
    currencyLabel: string
    currencyCode: string
    deliveryFeeMinor: integer
    freeDeliveryAboveMinor: integer
    minOrderAmountMinor: integer
    taxPercent: number
    orderPrefix: string
    acceptOrders: boolean
    maintenanceMode: boolean
    payments: {
      cod: boolean
      card: boolean
      wallet: boolean
    }
  }
  version: number
}
```

#### `PUT /admin/settings/store`

Replace the store settings  
**مين:** موظف: settings · **الرد:** 200 · **If-Match**

Body:
```ts
{ [key]: unknown }
```

Response:
```ts
{
  section: string
  value: {
    storeName: string
    currencyLabel: string
    currencyCode: string
    deliveryFeeMinor: integer
    freeDeliveryAboveMinor: integer
    minOrderAmountMinor: integer
    taxPercent: number
    orderPrefix: string
    acceptOrders: boolean
    maintenanceMode: boolean
    payments: {
      cod: boolean
      card: boolean
      wallet: boolean
    }
  }
  version: number
}
```

#### `GET /admin/settings/contact`

Read the contact settings  
**مين:** موظف: settings · **الرد:** 200

Response:
```ts
{
  section: string
  value: {
    phone: string
    whatsapp: string
    email: string<email>
    web: string
    address: string
    mapUrl: "" | string<uri>
    workingHours: string
    facebook: "" | string<uri>
    instagram: "" | string<uri>
    twitter: "" | string<uri>
    tiktok: "" | string<uri>
  }
  version: number
}
```

#### `PUT /admin/settings/contact`

Replace the contact settings  
**مين:** موظف: settings · **الرد:** 200 · **If-Match**

Body:
```ts
{ [key]: unknown }
```

Response:
```ts
{
  section: string
  value: {
    phone: string
    whatsapp: string
    email: string<email>
    web: string
    address: string
    mapUrl: "" | string<uri>
    workingHours: string
    facebook: "" | string<uri>
    instagram: "" | string<uri>
    twitter: "" | string<uri>
    tiktok: "" | string<uri>
  }
  version: number
}
```

#### `GET /admin/settings/smtp`

Read the smtp settings  
**مين:** موظف: settings · **الرد:** 200

Response:
```ts
{
  section: string
  value: {
    enabled: boolean
    host: string
    port: integer
    encryption: "tls" | "ssl" | "none"
    username: string
    fromName: string
    fromEmail: string<email>
    replyTo: "" | string<email>
    passwordSet: boolean
  }
  version: number
}
```

#### `PUT /admin/settings/smtp`

Replace the smtp settings  
**مين:** موظف: settings · **الرد:** 200 · **If-Match**

Body:
```ts
{ [key]: unknown }
```

Response:
```ts
{
  section: string
  value: {
    enabled: boolean
    host: string
    port: integer
    encryption: "tls" | "ssl" | "none"
    username: string
    fromName: string
    fromEmail: string<email>
    replyTo: "" | string<email>
    passwordSet: boolean
  }
  version: number
}
```

#### `GET /admin/settings/notifications`

Read the notifications settings  
**مين:** موظف: settings · **الرد:** 200

Response:
```ts
{
  section: string
  value: {
    notifyNewOrder: boolean
    notifyLowStock: boolean
    notifyCustomerEmail: boolean
    notifyWhatsapp: boolean
    adminAlertEmail: string<email>
    lowStockThreshold: integer
  }
  version: number
}
```

#### `PUT /admin/settings/notifications`

Replace the notifications settings  
**مين:** موظف: settings · **الرد:** 200 · **If-Match**

Body:
```ts
{ [key]: unknown }
```

Response:
```ts
{
  section: string
  value: {
    notifyNewOrder: boolean
    notifyLowStock: boolean
    notifyCustomerEmail: boolean
    notifyWhatsapp: boolean
    adminAlertEmail: string<email>
    lowStockThreshold: integer
  }
  version: number
}
```

#### `GET /admin/settings/seo`

Read the seo settings  
**مين:** موظف: settings · **الرد:** 200

Response:
```ts
{
  section: string
  value: {
    metaTitle: string
    metaDescription: string
    keywords: string
    canonicalUrl: "" | string<uri>
    robots: "index, follow" | "noindex, nofollow"
    googleAnalyticsId: string
    metaPixelId: string
    geo: {
      brandSummary: string
      serviceAreas: string
      entityFacts: string
      allowAiCrawlers: boolean
      llmsTxtEnabled: boolean
    }
    aeo: {
      schemaEnabled: boolean
      schemaType: "Bakery" | "FoodEstablishment" | "Store"
      faqs: {
        id: string
        question: string
        answer: string
      }[]
    }
  }
  version: number
}
```

#### `PUT /admin/settings/seo`

Replace the seo settings  
**مين:** موظف: settings · **الرد:** 200 · **If-Match**

Body:
```ts
{ [key]: unknown }
```

Response:
```ts
{
  section: string
  value: {
    metaTitle: string
    metaDescription: string
    keywords: string
    canonicalUrl: "" | string<uri>
    robots: "index, follow" | "noindex, nofollow"
    googleAnalyticsId: string
    metaPixelId: string
    geo: {
      brandSummary: string
      serviceAreas: string
      entityFacts: string
      allowAiCrawlers: boolean
      llmsTxtEnabled: boolean
    }
    aeo: {
      schemaEnabled: boolean
      schemaType: "Bakery" | "FoodEstablishment" | "Store"
      faqs: {
        id: string
        question: string
        answer: string
      }[]
    }
  }
  version: number
}
```

#### `POST /admin/settings/smtp/test`

Send a test email to yourself  
**مين:** موظف: settings · **الرد:** 200 · **الحد:** 5 كل 1 ساعة

Response:
```ts
{
  ok: boolean
  error: string | null
}
```

### الإدارة: الاستيراد والتصدير

#### `GET /admin/export/products`

Download products as xlsx or csv  
**مين:** موظف: products · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/import/products/template`

Import template for products  
**مين:** موظف: products · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/export/branches`

Download branches as xlsx or csv  
**مين:** موظف: branches · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/import/branches/template`

Import template for branches  
**مين:** موظف: branches · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/export/coupons`

Download coupons as xlsx or csv  
**مين:** موظف: offers · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/import/coupons/template`

Import template for coupons  
**مين:** موظف: offers · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/export/customers`

Download customers as xlsx or csv  
**مين:** موظف: customers · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/import/customers/template`

Import template for customers  
**مين:** موظف: customers · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/export/orders`

Download orders as xlsx or csv  
**مين:** موظف: orders · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/import/orders/template`

Import template for orders  
**مين:** موظف: orders · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/export/delivery-zones`

Download delivery-zones as xlsx or csv  
**مين:** موظف: settings · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `GET /admin/import/delivery-zones/template`

Import template for delivery-zones  
**مين:** موظف: settings · **الرد:** 200

Query: `format?` "xlsx" / "csv" (افتراضي xlsx)

#### `POST /admin/import/products`

Import products (multipart field `file`); dryRun=true only reports  
**مين:** موظف: products · **الرد:** 200 · **multipart:** حقل `file` لحد 5MB

Query: `dryRun?` "true" / "false" (افتراضي false)

Response:
```ts
{
  dryRun: boolean
  total: number
  created: number
  updated: number
  failed: number
  errors: {
    path: string
    code: string
    messageAr: string
  }[]
}
```

#### `POST /admin/import/branches`

Import branches (multipart field `file`); dryRun=true only reports  
**مين:** موظف: branches · **الرد:** 200 · **multipart:** حقل `file` لحد 5MB

Query: `dryRun?` "true" / "false" (افتراضي false)

Response:
```ts
{
  dryRun: boolean
  total: number
  created: number
  updated: number
  failed: number
  errors: {
    path: string
    code: string
    messageAr: string
  }[]
}
```

#### `POST /admin/import/coupons`

Import coupons (multipart field `file`); dryRun=true only reports  
**مين:** موظف: offers · **الرد:** 200 · **multipart:** حقل `file` لحد 5MB

Query: `dryRun?` "true" / "false" (افتراضي false)

Response:
```ts
{
  dryRun: boolean
  total: number
  created: number
  updated: number
  failed: number
  errors: {
    path: string
    code: string
    messageAr: string
  }[]
}
```

#### `POST /admin/import/delivery-zones`

Import delivery-zones (multipart field `file`); dryRun=true only reports  
**مين:** موظف: settings · **الرد:** 200 · **multipart:** حقل `file` لحد 5MB

Query: `dryRun?` "true" / "false" (افتراضي false)

Response:
```ts
{
  dryRun: boolean
  total: number
  created: number
  updated: number
  failed: number
  errors: {
    path: string
    code: string
    messageAr: string
  }[]
}
```

### فحص السيرفر

#### `GET /health/live`

Process is up  
**مين:** أي حد · **الرد:** 200

#### `GET /health/ready`

Database and Redis are reachable  
**مين:** أي حد · **الرد:** 200
