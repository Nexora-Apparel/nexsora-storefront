-- NEXSORA customer-facing policy defaults.
-- Insert only missing policy keys; preserve any policy content already managed by the owner.
-- This makes a clean Production database launch-ready without overwriting Preview or owner edits.

INSERT INTO public.store_policies (policy_key, title, body, is_published)
VALUES
(
  'shipping',
  'Shipping & Delivery',
  $$NEXSORA offers free delivery. Customers will not be charged a separate delivery fee at checkout. Free delivery is available where the selected product can be shipped to the customer's destination. Product and destination restrictions may apply.

Our standard delivery estimate is 1–14 days. Actual delivery may take longer depending on the destination, supplier processing, transport, customs inspections, carrier capacity, weather, public holidays or other circumstances outside NEXSORA's reasonable control. Any product- or destination-specific estimate shown before purchase takes precedence over this general estimate.

Some orders are processed and dispatched by an external supplier or fulfilment partner. Processing, dispatch and transit are separate stages. Where tracking is available, NEXSORA will share the tracking details once they have been provided.

Depending on the destination country's rules, an order may be subject to import duties, taxes or customs-clearance charges. These charges are separate from NEXSORA's free-delivery offer. Any applicable charges and responsibility for payment will be communicated before purchase where required by law.

If your order is delayed, appears to be lost, arrives damaged, or its tracking information stops updating, contact NEXSORA and include your order number. We will review the available order and carrier information and advise you on the next steps.

NEXSORA welcomes customers from the United States, Europe, Australia, Africa and other international markets. However, this does not mean every product can be delivered to every country or address. Orders may be declined or cancelled if the supplier or carrier cannot serve the destination. Any resulting cancellation or refund will be handled in accordance with applicable law.$$,
  true
),
(
  'returns',
  'Returns & Refunds',
  $$Please contact NEXSORA before sending any item back. Our team will review your request and provide the return procedure, including the correct return destination and any instructions you need to follow.

Do not send an item directly to a supplier, warehouse or other address without receiving return instructions from NEXSORA. Return locations may vary, so a return address will be provided individually when required.

For returns approved by NEXSORA, customers are responsible for return shipping costs unless applicable consumer law requires NEXSORA to cover them or NEXSORA confirms a different arrangement in writing. Please contact NEXSORA and wait for return instructions before sending an item.

To request a return or refund, contact NEXSORA with your order number, a brief explanation of the issue or reason for the request, and clear photographs or other supporting information where relevant, particularly for damaged, faulty, incomplete or incorrect items.

Our current customer-service request period is 30 days from delivery. This period does not limit or replace any longer cancellation, return, repair, replacement or refund rights that may apply under the consumer laws of your country.

Each request is reviewed based on the circumstances, the condition of the item, the order and delivery information, and applicable consumer law. If a refund is approved, NEXSORA will confirm the approved amount and the refund method.

Where supported, refunds are generally issued to the original payment method. The time it takes for the funds to appear depends on the payment provider or bank.

If an item is damaged, faulty, unsafe, incomplete or materially different from the item ordered, contact us promptly so we can review the issue and explain the available remedy. Nothing in this policy removes any consumer right that cannot legally be excluded.$$,
  true
),
(
  'privacy',
  'Privacy Notice',
  $$NEXSORA may collect information needed to operate the online store, process and support orders, respond to enquiries, protect the store and meet legal obligations. Depending on how you use the store, this may include your name, email address, telephone number, delivery address, order details, support correspondence, and relevant device or website-usage information.

We use personal information, as appropriate, to process and manage orders and delivery; respond to customer-service, return and refund requests; provide order updates and relevant support; maintain store security and help prevent fraud or misuse; operate, maintain and improve the online store; and meet applicable legal, accounting and regulatory requirements.

To complete an order or provide a requested service, NEXSORA may share relevant information with suppliers, fulfilment partners, warehouses, delivery carriers, payment providers and technical or security service providers. Information is shared only where reasonably necessary for the relevant service, subject to applicable legal requirements.

Payment transactions are handled by the relevant payment provider. Do not send full payment-card numbers, card security codes, banking passwords or one-time authentication codes to NEXSORA by email, WhatsApp or other support channels.

The website may use essential cookies or similar technologies to support core functions, security, shopping-cart features and user preferences. Where analytics or advertising technologies are used, information about them and any required consent choices will be provided in accordance with applicable law.

NEXSORA retains personal information for as long as reasonably necessary for the purposes described in this notice, including order administration, customer support, accounting, dispute resolution, fraud prevention and legal compliance. Retention periods may vary depending on the type of information and applicable legal requirements.

We use reasonable technical and organisational measures to protect personal information. However, no method of online transmission or electronic storage can be guaranteed to be completely secure.

Depending on the laws that apply to you, you may have the right to request access to, correction of, deletion of or a copy of your personal information, or to object to or restrict certain processing. You may contact NEXSORA through the support details on our website to make a privacy request. We may need to verify your identity before acting on a request and may retain certain information where required or permitted by law.$$,
  true
),
(
  'terms',
  'Terms of Service',
  $$These terms apply to your use of the NEXSORA online store and to enquiries and orders placed through it. You agree to use the website lawfully and not to interfere with its security, functionality or availability, or the rights of other users.

We make reasonable efforts to ensure that product descriptions, images, specifications, prices and availability are accurate. Product colours and appearance may vary depending on your screen and device. Product specifications and availability may also change if a supplier updates or discontinues an item.

If a material change affects an order, NEXSORA will contact you and explain the available options. Products remain subject to availability and destination-level delivery eligibility.

The prices shown at checkout are the amounts charged by NEXSORA for the order. Under the current pricing configuration, NEXSORA does not add a separate delivery fee, foreign-exchange markup or store-applied checkout tax. Where currency conversion is required, the applicable rate and final charge currency will be shown before payment. A bank or payment provider may independently apply charges outside NEXSORA's control. Import duties, customs taxes or clearance charges imposed by destination authorities may apply as described in the Shipping & Delivery policy; these are not delivery fees charged by NEXSORA.

NEXSORA offers free delivery where the selected product can be shipped to the customer's destination. Customs duties, import taxes or clearance charges may still apply as described in the Shipping & Delivery policy.

Orders are subject to product availability, delivery eligibility, payment authorisation and order confirmation. An order acknowledgement does not necessarily mean that payment has been accepted or that the order has been dispatched.

If NEXSORA cannot fulfil an order, we will notify you and handle any cancellation and refund in accordance with applicable law and the relevant payment provider's rules.

You are responsible for providing accurate delivery and contact information and for notifying NEXSORA promptly if you identify an error. Incorrect or incomplete details may affect delivery. This does not limit any rights or remedies that cannot legally be excluded.

Nothing in these terms excludes, restricts or replaces any consumer guarantee, statutory right, remedy or liability that cannot lawfully be excluded or restricted in your country. If any part of these terms conflicts with mandatory consumer protection law, the applicable law will prevail.$$,
  true
),
(
  'contact',
  'Contact & Customer Support',
  $$For questions about products, orders, delivery, returns, refunds or privacy, contact NEXSORA at hello@shopnexsora.store or through the WhatsApp link published on our official website.

You can also use the website contact form. When contacting us about an order, include your order number and a clear description of the issue. For all return requests, contact NEXSORA first and wait for the return instructions before sending an item.

For your security, never send payment-card details, card security codes, passwords or one-time authentication codes through customer-support channels.$$,
  true
)
ON CONFLICT (policy_key) DO NOTHING;
