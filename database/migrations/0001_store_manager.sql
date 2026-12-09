-- NEXSORA Store Manager — initial PostgreSQL schema
-- Apply only after the Neon database is provisioned and DATABASE_URL is configured.
-- PostgreSQL 17. All monetary values are integer USD cents.
-- No seed data, fake reviews, sample customer records, or default admin credentials.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE product_category AS ENUM ('home', 'lifestyle', 'personal-care');
CREATE TYPE product_stock_status AS ENUM ('in-stock', 'out-of-stock', 'preorder');
CREATE TYPE product_publish_status AS ENUM ('draft', 'published', 'archived');
CREATE TYPE order_status AS ENUM ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded');
CREATE TYPE review_status AS ENUM ('pending', 'published', 'rejected', 'flagged');
CREATE TYPE review_verification_status AS ENUM ('verified-purchase', 'unverified');
CREATE TYPE support_thread_status AS ENUM ('open', 'waiting', 'closed');
CREATE TYPE support_message_direction AS ENUM ('inbound', 'outbound');

CREATE TABLE admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'manager')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX admin_sessions_user_expiry_idx ON admin_sessions(admin_user_id, expires_at);

CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  category product_category NOT NULL,
  price_usd_cents integer NOT NULL CHECK (price_usd_cents > 0),
  compare_at_usd_cents integer CHECK (compare_at_usd_cents IS NULL OR compare_at_usd_cents >= price_usd_cents),
  stock_status product_stock_status NOT NULL DEFAULT 'out-of-stock',
  publish_status product_publish_status NOT NULL DEFAULT 'draft',
  featured boolean NOT NULL DEFAULT false,
  supplier_reference text,
  supplier_cost_usd_cents integer CHECK (supplier_cost_usd_cents IS NULL OR supplier_cost_usd_cents >= 0),
  supplier_verified_at timestamptz,
  shipping_verified_at timestamptz,
  image_rights_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CHECK (publish_status <> 'published' OR (
    supplier_verified_at IS NOT NULL
    AND shipping_verified_at IS NOT NULL
    AND image_rights_verified_at IS NOT NULL
  ))
);
CREATE INDEX products_public_listing_idx ON products(publish_status, category, featured, created_at DESC);

CREATE TABLE product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  storage_key text NOT NULL UNIQUE,
  public_url text NOT NULL,
  alt_text text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  rights_source text NOT NULL,
  rights_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_images_product_order_idx ON product_images(product_id, sort_order);

CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_email text NOT NULL,
  customer_name text,
  currency char(3) NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  subtotal_usd_cents integer NOT NULL CHECK (subtotal_usd_cents >= 0),
  shipping_usd_cents integer NOT NULL DEFAULT 0 CHECK (shipping_usd_cents >= 0),
  tax_usd_cents integer NOT NULL DEFAULT 0 CHECK (tax_usd_cents >= 0),
  total_usd_cents integer NOT NULL CHECK (total_usd_cents >= 0),
  status order_status NOT NULL DEFAULT 'pending',
  paystack_reference text UNIQUE,
  payment_verified_at timestamptz,
  shipping_address jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_email_created_idx ON orders(customer_email, created_at DESC);
CREATE INDEX orders_status_created_idx ON orders(status, created_at DESC);

CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  product_slug_snapshot text NOT NULL,
  unit_price_usd_cents integer NOT NULL CHECK (unit_price_usd_cents >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  line_total_usd_cents integer NOT NULL CHECK (line_total_usd_cents >= 0)
);
CREATE INDEX order_items_order_idx ON order_items(order_id);

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text text NOT NULL,
  status review_status NOT NULL DEFAULT 'pending',
  verification_status review_verification_status NOT NULL DEFAULT 'unverified',
  verified_at timestamptz,
  owner_reply text,
  owner_replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (verification_status = 'verified-purchase' AND order_id IS NOT NULL AND verified_at IS NOT NULL)
    OR verification_status = 'unverified'
  )
);
CREATE INDEX reviews_public_product_idx ON reviews(product_id, status, created_at DESC);
CREATE INDEX reviews_moderation_idx ON reviews(status, created_at DESC);

CREATE TABLE support_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_email text NOT NULL,
  customer_name text,
  subject text NOT NULL,
  status support_thread_status NOT NULL DEFAULT 'open',
  source text NOT NULL DEFAULT 'email' CHECK (source IN ('email', 'web', 'whatsapp')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_threads_status_updated_idx ON support_threads(status, updated_at DESC);

CREATE TABLE support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES support_threads(id) ON DELETE CASCADE,
  direction support_message_direction NOT NULL,
  body text NOT NULL,
  external_message_id text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_thread_created_idx ON support_messages(thread_id, created_at);

CREATE TABLE store_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key text NOT NULL UNIQUE CHECK (policy_key IN ('shipping', 'returns', 'privacy', 'terms', 'contact')),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  is_published boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_admin_id uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  request_id text,
  ip_address inet,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_created_idx ON audit_events(created_at DESC);
CREATE INDEX audit_events_entity_idx ON audit_events(entity_type, entity_id, created_at DESC);

-- Deliberately no public write policies or anonymous database roles are created here.
-- All writes must go through authenticated server-side API handlers.
