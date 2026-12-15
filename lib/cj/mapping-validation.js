"use strict";

const COUNTRY=/^[A-Z]{2}$/;
const CJ_VARIANT_ID=/^[0-9]{10,30}$/;
function clean(value,max=100){return typeof value==="string"?value.trim().slice(0,max):"";}

function validateVariantMappings({storeVariants=[],mappings}={}){
 if(!Array.isArray(mappings)||mappings.length<1||mappings.length>100)return{ok:false,error:"invalid_mapping_payload"};
 const expected=Array.isArray(storeVariants)?storeVariants.map(v=>clean(v?.id,36)).filter(Boolean):[];
 const seenStore=new Set(),seenSupplier=new Set(),rows=[];
 let sharedProductId="";
 for(const item of mappings){
  const productId=clean(item?.cjProductId),productSku=clean(item?.cjProductSku)||null;
  const variantId=clean(item?.cjVariantId),variantSku=clean(item?.cjVariantSku)||null;
  const storeVariantId=clean(item?.storeVariantId,36)||null;
  const rawCost=item?.supplierCostUsdCents;
  const supplierCost=rawCost==null||rawCost===""?null:Number(rawCost);
  if(supplierCost!==null&&(!Number.isSafeInteger(supplierCost)||supplierCost<0))return{ok:false,error:"invalid_supplier_cost"};
  const rawCountry=typeof item?.warehouseCountry==="string"?item.warehouseCountry.trim().toUpperCase():"";
  const country=rawCountry||null;
  if(!productId||!CJ_VARIANT_ID.test(variantId)||(country&&!COUNTRY.test(country)))return{ok:false,error:"invalid_supplier_variant_mapping"};
  if(sharedProductId&&sharedProductId!==productId)return{ok:false,error:"cj_product_must_be_consistent"};
  sharedProductId=productId;
  if(seenSupplier.has(variantId))return{ok:false,error:"duplicate_cj_variant"};
  seenSupplier.add(variantId);
  if(expected.length){
   if(!storeVariantId||!expected.includes(storeVariantId)||seenStore.has(storeVariantId))return{ok:false,error:"store_variant_mapping_invalid"};
   seenStore.add(storeVariantId);
  }else if(storeVariantId){return{ok:false,error:"product_has_no_variants"};}
  rows.push({supplier_product_id:productId,supplier_product_sku:productSku,supplier_variant_id:variantId,supplier_variant_sku:variantSku,store_variant_id:storeVariantId,warehouse_country:country,supplier_cost_usd_cents:supplierCost});
 }
 if(expected.length&&(seenStore.size!==expected.length||mappings.length!==expected.length))return{ok:false,error:"every_store_variant_must_be_mapped_once"};
 if(!expected.length&&mappings.length!==1)return{ok:false,error:"single_default_variant_mapping_required"};
 return{ok:true,value:rows};
}

module.exports={validateVariantMappings};
