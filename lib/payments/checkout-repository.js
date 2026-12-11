"use strict";

const { randomUUID } = require("node:crypto");

function createCheckoutRepository(sql) {
  if (typeof sql !== "function") throw new TypeError("A Neon SQL client is required");

  return {
    async getCatalogueRows(productIds) {
      if (!Array.isArray(productIds) || productIds.length < 1) throw new TypeError("Product IDs are required");
      return sql`
        SELECT id, name, slug, publish_status::text AS publish_status,
          stock_status::text AS stock_status, price_usd_cents, variants
        FROM products
        WHERE id = ANY(${productIds}::uuid[])
      `;
    },

    async findByIdempotencyKey(idempotencyKey) {
      const rows = await sql`
        SELECT o.id AS "orderId", o.order_number AS "orderNumber",
          o.status::text AS "orderStatus", pa.id AS "paymentAttemptId",
          pa.provider, pa.provider_reference AS "providerReference",
          pa.currency, pa.amount_minor AS "amountMinor", pa.status AS "paymentStatus",
          pa.checkout_url AS "checkoutUrl"
        FROM payment_attempts pa
        JOIN orders o ON o.id = pa.order_id
        WHERE pa.idempotency_key = ${idempotencyKey}
        LIMIT 1
      `;
      return rows[0] || null;
    },

    async findByProviderReference(reference) {
      const rows = await sql`
        SELECT o.id AS "orderId", o.order_number AS "orderNumber",
          o.status::text AS "orderStatus", pa.id AS "paymentAttemptId",
          pa.provider, pa.provider_reference AS "providerReference",
          pa.provider_transaction_id AS "providerTransactionId",
          pa.currency, pa.amount_minor AS "amountMinor", pa.status AS "paymentStatus",
          pa.checkout_url AS "checkoutUrl"
        FROM payment_attempts pa
        JOIN orders o ON o.id = pa.order_id
        WHERE pa.provider_reference = ${reference}
        LIMIT 1
      `;
      return rows[0] || null;
    },

    async markPaymentSuccessful({ reference, provider, transactionId }) {
      const rows = await sql`
        WITH updated_attempt AS (
          UPDATE payment_attempts
          SET status = 'successful',
              provider_transaction_id = ${transactionId},
              verified_at = now(),
              updated_at = now()
          WHERE provider_reference = ${reference}
            AND provider = ${provider}
            AND status IN ('pending', 'initiated')
          RETURNING order_id
        ),
        updated_order AS (
          UPDATE orders
          SET status = 'paid'::order_status,
              payment_verified_at = now(),
              paystack_reference = CASE WHEN ${provider} = 'paystack' THEN ${reference} ELSE paystack_reference END,
              updated_at = now()
          WHERE id = (SELECT order_id FROM updated_attempt)
            AND status = 'pending'::order_status
          RETURNING id
        )
        SELECT updated_attempt.order_id AS "orderId"
        FROM updated_attempt
      `;
      return rows[0] || null;
    },

    async setCheckoutUrl(paymentAttemptId, checkoutUrl) {
      const rows = await sql`
        UPDATE payment_attempts
        SET checkout_url = ${checkoutUrl}, status = 'initiated', updated_at = now()
        WHERE id = ${paymentAttemptId}::uuid AND status = 'pending'
        RETURNING id AS "paymentAttemptId", checkout_url AS "checkoutUrl", status
      `;
      if (!rows.length) throw new Error("payment_attempt_update_failed");
      return rows[0];
    },

    async createPendingOrder(order) {
      const reference = (order.provider === "paystack" ? "nxp-" : "nxf-") + randomUUID().replace(/-/g, "");
      const fx = order.fxSnapshot;
      const lineSnapshots = order.lines.map(line => ({
        product_id: line.productId,
        product_name: line.productName,
        product_slug: line.productSlug,
        unit_price_usd_cents: line.unitPriceUsdCents,
        quantity: line.quantity,
        line_total_usd_cents: line.lineTotalUsdCents,
        variant_id: line.variantId,
        variant_label: line.variantLabel,
        variant_sku: line.variantSku
      }));
      try {
        const rows = await sql`
          WITH new_order AS (
            INSERT INTO orders (
              order_number, customer_email, customer_name, customer_phone, currency,
              subtotal_usd_cents, shipping_usd_cents, tax_usd_cents, total_usd_cents,
              status, shipping_address, payment_currency,
              payment_subtotal_minor, payment_shipping_minor, payment_tax_minor, payment_total_minor,
              fx_rate, fx_source, fx_quoted_at, fx_rounding_rule
            )
            VALUES (
              ${order.orderNumber}, ${order.customer.email}, ${order.customer.name}, ${order.customer.phone}, 'USD',
              ${order.subtotalUsdCents}, ${order.shippingUsdCents}, ${order.taxUsdCents}, ${order.totalUsdCents},
              'pending', ${JSON.stringify(order.customer.shippingAddress)}::jsonb, ${order.paymentCurrency},
              ${order.paymentSubtotalMinor}, ${order.paymentShippingMinor}, ${order.paymentTaxMinor}, ${order.paymentTotalMinor},
              ${fx?.rate || null}, ${fx?.source || null}, ${fx?.quotedAt || null}, ${fx?.roundingRule || null}
            )
            RETURNING id
          ),
          inserted_items AS (
            INSERT INTO order_items (
              order_id, product_id, product_name_snapshot, product_slug_snapshot,
              unit_price_usd_cents, quantity, line_total_usd_cents,
              product_variant_id_snapshot, variant_label_snapshot, variant_sku_snapshot
            )
            SELECT new_order.id, line.product_id::uuid, line.product_name, line.product_slug,
              line.unit_price_usd_cents, line.quantity, line.line_total_usd_cents,
              line.variant_id, line.variant_label, line.variant_sku
            FROM new_order
            CROSS JOIN jsonb_to_recordset(${JSON.stringify(lineSnapshots)}::jsonb) AS line(
              product_id text, product_name text, product_slug text,
              unit_price_usd_cents integer, quantity integer, line_total_usd_cents integer,
              variant_id text, variant_label text, variant_sku text
            )
            RETURNING id
          ),
          inserted_attempt AS (
            INSERT INTO payment_attempts (
              order_id, provider, provider_reference, amount_minor, currency,
              status, idempotency_key, provider_metadata
            )
            SELECT new_order.id, ${order.provider}, ${reference},
              ${order.paymentTotalMinor}, ${order.paymentCurrency},
              'pending', ${order.idempotencyKey},
              ${JSON.stringify({
                orderNumber: order.orderNumber,
                shippingPolicyVersion: order.shippingPolicyVersion,
                taxPolicyVersion: order.taxPolicyVersion,
                fxPolicyVersion: fx?.policyVersion || null
              })}::jsonb
            FROM new_order
            RETURNING id, order_id, provider_reference
          )
          SELECT inserted_attempt.order_id AS "orderId",
            inserted_attempt.id AS "paymentAttemptId",
            inserted_attempt.provider_reference AS "providerReference",
            (SELECT count(*)::integer FROM inserted_items) AS "itemCount"
          FROM inserted_attempt
        `;
        if (!rows.length || rows[0].itemCount !== order.lines.length) {
          throw new Error("pending_order_persistence_incomplete");
        }
        return rows[0];
      } catch (error) {
        if (error?.code === "23505") {
          const existing = await this.findByIdempotencyKey(order.idempotencyKey);
          if (existing) return existing;
        }
        throw error;
      }
    }
  };
}

module.exports = { createCheckoutRepository };
"use strict";

const { randomUUID } = require("node:crypto");

function createCheckoutRepository(sql) {
  if (typeof sql !== "function") throw new TypeError("A Neon SQL client is required");

  return {
    async getCatalogueRows(productIds) {
      if (!Array.isArray(productIds) || productIds.length < 1) throw new TypeError("Product IDs are required");
      return sql`
        SELECT id, name, slug, publish_status::text AS publish_status,
          stock_status::text AS stock_status, price_usd_cents, variants
        FROM products
        WHERE id = ANY(${productIds}::uuid[])
      `;
    },

    async findByIdempotencyKey(idempotencyKey) {
      const rows = await sql`
        SELECT o.id AS "orderId", o.order_number AS "orderNumber",
          o.status::text AS "orderStatus", pa.id AS "paymentAttemptId",
          pa.provider, pa.provider_reference AS "providerReference",
          pa.currency, pa.amount_minor AS "amountMinor", pa.status AS "paymentStatus",
          pa.checkout_url AS "checkoutUrl"
        FROM payment_attempts pa
        JOIN orders o ON o.id = pa.order_id
        WHERE pa.idempotency_key = ${idempotencyKey}
        LIMIT 1
      `;
      return rows[0] || null;
    },

    async findByProviderReference(reference) {
      const rows = await sql`
        SELECT o.id AS "orderId", o.order_number AS "orderNumber",
          o.status::text AS "orderStatus", pa.id AS "paymentAttemptId",
          pa.provider, pa.provider_reference AS "providerReference",
          pa.provider_transaction_id AS "providerTransactionId",
          pa.currency, pa.amount_minor AS "amountMinor", pa.status AS "paymentStatus",
          pa.checkout_url AS "checkoutUrl"
        FROM payment_attempts pa
        JOIN orders o ON o.id = pa.order_id
        WHERE pa.provider_reference = ${reference}
        LIMIT 1
      `;
      return rows[0] || null;
    },

    async markPaymentSuccessful({ reference, provider, transactionId }) {
      const rows = await sql`
        WITH updated_attempt AS (
          UPDATE payment_attempts
          SET status = 'successful',
              provider_transaction_id = ${transactionId},
              verified_at = now(),
              updated_at = now()
          WHERE provider_reference = ${reference}
            AND provider = ${provider}
            AND status IN ('pending', 'initiated')
          RETURNING order_id
        ),
        updated_order AS (
          UPDATE orders
          SET status = 'paid'::order_status,
              payment_verified_at = now(),
              paystack_reference = CASE WHEN ${provider} = 'paystack' THEN ${reference} ELSE paystack_reference END,
              updated_at = now()
          WHERE id = (SELECT order_id FROM updated_attempt)
            AND status = 'pending'::order_status
          RETURNING id
        )
        SELECT updated_attempt.order_id AS "orderId"
        FROM updated_attempt
      `;
      return rows[0] || null;
    },

    async setCheckoutUrl(paymentAttemptId, checkoutUrl) {
      const rows = await sql`
        UPDATE payment_attempts
        SET checkout_url = ${checkoutUrl}, status = 'initiated', updated_at = now()
        WHERE id = ${paymentAttemptId}::uuid AND status = 'pending'
        RETURNING id AS "paymentAttemptId", checkout_url AS "checkoutUrl", status
      `;
      if (!rows.length) throw new Error("payment_attempt_update_failed");
      return rows[0];
    },

    async createPendingOrder(order) {
      const reference = (order.provider === "paystack" ? "nxp-" : "nxf-") + randomUUID().replace(/-/g, "");
      const fx = order.fxSnapshot;
      const lineSnapshots = order.lines.map(line => ({
        product_id: line.productId,
        product_name: line.productName,
        product_slug: line.productSlug,
        unit_price_usd_cents: line.unitPriceUsdCents,
        quantity: line.quantity,
        line_total_usd_cents: line.lineTotalUsdCents,
        variant_id: line.variantId,
        variant_label: line.variantLabel,
        variant_sku: line.variantSku
      }));
      try {
        const rows = await sql`
          WITH new_order AS (
            INSERT INTO orders (
              order_number, customer_email, customer_name, customer_phone, currency,
              subtotal_usd_cents, shipping_usd_cents, tax_usd_cents, total_usd_cents,
              status, shipping_address, payment_currency,
              payment_subtotal_minor, payment_shipping_minor, payment_tax_minor, payment_total_minor,
              fx_rate, fx_source, fx_quoted_at, fx_rounding_rule
            )
            VALUES (
              ${order.orderNumber}, ${order.customer.email}, ${order.customer.name}, ${order.customer.phone}, 'USD',
              ${order.subtotalUsdCents}, ${order.shippingUsdCents}, ${order.taxUsdCents}, ${order.totalUsdCents},
              'pending', ${JSON.stringify(order.customer.shippingAddress)}::jsonb, ${order.paymentCurrency},
              ${order.paymentSubtotalMinor}, ${order.paymentShippingMinor}, ${order.paymentTaxMinor}, ${order.paymentTotalMinor},
              ${fx?.rate || null}, ${fx?.source || null}, ${fx?.quotedAt || null}, ${fx?.roundingRule || null}
            )
            RETURNING id
          ),
          inserted_items AS (
            INSERT INTO order_items (
              order_id, product_id, product_name_snapshot, product_slug_snapshot,
              unit_price_usd_cents, quantity, line_total_usd_cents,
              product_variant_id_snapshot, variant_label_snapshot, variant_sku_snapshot
            )
            SELECT new_order.id, line.product_id::uuid, line.product_name, line.product_slug,
              line.unit_price_usd_cents, line.quantity, line.line_total_usd_cents,
              line.variant_id, line.variant_label, line.variant_sku
            FROM new_order
            CROSS JOIN jsonb_to_recordset(${JSON.stringify(lineSnapshots)}::jsonb) AS line(
              product_id text, product_name text, product_slug text,
              unit_price_usd_cents integer, quantity integer, line_total_usd_cents integer,
              variant_id text, variant_label text, variant_sku text
            )
            RETURNING id
          ),
          inserted_attempt AS (
            INSERT INTO payment_attempts (
              order_id, provider, provider_reference, amount_minor, currency,
              status, idempotency_key, provider_metadata
            )
            SELECT new_order.id, ${order.provider}, ${reference},
              ${order.paymentTotalMinor}, ${order.paymentCurrency},
              'pending', ${order.idempotencyKey},
              ${JSON.stringify({
                orderNumber: order.orderNumber,
                shippingPolicyVersion: order.shippingPolicyVersion,
                taxPolicyVersion: order.taxPolicyVersion,
                fxPolicyVersion: fx?.policyVersion || null
              })}::jsonb
            FROM new_order
            RETURNING id, order_id, provider_reference
          )
          SELECT inserted_attempt.order_id AS "orderId",
            inserted_attempt.id AS "paymentAttemptId",
            inserted_attempt.provider_reference AS "providerReference",
            (SELECT count(*)::integer FROM inserted_items) AS "itemCount"
          FROM inserted_attempt
        `;
        if (!rows.length || rows[0].itemCount !== order.lines.length) {
          throw new Error("pending_order_persistence_incomplete");
        }
        return rows[0];
      } catch (error) {
        if (error?.code === "23505") {
          const existing = await this.findByIdempotencyKey(order.idempotencyKey);
          if (existing) return existing;
        }
        throw error;
      }
    }
  };
}

module.exports = { createCheckoutRepository };
"use strict";

const { randomUUID } = require("node:crypto");

function createCheckoutRepository(sql) {
  if (typeof sql !== "function") throw new TypeError("A Neon SQL client is required");

  return {
    async getCatalogueRows(productIds) {
      if (!Array.isArray(productIds) || productIds.length < 1) throw new TypeError("Product IDs are required");
      return sql`
        SELECT id, name, slug, publish_status::text AS publish_status,
          stock_status::text AS stock_status, price_usd_cents, variants
        FROM products
        WHERE id = ANY(${productIds}::uuid[])
      `;
    },

    async findByIdempotencyKey(idempotencyKey) {
      const rows = await sql`
        SELECT o.id AS "orderId", o.order_number AS "orderNumber",
          o.status::text AS "orderStatus", pa.id AS "paymentAttemptId",
          pa.provider, pa.provider_reference AS "providerReference",
          pa.currency, pa.amount_minor AS "amountMinor", pa.status AS "paymentStatus",
          pa.checkout_url AS "checkoutUrl"
        FROM payment_attempts pa
        JOIN orders o ON o.id = pa.order_id
        WHERE pa.idempotency_key = ${idempotencyKey}
        LIMIT 1
      `;
      return rows[0] || null;
    },

    async findByProviderReference(reference) {
      const rows = await sql`
        SELECT o.id AS "orderId", o.order_number AS "orderNumber",
          o.status::text AS "orderStatus", pa.id AS "paymentAttemptId",
          pa.provider, pa.provider_reference AS "providerReference",
          pa.provider_transaction_id AS "providerTransactionId",
          pa.currency, pa.amount_minor AS "amountMinor", pa.status AS "paymentStatus",
          pa.checkout_url AS "checkoutUrl"
        FROM payment_attempts pa
        JOIN orders o ON o.id = pa.order_id
        WHERE pa.provider_reference = ${reference}
        LIMIT 1
      `;
      return rows[0] || null;
    },

    async markPaymentSuccessful({ reference, provider, transactionId }) {
      const rows = await sql`
        WITH updated_attempt AS (
          UPDATE payment_attempts
          SET status = 'successful',
              provider_transaction_id = ${transactionId},
              verified_at = now(),
              updated_at = now()
          WHERE provider_reference = ${reference}
            AND provider = ${provider}
            AND status IN ('pending', 'initiated')
          RETURNING order_id
        ),
        updated_order AS (
          UPDATE orders
          SET status = 'paid'::order_status,
              payment_verified_at = now(),
              paystack_reference = CASE WHEN ${provider} = 'paystack' THEN ${reference} ELSE paystack_reference END,
              updated_at = now()
          WHERE id = (SELECT order_id FROM updated_attempt)
            AND status = 'pending'::order_status
          RETURNING id
        )
        SELECT updated_attempt.order_id AS "orderId"
        FROM updated_attempt
      `;
      return rows[0] || null;
    },

    async setCheckoutUrl(paymentAttemptId, checkoutUrl) {
      const rows = await sql`
        UPDATE payment_attempts
        SET checkout_url = ${checkoutUrl}, status = 'initiated', updated_at = now()
        WHERE id = ${paymentAttemptId}::uuid AND status = 'pending'
        RETURNING id AS "paymentAttemptId", checkout_url AS "checkoutUrl", status
      `;
      if (!rows.length) throw new Error("payment_attempt_update_failed");
      return rows[0];
    },

    async createPendingOrder(order) {
      const reference = (order.provider === "paystack" ? "nxp-" : "nxf-") + randomUUID().replace(/-/g, "");
      const fx = order.fxSnapshot;
      const lineSnapshots = order.lines.map(line => ({
        product_id: line.productId,
        product_name: line.productName,
        product_slug: line.productSlug,
        unit_price_usd_cents: line.unitPriceUsdCents,
        quantity: line.quantity,
        line_total_usd_cents: line.lineTotalUsdCents,
        variant_id: line.variantId,
        variant_label: line.variantLabel,
        variant_sku: line.variantSku
      }));
      try {
        const rows = await sql`
          WITH new_order AS (
            INSERT INTO orders (
              order_number, customer_email, customer_name, customer_phone, currency,
              subtotal_usd_cents, shipping_usd_cents, tax_usd_cents, total_usd_cents,
              status, shipping_address, payment_currency,
              payment_subtotal_minor, payment_shipping_minor, payment_tax_minor, payment_total_minor,
              fx_rate, fx_source, fx_quoted_at, fx_rounding_rule
            )
            VALUES (
              ${order.orderNumber}, ${order.customer.email}, ${order.customer.name}, ${order.customer.phone}, 'USD',
              ${order.subtotalUsdCents}, ${order.shippingUsdCents}, ${order.taxUsdCents}, ${order.totalUsdCents},
              'pending', ${JSON.stringify(order.customer.shippingAddress)}::jsonb, ${order.paymentCurrency},
              ${order.paymentSubtotalMinor}, ${order.paymentShippingMinor}, ${order.paymentTaxMinor}, ${order.paymentTotalMinor},
              ${fx?.rate || null}, ${fx?.source || null}, ${fx?.quotedAt || null}, ${fx?.roundingRule || null}
            )
            RETURNING id
          ),
          inserted_items AS (
            INSERT INTO order_items (
              order_id, product_id, product_name_snapshot, product_slug_snapshot,
              unit_price_usd_cents, quantity, line_total_usd_cents,
              product_variant_id_snapshot, variant_label_snapshot, variant_sku_snapshot
            )
            SELECT new_order.id, line.product_id::uuid, line.product_name, line.product_slug,
              line.unit_price_usd_cents, line.quantity, line.line_total_usd_cents,
              line.variant_id, line.variant_label, line.variant_sku
            FROM new_order
            CROSS JOIN jsonb_to_recordset(${JSON.stringify(lineSnapshots)}::jsonb) AS line(
              product_id text, product_name text, product_slug text,
              unit_price_usd_cents integer, quantity integer, line_total_usd_cents integer,
              variant_id text, variant_label text, variant_sku text
            )
            RETURNING id
          ),
          inserted_attempt AS (
            INSERT INTO payment_attempts (
              order_id, provider, provider_reference, amount_minor, currency,
              status, idempotency_key, provider_metadata
            )
            SELECT new_order.id, ${order.provider}, ${reference},
              ${order.paymentTotalMinor}, ${order.paymentCurrency},
              'pending', ${order.idempotencyKey},
              ${JSON.stringify({
                orderNumber: order.orderNumber,
                shippingPolicyVersion: order.shippingPolicyVersion,
                taxPolicyVersion: order.taxPolicyVersion,
                fxPolicyVersion: fx?.policyVersion || null
              })}::jsonb
            FROM new_order
            RETURNING id, order_id, provider_reference
          )
          SELECT inserted_attempt.order_id AS "orderId",
            inserted_attempt.id AS "paymentAttemptId",
            inserted_attempt.provider_reference AS "providerReference",
            (SELECT count(*)::integer FROM inserted_items) AS "itemCount"
          FROM inserted_attempt
        `;
        if (!rows.length || rows[0].itemCount !== order.lines.length) {
          throw new Error("pending_order_persistence_incomplete");
        }
        return rows[0];
      } catch (error) {
        if (error?.code === "23505") {
          const existing = await this.findByIdempotencyKey(order.idempotencyKey);
          if (existing) return existing;
        }
        throw error;
      }
    }
  };
}

module.exports = { createCheckoutRepository };
