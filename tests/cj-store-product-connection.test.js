"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeStoreVariants, normalizeStoreMappings, getNativeConnectionConfig, selectDispatchOrigin, buildStoreProductPayload, buildStoreVariantPayload,
  validateCjSupplierVariants, validateConnectionRows } = require("../lib/cj/store-product-connection");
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
 assert.equal(payload.length,2);assert.equal(payload[0].sku,"NXS-BLACK");assert.equal(payload[1].sku,"NXS-BLACK-GREEN");
 assert.ok(payload.every(row=>row.productId===product.id));
});
test("normalizes products without explicit variants to one stable default option",()=>{
 const simple={...product,variants:[]};const variants=normalizeStoreVariants(simple);
 assert.equal(variants.length,1);assert.equal(variants[0].id,simple.id);assert.equal(variants[0].label,"Default");
 const implicitMapping={store_variant_id:null,supplier_product_id:cjProductId,supplier_product_sku:cjProductSku,
   supplier_variant_id:mappings[0].supplier_variant_id,supplier_variant_sku:mappings[0].supplier_variant_sku,
   supplier_cost_usd_cents:409,mapping_status:"pending",warehouse_country:"CN"};
 const normalized=normalizeStoreMappings(simple,[implicitMapping]);
 assert.equal(normalized.length,1);assert.equal(normalized[0].store_variant_id,simple.id);
 const payload=buildStoreVariantPayload({...simple,variants,_cjMappings:normalized},image,detail);
 assert.equal(payload.length,1);assert.equal(payload[0].id,simple.id);assert.equal(payload[0].title,"Default");
});
test("rejects missing or ambiguous default-option supplier mappings",()=>{
 const simple={...product,variants:[]};
 assert.equal(normalizeStoreMappings(simple,[]),null);
 assert.equal(normalizeStoreMappings(simple,[mappings[0],mappings[1]]),null);
});
test("rejects invalid product images",()=>{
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

test("selects origin-specific CJ native connection area and validated logistics",()=>{
 assert.deepEqual(getNativeConnectionConfig("CN"),{defaultArea:1,logistics:"CJPacket SP Sensitive"});
 assert.deepEqual(getNativeConnectionConfig("US"),{defaultArea:2,logistics:"USPS+"});
 assert.equal(getNativeConnectionConfig("GB"),null);
});
test("normalizes the implicit mapping against the original variantless product shape",()=>{
 const simple={...product,variants:[]};
 const synthetic={...simple,variants:normalizeStoreVariants(simple)};
 const mapping={store_variant_id:null,supplier_product_id:cjProductId,supplier_product_sku:cjProductSku,
   supplier_variant_id:mappings[0].supplier_variant_id,supplier_variant_sku:mappings[0].supplier_variant_sku,
   supplier_cost_usd_cents:409,mapping_status:"pending",warehouse_country:"CN"};
 assert.equal(normalizeStoreMappings({...synthetic,variants:[]},[mapping])[0].store_variant_id,simple.id);
});

test("accepts CJ warehouse or factory inventory in any supported region and chooses the strongest stocked origin",()=>{
 const selected=selectDispatchOrigin({variantInventories:[{vid:"v1",inventory:[
  {countryCode:"CN",totalInventory:14481,cjInventory:0,factoryInventory:14481},
  {countryCode:"US",totalInventory:916,cjInventory:916,factoryInventory:0}
 ]}]},[{supplier_variant_id:"v1",warehouse_country:"US"}]);
 assert.equal(selected.countryCode,"CN");
 assert.equal(selected.total,14481);
 assert.equal(selected.factory,14481);
 assert.equal(selected.cj,0);
});
test("requires every mapped CJ variant to have stock in one common supported region",()=>{
 const mappings=[{supplier_variant_id:"v1"},{supplier_variant_id:"v2"}];
 const shared=selectDispatchOrigin({variantInventories:[
  {vid:"v1",inventory:[{countryCode:"CN",factoryInventory:10,cjInventory:0},{countryCode:"US",factoryInventory:0,cjInventory:5}]},
  {vid:"v2",inventory:[{countryCode:"US",factoryInventory:0,cjInventory:7}]}
 ]},mappings);
 assert.equal(shared.countryCode,"US");
 assert.equal(shared.total,12);
 const splitOnly=selectDispatchOrigin({variantInventories:[
  {vid:"v1",inventory:[{countryCode:"CN",factoryInventory:10,cjInventory:0}]},
  {vid:"v2",inventory:[{countryCode:"US",factoryInventory:0,cjInventory:7}]}
 ]},mappings);
 assert.equal(splitOnly,null);
});
test("rejects missing, zero, or unsupported warehouse inventory",()=>{
 assert.equal(selectDispatchOrigin({variantInventories:[{vid:"v1",inventory:[{countryCode:"CN",factoryInventory:0,cjInventory:0}]}]},[{supplier_variant_id:"v1"}]),null);
 assert.equal(selectDispatchOrigin({variantInventories:[{vid:"v1",inventory:[{countryCode:"GB",factoryInventory:4,cjInventory:0}]}]},[{supplier_variant_id:"v1"}]),null);
 assert.equal(selectDispatchOrigin({inventories:[]},[{supplier_variant_id:"v1"}]),null);
});

test("uses a logistics option confirmed across the currently mapped Nigeria-bound CJ variants",()=>{
 assert.equal(getNativeConnectionConfig("CN").defaultArea,1);
 assert.equal(getNativeConnectionConfig("CN").logistics,"CJPacket Postal");
});
