## Project rules
- Dashboard tables use `RecordControls` + `useCloudShop`, which is frontend-only (browser storage, key `abutaha-records-v1`) by the user's choice; delete sets `archived=true` and can be restored.
- Keep `applicationVisible` separate from website `visible`; use `isProductApplicationVisible` for future app consumers so application settings never filter website products.
- Customer product views use `visibleProducts` from the store; admin views keep `products`, so hidden items remain manageable without appearing in the storefront.
- Shop data (products, branches, coupons, sample orders) lives in `src/lib/data.ts`; cart/favorites/orders/admin edits persist in browser storage via `src/lib/store.tsx` — single place to swap for a real backend later.
- `/admin/*` renders without the shop header/footer (switch in `__root.tsx`); admin menu visibility is driven by the role list in `src/routes/admin.tsx`.
