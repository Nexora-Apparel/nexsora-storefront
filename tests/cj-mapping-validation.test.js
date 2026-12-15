"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {validateVariantMappings}=require("../lib/cj/mapping-validation");
const cjProductId="2509290831161602000";
const variantA="2509290831161602001";
const variantB="2509290831161602002";
test("single-variant product accepts one exact CJ variant mapping",()=>{
 const result=validateVariantMappings({storeVariants:[],mappings:[{cjProductId,cjVariantId:variantA,warehouseCountry:"NG"}]});
 assert.equal(result.ok,true);assert.equal(result.value.length,1);assert.equal(result.value[0].warehouse_country,"NG");
});
test("variant product requires every store variant to be mapped exactly once",()=>{
 const result=validateVariantMappings({storeVariants:[{id:"store-a"},{id:"store-b"}],mappings:[{cjProductId,cjVariantId:variantA,storeVariantId:"store-a"},{cjProductId,cjVariantId:variantB,storeVariantId:"store-b"}]});
 assert.equal(result.ok,true);assert.equal(result.value.length,2);
});
test("variant product rejects missing store variant mapping",()=>{
 const result=validateVariantMappings({storeVariants:[{id:"store-a"},{id:"store-b"}],mappings:[{cjProductId,cjVariantId:variantA,storeVariantId:"store-a"}]});
 assert.deepEqual(result,{ok:false,error:"every_store_variant_must_be_mapped_once"});
});
test("mapping rejects duplicate CJ variants and mismatched CJ products",()=>{
 const duplicate=validateVariantMappings({storeVariants:[{id:"a"},{id:"b"}],mappings:[{cjProductId,cjVariantId:variantA,storeVariantId:"a"},{cjProductId,cjVariantId:variantA,storeVariantId:"b"}]});
 assert.deepEqual(duplicate,{ok:false,error:"duplicate_cj_variant"});
 const mixed=validateVariantMappings({storeVariants:[{id:"a"},{id:"b"}],mappings:[{cjProductId,cjVariantId:variantA,storeVariantId:"a"},{cjProductId:"2509290831161600999",cjVariantId:variantB,storeVariantId:"b"}]});
 assert.deepEqual(mixed,{ok:false,error:"cj_product_must_be_consistent"});
});
test("mapping rejects invalid CJ IDs and destination country codes",()=>{
 assert.equal(validateVariantMappings({storeVariants:[],mappings:[{cjProductId,cjVariantId:"bad"}]}).ok,false);
 assert.equal(validateVariantMappings({storeVariants:[],mappings:[{cjProductId,cjVariantId:variantA,warehouseCountry:"NGA"}]}).ok,false);
});
test("variant product rejects duplicate or unknown store variant IDs",()=>{
 const duplicate=validateVariantMappings({storeVariants:[{id:"store-a"},{id:"store-b"}],mappings:[{cjProductId,cjVariantId:variantA,storeVariantId:"store-a"},{cjProductId,cjVariantId:variantB,storeVariantId:"store-a"}]});
 assert.deepEqual(duplicate,{ok:false,error:"store_variant_mapping_invalid"});
 const unknown=validateVariantMappings({storeVariants:[{id:"store-a"}],mappings:[{cjProductId,cjVariantId:variantA,storeVariantId:"store-b"}]});
 assert.deepEqual(unknown,{ok:false,error:"store_variant_mapping_invalid"});
});

test("variant supplier cost is stored as safe nonnegative integer cents",()=>{
 const valid=validateVariantMappings({storeVariants:[],mappings:[{cjProductId,cjVariantId:variantA,supplierCostUsdCents:1028}]});
 assert.equal(valid.ok,true);assert.equal(valid.value[0].supplier_cost_usd_cents,1028);
 assert.deepEqual(validateVariantMappings({storeVariants:[],mappings:[{cjProductId,cjVariantId:variantA,supplierCostUsdCents:1.5}]}),{ok:false,error:"invalid_supplier_cost"});
 assert.deepEqual(validateVariantMappings({storeVariants:[],mappings:[{cjProductId,cjVariantId:variantA,supplierCostUsdCents:-1}]}),{ok:false,error:"invalid_supplier_cost"});
});
