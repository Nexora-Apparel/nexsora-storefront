"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildStoreProductPayload, buildStoreVariantPayload, validateCjSupplierVariants, validateConnectionRows } = require("../lib/cj/store-product-connection");
const product = { id:"b1447198-de19-4b90-ba66-c69735a9f899", name:"Example NEXSORA Product",
  description:"Example description", price_usd_cents:3799, dsers_sku:"NXS-EXAMPLE",
  variants:[{id:"89cee13a-535d-4db1-821c-b88c720bec1a",label:"Black",sku:"NXS-BLACK",priceUsdCents:3799},
    {id:"28642f55-b22c-4200-bfbf-bf467569819a",label:"Black and Green",sku:"NXS-BLACK-GREEN",priceUsdCents:3799}] };
const image="https://example.com/product.jpg";
const cjProductId="1528953811447066624", cjProductSku="CJJT1489057";
const mappings=[
 {store_variant_id:product.variants[0].id,supplier_variant_id:"1528953811564507136",supplier_variant_sku:"CJJT148905701AZ",supplier_cost_usd_cents:409},
 {store_variant_id:product.variants[1].id,supplier_variant_id:"1528953811568701440",supplier_variant_sku:"CJJT148905702BY",supplier_cost_usd_cents:409}
];
const detail={pid:cjProductId,productSku:cjProductSku,variants:[
 {vid:mappings[0].supplier_variant_id,variantSku:mappings[0].supplier_variant_sku,variantSellPrice:"4.09"},
 {vid:mappings[1].supplier_variant_id,variantSku:mappings[1].supplier_variant_sku,variantSellPrice:"4.09"}]};
test("builds a generic CJ product payload for a saved NEXSORA product",()=>{
 const payload=buildStoreProductPayload(product,image);assert.equal(payload.id,product.id);assert.equal(payload.priceMin,37.99);assert.equal(payload.priceCurrency,"USD");
});
test("builds CJ variant payloads from arbitrary exact NEXSORA variants",()=>{
 const payload=buildStoreVariantPayload({...product,_cjMappings:mappings},image,detail);
 assert.equal(payload.length,2);assert.equal(payload[0].sku,"NXS-BLACK-BLACK");assert.equal(payload[1].sku,"NXS-BLACK-GREEN-BLACK-AND-GREEN");
 assert.ok(payload.every(row=>row.productId===product.id));
});
test("rejects missing variants and invalid product images",()=>{
 assert.throws(()=>buildStoreVariantPayload({...product,variants:[]},image,detail),/cj_store_variants_invalid/);
 assert.throws(()=>buildStoreProductPayload(product,"http://example.com/a.jpg"),/cj_store_product_payload_invalid/);
});
test("requires live CJ product identity, exact variant IDs/SKUs and costs",()=>{
 assert.equal(validateCjSupplierVariants(detail,mappings,cjProductId,cjProductSku),true);
 assert.equal(validateCjSupplierVariants({...detail,productSku:"wrong"},mappings,cjProductId,cjProductSku),false);
 assert.equal(validateCjSupplierVariants(detail,[{...mappings[0],supplier_cost_usd_cents:999},mappings[1]],cjProductId,cjProductSku),false);
});
test("verifies every exact product and variant pair against the dynamic CJ product ID",()=>{
 const expected=mappings.map(m=>({platformProductId:product.id,platformVariantId:m.store_variant_id,cjVariantId:m.supplier_variant_id}));
 const rows=expected.map((m)=>({platformProductId:m.platformProductId,platformVariantId:m.platformVariantId,cjProductId,cjVariantId:m.cjVariantId}));
 assert.equal(validateConnectionRows(rows,expected,cjProductId),true);
 assert.equal(validateConnectionRows(rows,expected,"wrong"),false);
 assert.equal(validateConnectionRows(rows.slice(0,1),expected,cjProductId),false);
});
