CREATE TYPE public.shop_role AS ENUM ('gm', 'branch', 'orders', 'content');
CREATE TABLE public.user_roles (user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.shop_role NOT NULL, PRIMARY KEY(user_id, role));
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_roles ON public.user_roles FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE FUNCTION public.has_role(_user_id uuid, _role public.shop_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role); $$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.shop_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.shop_role) TO authenticated, service_role;
CREATE TABLE public.shop_audit (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL, entity text NOT NULL, record_id text NOT NULL, action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.shop_audit TO authenticated;
GRANT ALL ON public.shop_audit TO service_role;
ALTER TABLE public.shop_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_audit ON public.shop_audit FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'gm')));
CREATE INDEX shop_audit_created_idx ON public.shop_audit(created_at DESC);
CREATE FUNCTION public.record_shop_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NOT NULL THEN INSERT INTO public.shop_audit(actor_id,entity,record_id,action) VALUES(auth.uid(),TG_TABLE_NAME,NEW.id,CASE WHEN TG_OP='INSERT' THEN 'create' WHEN NEW.archived AND NOT OLD.archived THEN 'archive' WHEN NOT NEW.archived AND OLD.archived THEN 'restore' ELSE 'update' END); END IF;
RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION public.record_shop_audit() FROM public, anon, authenticated;
CREATE FUNCTION public.validate_shop_record() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE key_name text; value_name text; BEGIN
IF jsonb_typeof(NEW.payload) IS DISTINCT FROM 'object' OR octet_length(NEW.payload::text)>100000 THEN RAISE EXCEPTION 'Invalid record'; END IF;
key_name:=CASE TG_TABLE_NAME WHEN 'shop_coupons' THEN 'code' ELSE 'id' END;
IF NEW.payload->>key_name IS DISTINCT FROM NEW.id THEN RAISE EXCEPTION 'Invalid identifier'; END IF;
value_name:=CASE TG_TABLE_NAME WHEN 'shop_coupons' THEN 'title' WHEN 'shop_orders' THEN 'customer' ELSE 'name' END;
IF length(trim(coalesce(NEW.payload->>value_name,''))) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Name is required'; END IF;
IF TG_TABLE_NAME='shop_products' THEN
IF coalesce((NEW.payload->>'price')::numeric,0)<=0 OR coalesce((NEW.payload->>'stock')::numeric,-1)<0 OR coalesce((NEW.payload->>'minStock')::numeric,-1)<0 THEN RAISE EXCEPTION 'Invalid price or stock'; END IF;
END IF;
IF TG_TABLE_NAME='shop_coupons' THEN
IF NEW.payload->>'type' NOT IN ('fixed','percent') OR coalesce((NEW.payload->>'value')::numeric,0)<=0 OR coalesce((NEW.payload->>'minOrder')::numeric,-1)<0 OR (NEW.payload->>'type'='percent' AND (NEW.payload->>'value')::numeric>100) THEN RAISE EXCEPTION 'Invalid discount'; END IF;
END IF;
IF TG_TABLE_NAME='shop_branches' THEN
IF NEW.payload->>'city' NOT IN ('cairo','giza') OR abs(coalesce((NEW.payload->>'lat')::numeric,1000))>90 OR abs(coalesce((NEW.payload->>'lng')::numeric,1000))>180 THEN RAISE EXCEPTION 'Invalid branch location'; END IF;
END IF;
IF TG_TABLE_NAME='shop_orders' AND (coalesce((NEW.payload->>'total')::numeric,-1)<0 OR jsonb_typeof(NEW.payload->'items') IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.payload->'items')<1) THEN RAISE EXCEPTION 'Invalid order'; END IF;
IF TG_TABLE_NAME='shop_customers' AND (coalesce((NEW.payload->>'orders')::numeric,-1)<0 OR coalesce((NEW.payload->>'spent')::numeric,-1)<0) THEN RAISE EXCEPTION 'Invalid customer totals'; END IF;
NEW.updated_at:=now(); RETURN NEW; END; $$;
CREATE TABLE public.shop_products (id text PRIMARY KEY, payload jsonb NOT NULL, archived boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.shop_products TO authenticated;
GRANT ALL ON public.shop_products TO service_role;
ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.shop_products TO anon;
CREATE POLICY public_read ON public.shop_products FOR SELECT TO anon USING (NOT archived AND coalesce((payload->>'visible')::boolean,true));
CREATE POLICY authenticated_read ON public.shop_products FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'gm')) OR (NOT archived AND coalesce((payload->>'visible')::boolean,true)));
CREATE POLICY admin_insert ON public.shop_products FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_update ON public.shop_products FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'gm'))) WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE INDEX shop_products_archive_idx ON public.shop_products(archived,updated_at DESC);
INSERT INTO public.shop_products(id,payload) VALUES ('baklava-pistachio','{"id": "baklava-pistachio", "name": "بقلاوة فستق", "category": "eastern", "group": "eastern", "unit": "1 كجم", "price": 520, "image": "/__l5e/assets-v1/12a3a46e-4153-429d-ab39-bc7af79dbd66/baklava.jpg", "gallery": ["/__l5e/assets-v1/12a3a46e-4153-429d-ab39-bc7af79dbd66/baklava.jpg"], "description": "بقلاوة مقرمشة بطبقات رقيقة من العجين محشوة بالفستق الحلبي الفاخر ومسقية بالشربات.", "rating": 4.8, "reviews": 932, "tags": ["best"], "stock": 42, "minStock": 20, "sku": "SW-002", "weights": ["1 كجم", "1.5 كجم", "2 كجم"], "addons": [{"id": "pistachio", "name": "فستق حلبي إضافي", "price": 60}, {"id": "cream", "name": "قشطة بلدي", "price": 50}, {"id": "honey", "name": "عسل إضافي", "price": 20}]}'::jsonb),
('kunafa-nabulsi','{"id": "kunafa-nabulsi", "name": "كنافة نابلسية", "category": "kunafa", "group": "eastern", "unit": "1 كجم", "price": 320, "image": "/__l5e/assets-v1/20ad402c-0b2f-4940-8ccc-9407879c0012/kunafa.jpg", "gallery": ["/__l5e/assets-v1/4a03eb88-b51d-4015-b677-e5d0ae3a0f06/kunafa-large.jpg", "/__l5e/assets-v1/c31a4f21-d955-46a1-aa46-201c7d1f7854/kunafa-thumb3.jpg", "/__l5e/assets-v1/c25860c4-b57d-4dc5-aa1b-727747e07ac7/kunafa-thumb2.jpg", "/__l5e/assets-v1/1727f674-58d0-4d8c-9309-03fb99d932fd/kunafa-thumb1.jpg"], "description": "كنافة نابلسية أصلية محضرة بأجود المكونات، طبقات مقرمشة محشوة بالجبنة الطرية، ومزينة بالفستق الحلبي.", "rating": 4.9, "reviews": 1248, "tags": ["best"], "stock": 85, "minStock": 30, "sku": "SW-001", "sizes": [{"id": "s", "name": "صغير", "note": "(لـ 2-4 أشخاص)", "price": 320}, {"id": "m", "name": "وسط", "note": "(لـ 4-6 أشخاص)", "price": 520}, {"id": "l", "name": "كبير", "note": "(لـ 8-10 أشخاص)", "price": 780}], "weights": ["1 كجم", "1.5 كجم", "2 كجم"], "addons": [{"id": "pistachio", "name": "فستق حلبي إضافي", "price": 60}, {"id": "cream", "name": "قشطة بلدي", "price": 50}, {"id": "honey", "name": "عسل إضافي", "price": 20}]}'::jsonb),
('basbousa-cream','{"id": "basbousa-cream", "name": "بسبوسة بالقشطة", "category": "basbousa", "group": "eastern", "unit": "1 كجم", "price": 280, "image": "/__l5e/assets-v1/54cab1bf-91c5-4ed2-8433-148744a3d556/basbousa.jpg", "gallery": ["/__l5e/assets-v1/54cab1bf-91c5-4ed2-8433-148744a3d556/basbousa.jpg"], "description": "بسبوسة طرية محشوة بالقشطة البلدي ومزينة باللوز.", "rating": 4.7, "reviews": 640, "tags": ["best"], "stock": 18, "minStock": 25, "sku": "SW-003", "weights": ["1 كجم", "1.5 كجم", "2 كجم"], "addons": [{"id": "pistachio", "name": "فستق حلبي إضافي", "price": 60}, {"id": "cream", "name": "قشطة بلدي", "price": 50}, {"id": "honey", "name": "عسل إضافي", "price": 20}]}'::jsonb),
('mixed-eastern','{"id": "mixed-eastern", "name": "مشكل شرقي فاخر", "category": "eastern", "group": "eastern", "unit": "1 كجم", "price": 450, "image": "/__l5e/assets-v1/450fda40-8dcb-4dcd-9812-294b5ccf77e2/mixed.jpg", "gallery": ["/__l5e/assets-v1/450fda40-8dcb-4dcd-9812-294b5ccf77e2/mixed.jpg"], "description": "تشكيلة فاخرة من أشهر الحلويات الشرقية في علبة واحدة.", "rating": 4.8, "reviews": 410, "tags": ["best", "offer"], "stock": 60, "minStock": 40, "sku": "SW-005", "weights": ["1 كجم", "1.5 كجم", "2 كجم"], "addons": [{"id": "pistachio", "name": "فستق حلبي إضافي", "price": 60}, {"id": "cream", "name": "قشطة بلدي", "price": 50}, {"id": "honey", "name": "عسل إضافي", "price": 20}]}'::jsonb),
('pistachio-cake','{"id": "pistachio-cake", "name": "كيك فستق", "category": "western", "group": "western", "unit": "قطعة", "price": 110, "image": "/__l5e/assets-v1/37b17d32-870c-4fc9-a3ec-5f59b1feed9a/pistachio-cake.jpg", "gallery": ["/__l5e/assets-v1/37b17d32-870c-4fc9-a3ec-5f59b1feed9a/pistachio-cake.jpg"], "description": "كيك إسفنجي بكريمة الفستق وصوص الفستق الحلبي.", "rating": 4.6, "reviews": 210, "tags": ["new"], "stock": 24, "minStock": 10, "sku": "SW-006"}'::jsonb),
('tiramisu','{"id": "tiramisu", "name": "تيراميسو", "category": "western", "group": "western", "unit": "قطعة", "price": 90, "image": "/__l5e/assets-v1/d7ec7c7e-e42f-46cd-b2b1-b7b84a37cdd1/tiramisu.jpg", "gallery": ["/__l5e/assets-v1/d7ec7c7e-e42f-46cd-b2b1-b7b84a37cdd1/tiramisu.jpg"], "description": "تيراميسو إيطالي بطبقات الماسكاربوني والقهوة.", "rating": 4.7, "reviews": 305, "tags": [], "stock": 0, "minStock": 10, "sku": "SW-007"}'::jsonb),
('strawberry-cheesecake','{"id": "strawberry-cheesecake", "name": "تشيز كيك فراولة", "category": "western", "group": "western", "unit": "قطعة", "price": 95, "image": "/__l5e/assets-v1/c7ad6487-a178-42fd-b66c-4d3a7950ecd8/cheesecake.jpg", "gallery": ["/__l5e/assets-v1/c7ad6487-a178-42fd-b66c-4d3a7950ecd8/cheesecake.jpg"], "description": "تشيز كيك كريمي بصوص وقطع الفراولة الطازجة.", "rating": 4.8, "reviews": 388, "tags": ["best"], "stock": 30, "minStock": 10, "sku": "SW-008"}'::jsonb),
('chocolate-gateau','{"id": "chocolate-gateau", "name": "جاتوه شوكولاتة", "category": "gateau", "group": "western", "unit": "قطعة", "price": 85, "image": "/__l5e/assets-v1/e029d43c-15c5-46bf-ae99-a99937e97d71/gateau.jpg", "gallery": ["/__l5e/assets-v1/e029d43c-15c5-46bf-ae99-a99937e97d71/gateau.jpg"], "description": "جاتوه بطبقات الشوكولاتة الداكنة والكريمة.", "rating": 4.6, "reviews": 276, "tags": ["offer"], "stock": 36, "minStock": 20, "sku": "SW-004"}'::jsonb);
CREATE TRIGGER validate_record BEFORE INSERT OR UPDATE ON public.shop_products FOR EACH ROW EXECUTE FUNCTION public.validate_shop_record();
CREATE TRIGGER audit_record AFTER INSERT OR UPDATE ON public.shop_products FOR EACH ROW EXECUTE FUNCTION public.record_shop_audit();
CREATE TABLE public.shop_branches (id text PRIMARY KEY, payload jsonb NOT NULL, archived boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.shop_branches TO authenticated;
GRANT ALL ON public.shop_branches TO service_role;
ALTER TABLE public.shop_branches ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.shop_branches TO anon;
CREATE POLICY public_read ON public.shop_branches FOR SELECT TO anon USING (NOT archived);
CREATE POLICY authenticated_read ON public.shop_branches FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'gm')) OR (NOT archived));
CREATE POLICY admin_insert ON public.shop_branches FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_update ON public.shop_branches FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'gm'))) WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE INDEX shop_branches_archive_idx ON public.shop_branches(archived,updated_at DESC);
INSERT INTO public.shop_branches(id,payload) VALUES ('tahrir','{"id": "tahrir", "city": "cairo", "name": "فرع ميدان التحرير", "address": "ميدان التحرير - القاهرة", "hours": "يومياً من 8:00 ص إلى 12:00 ص", "phone": "0100 741 9344", "image": "/__l5e/assets-v1/772793f0-e475-4770-92ed-8c6602912c6c/store1.jpg", "lat": 30.0444, "lng": 31.2357}'::jsonb),
('nasr','{"id": "nasr", "city": "cairo", "name": "فرع مدينة نصر", "address": "شارع عباس العقاد - مدينة نصر - القاهرة", "hours": "يومياً من 8:00 ص إلى 12:00 ص", "phone": "0102 345 6789", "image": "/__l5e/assets-v1/06d989dd-61ac-4982-ba1d-d7f1c151bebd/store2.jpg", "lat": 30.0566, "lng": 31.3417}'::jsonb),
('heliopolis','{"id": "heliopolis", "city": "cairo", "name": "فرع مصر الجديدة", "address": "شارع خليفة المأمون - مصر الجديدة - القاهرة", "hours": "يومياً من 8:00 ص إلى 12:00 ص", "phone": "0109 876 5432", "image": "/__l5e/assets-v1/3c67cd40-e63d-4b0b-bf55-64a4287b0bac/store3.jpg", "lat": 30.0911, "lng": 31.3226}'::jsonb),
('giza-sq','{"id": "giza-sq", "city": "giza", "name": "فرع ميدان الجيزة", "address": "شارع الجامعة - ميدان الجيزة - الجيزة", "hours": "يومياً من 8:00 ص إلى 12:00 ص", "phone": "0100 741 9344", "image": "/__l5e/assets-v1/772793f0-e475-4770-92ed-8c6602912c6c/store1.jpg", "lat": 30.0131, "lng": 31.2089}'::jsonb),
('dokki','{"id": "dokki", "city": "giza", "name": "فرع الدقي", "address": "شارع التحرير - الدقي - الجيزة", "hours": "يومياً من 8:00 ص إلى 12:00 ص", "phone": "0102 345 6789", "image": "/__l5e/assets-v1/06d989dd-61ac-4982-ba1d-d7f1c151bebd/store2.jpg", "lat": 30.0385, "lng": 31.2123}'::jsonb);
CREATE TRIGGER validate_record BEFORE INSERT OR UPDATE ON public.shop_branches FOR EACH ROW EXECUTE FUNCTION public.validate_shop_record();
CREATE TRIGGER audit_record AFTER INSERT OR UPDATE ON public.shop_branches FOR EACH ROW EXECUTE FUNCTION public.record_shop_audit();
CREATE TABLE public.shop_coupons (id text PRIMARY KEY, payload jsonb NOT NULL, archived boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.shop_coupons TO authenticated;
GRANT ALL ON public.shop_coupons TO service_role;
ALTER TABLE public.shop_coupons ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.shop_coupons TO anon;
CREATE POLICY public_read ON public.shop_coupons FOR SELECT TO anon USING (NOT archived);
CREATE POLICY authenticated_read ON public.shop_coupons FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'gm')) OR (NOT archived));
CREATE POLICY admin_insert ON public.shop_coupons FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_update ON public.shop_coupons FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'gm'))) WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE INDEX shop_coupons_archive_idx ON public.shop_coupons(archived,updated_at DESC);
INSERT INTO public.shop_coupons(id,payload) VALUES ('TAHA100','{"code": "TAHA100", "title": "خصم 100 ج.م", "description": "على الطلبات فوق 1000 ج.م", "type": "fixed", "value": 100, "minOrder": 1000, "expires": "2026-12-31", "image": "/__l5e/assets-v1/da37276e-0ec0-49f5-b9d7-15d937386b0e/gift-box.jpg"}'::jsonb),
('KUNAFA15','{"code": "KUNAFA15", "title": "خصم 15% على الكنافة", "description": "على أي طلب فوق 300 ج.م", "type": "percent", "value": 15, "minOrder": 300, "expires": "2026-11-30", "image": "/__l5e/assets-v1/20ad402c-0b2f-4940-8ccc-9407879c0012/kunafa.jpg"}'::jsonb),
('WELCOME10','{"code": "WELCOME10", "title": "10% لأول طلب", "description": "للعملاء الجدد على أي طلب", "type": "percent", "value": 10, "minOrder": 0, "expires": "2027-01-31", "image": "/__l5e/assets-v1/450fda40-8dcb-4dcd-9812-294b5ccf77e2/mixed.jpg"}'::jsonb);
CREATE TRIGGER validate_record BEFORE INSERT OR UPDATE ON public.shop_coupons FOR EACH ROW EXECUTE FUNCTION public.validate_shop_record();
CREATE TRIGGER audit_record AFTER INSERT OR UPDATE ON public.shop_coupons FOR EACH ROW EXECUTE FUNCTION public.record_shop_audit();
CREATE TABLE public.shop_customers (id text PRIMARY KEY, payload jsonb NOT NULL, archived boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.shop_customers TO authenticated;
GRANT ALL ON public.shop_customers TO service_role;
ALTER TABLE public.shop_customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY authenticated_read ON public.shop_customers FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_insert ON public.shop_customers FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_update ON public.shop_customers FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'gm'))) WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE INDEX shop_customers_archive_idx ON public.shop_customers(archived,updated_at DESC);
INSERT INTO public.shop_customers(id,payload) VALUES ('c1','{"id": "c1", "name": "أحمد محمود", "phone": "+20 100 111 2233", "orders": 12, "spent": 5420, "city": "الجيزة"}'::jsonb),
('c2','{"id": "c2", "name": "سارة علي", "phone": "+20 101 222 3344", "orders": 8, "spent": 3980, "city": "الجيزة"}'::jsonb),
('c3','{"id": "c3", "name": "محمد حسن", "phone": "+20 102 333 4455", "orders": 5, "spent": 2150, "city": "القاهرة"}'::jsonb),
('c4','{"id": "c4", "name": "هبة إبراهيم", "phone": "+20 106 444 5566", "orders": 15, "spent": 8900, "city": "الجيزة"}'::jsonb),
('c5','{"id": "c5", "name": "محمود سعيد", "phone": "+20 109 555 6677", "orders": 3, "spent": 1270, "city": "القاهرة"}'::jsonb);
CREATE TRIGGER validate_record BEFORE INSERT OR UPDATE ON public.shop_customers FOR EACH ROW EXECUTE FUNCTION public.validate_shop_record();
CREATE TRIGGER audit_record AFTER INSERT OR UPDATE ON public.shop_customers FOR EACH ROW EXECUTE FUNCTION public.record_shop_audit();
CREATE TABLE public.shop_orders (id text PRIMARY KEY, payload jsonb NOT NULL, archived boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.shop_orders TO authenticated;
GRANT ALL ON public.shop_orders TO service_role;
ALTER TABLE public.shop_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY authenticated_read ON public.shop_orders FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_insert ON public.shop_orders FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE POLICY admin_update ON public.shop_orders FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'gm'))) WITH CHECK ((select public.has_role((select auth.uid()),'gm')));
CREATE INDEX shop_orders_archive_idx ON public.shop_orders(archived,updated_at DESC);
INSERT INTO public.shop_orders(id,payload) VALUES ('12584','{"id": "12584", "customer": "أحمد محمود", "phone": "+20 100 000 0000", "governorate": "القاهرة", "area": "ميدان الجيزة", "address": "عنوان تجريبي", "branch": "ميدان الجيزة", "payment": "cod", "items": [{"productId": "kunafa-nabulsi", "name": "كنافة نابلسية", "image": "/__l5e/assets-v1/20ad402c-0b2f-4940-8ccc-9407879c0012/kunafa.jpg", "variant": "1 كجم", "unitPrice": 320, "qty": 1}], "subtotal": 270, "delivery": 50, "discount": 0, "total": 320, "status": "new", "source": "website", "createdAt": "2026-12-12T11:20:00.000Z", "history": [{"status": "new", "at": "2026-12-12T11:20:00.000Z", "by": "النظام"}]}'::jsonb),
('12583','{"id": "12583", "customer": "سارة علي", "phone": "+20 100 000 0000", "governorate": "القاهرة", "area": "الجيزة", "address": "عنوان تجريبي", "branch": "الجيزة", "payment": "card", "items": [{"productId": "baklava-pistachio", "name": "بقلاوة فستق", "image": "/__l5e/assets-v1/12a3a46e-4153-429d-ab39-bc7af79dbd66/baklava.jpg", "variant": "1 كجم", "unitPrice": 520, "qty": 1}, {"productId": "basbousa-cream", "name": "بسبوسة بالقشطة", "image": "/__l5e/assets-v1/54cab1bf-91c5-4ed2-8433-148744a3d556/basbousa.jpg", "variant": "1 كجم", "unitPrice": 280, "qty": 1}], "subtotal": 730, "delivery": 50, "discount": 0, "total": 780, "status": "preparing", "source": "website", "createdAt": "2026-12-12T10:55:00.000Z", "history": [{"status": "new", "at": "2026-12-12T10:55:00.000Z", "by": "النظام"}]}'::jsonb),
('12582','{"id": "12582", "customer": "محمد حسن", "phone": "+20 100 000 0000", "governorate": "القاهرة", "area": "القاهرة", "address": "عنوان تجريبي", "branch": "القاهرة", "payment": "cod", "items": [{"productId": "baklava-pistachio", "name": "بقلاوة فستق", "image": "/__l5e/assets-v1/12a3a46e-4153-429d-ab39-bc7af79dbd66/baklava.jpg", "variant": "1 كجم", "unitPrice": 520, "qty": 1}], "subtotal": 470, "delivery": 50, "discount": 0, "total": 520, "status": "delivering", "source": "website", "createdAt": "2026-12-12T10:40:00.000Z", "history": [{"status": "new", "at": "2026-12-12T10:40:00.000Z", "by": "النظام"}]}'::jsonb),
('12581','{"id": "12581", "customer": "هبة إبراهيم", "phone": "+20 100 000 0000", "governorate": "القاهرة", "area": "ميدان الجيزة", "address": "عنوان تجريبي", "branch": "ميدان الجيزة", "payment": "wallet", "items": [{"productId": "baklava-pistachio", "name": "بقلاوة فستق", "image": "/__l5e/assets-v1/12a3a46e-4153-429d-ab39-bc7af79dbd66/baklava.jpg", "variant": "1 كجم", "unitPrice": 520, "qty": 1}, {"productId": "kunafa-nabulsi", "name": "كنافة نابلسية", "image": "/__l5e/assets-v1/20ad402c-0b2f-4940-8ccc-9407879c0012/kunafa.jpg", "variant": "1 كجم", "unitPrice": 320, "qty": 1}, {"productId": "mixed-eastern", "name": "مشكل شرقي فاخر", "image": "/__l5e/assets-v1/450fda40-8dcb-4dcd-9812-294b5ccf77e2/mixed.jpg", "variant": "1 كجم", "unitPrice": 450, "qty": 1}], "subtotal": 1150, "delivery": 50, "discount": 0, "total": 1200, "status": "done", "source": "website", "createdAt": "2026-12-12T09:30:00.000Z", "history": [{"status": "new", "at": "2026-12-12T09:30:00.000Z", "by": "النظام"}]}'::jsonb),
('12580','{"id": "12580", "customer": "محمود سعيد", "phone": "+20 100 000 0000", "governorate": "القاهرة", "area": "القاهرة", "address": "عنوان تجريبي", "branch": "القاهرة", "payment": "cod", "items": [{"productId": "mixed-eastern", "name": "مشكل شرقي فاخر", "image": "/__l5e/assets-v1/450fda40-8dcb-4dcd-9812-294b5ccf77e2/mixed.jpg", "variant": "1 كجم", "unitPrice": 450, "qty": 1}], "subtotal": 400, "delivery": 50, "discount": 0, "total": 450, "status": "done", "source": "website", "createdAt": "2026-12-12T09:10:00.000Z", "history": [{"status": "new", "at": "2026-12-12T09:10:00.000Z", "by": "النظام"}]}'::jsonb);
CREATE TRIGGER validate_record BEFORE INSERT OR UPDATE ON public.shop_orders FOR EACH ROW EXECUTE FUNCTION public.validate_shop_record();
CREATE TRIGGER audit_record AFTER INSERT OR UPDATE ON public.shop_orders FOR EACH ROW EXECUTE FUNCTION public.record_shop_audit();
