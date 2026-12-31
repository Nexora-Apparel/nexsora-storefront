"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { database } = require("../admin-products");
const ORIGIN = "https://shopnexsora.store";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;" })[c]);
}
function abs(value) {
  try { const u = new URL(value || "", ORIGIN); return u.protocol === "https:" ? u.toString() : ""; }
  catch { return ""; }
}
function usd(cents) { return (Number(cents || 0) / 100).toFixed(2); }
function ld(value) { return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026"); }

async function products(sql) {
  const rows = await sql`
    SELECT p.id,p.slug,p.name,p.description,p.category,p.price_usd_cents,p.stock_status,p.updated_at,p.published_at,p.variants,
      image.public_url AS image,
      COALESCE(gallery.images,'[]'::json) AS images,
      COALESCE(r.review_count,0)::int AS review_count,
      COALESCE(r.average_rating,0)::numeric(3,1) AS average_rating
    FROM products p
    JOIN LATERAL (SELECT public_url FROM product_images WHERE product_id=p.id ORDER BY sort_order,created_at LIMIT 1) image ON true
    LEFT JOIN LATERAL (
      SELECT json_agg(public_url ORDER BY sort_order,created_at) AS images FROM product_images WHERE product_id=p.id
    ) gallery ON true
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::int AS review_count,ROUND(AVG(rating)::numeric,1) AS average_rating
      FROM reviews WHERE product_id=p.id AND status='published'
    ) r ON true
    WHERE p.publish_status='published'
    ORDER BY p.featured DESC,p.published_at DESC NULLS LAST,p.created_at DESC LIMIT 500
  `;
  return rows.map(row => {
    const variants = Array.isArray(row.variants) ? row.variants : [];
    const pricedVariant = variants.length
      ? variants.reduce((lowest, item) => Number(item.priceUsdCents) < Number(lowest.priceUsdCents) ? item : lowest)
      : null;
    const stockStatus = variants.length
      ? (variants.some(item => item.stockStatus === "in-stock") ? "in-stock"
        : variants.some(item => item.stockStatus === "preorder") ? "preorder" : "out-of-stock")
      : row.stock_status;
    return {
      ...row,
      price_usd_cents: pricedVariant ? Number(pricedVariant.priceUsdCents) : row.price_usd_cents,
      sku: (pricedVariant && pricedVariant.sku) || row.slug,
      stock_status: stockStatus,
      image: abs(row.image),
      images: (Array.isArray(row.images) ? row.images : []).map(abs).filter(Boolean),
      lastmod: row.updated_at || row.published_at
    };
  });
}
function productSchemas(p) {
  const schema = {
    "@context":"https://schema.org","@type":"Product",name:p.name,
    image:[...new Set([p.image,...p.images].filter(Boolean))],
    description:p.description,sku:p.sku||p.slug,brand:{"@type":"Brand",name:"NEXSORA"},
    offers:{
      "@type":"Offer",url:ORIGIN+"/product/?slug="+encodeURIComponent(p.slug),
      priceCurrency:"USD",price:usd(p.price_usd_cents),
      availability:p.stock_status==="in-stock"?"https://schema.org/InStock":p.stock_status==="preorder"?"https://schema.org/PreOrder":"https://schema.org/OutOfStock",
      itemCondition:"https://schema.org/NewCondition",
      shippingDetails:{
        "@type":"OfferShippingDetails",
        shippingRate:{"@type":"MonetaryAmount",value:"0.00",currency:"USD"},
        shippingDestination:{"@type":"DefinedRegion",addressCountry:"US"},
        deliveryTime:{"@type":"ShippingDeliveryTime",
          handlingTime:{"@type":"QuantitativeValue",minValue:0,maxValue:0,unitCode:"DAY"},
          transitTime:{"@type":"QuantitativeValue",minValue:1,maxValue:14,unitCode:"DAY"}}
      }
    }
  };
  if (Number(p.review_count)>0 && Number(p.average_rating)>0) {
    schema.aggregateRating={"@type":"AggregateRating",ratingValue:Number(p.average_rating),reviewCount:Number(p.review_count),bestRating:5,worstRating:1};
  }
  return [schema,{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
    {"@type":"ListItem",position:1,name:"Home",item:ORIGIN+"/"},
    {"@type":"ListItem",position:2,name:"Shop",item:ORIGIN+"/shop/"},
    {"@type":"ListItem",position:3,name:p.name,item:ORIGIN+"/product/?slug="+encodeURIComponent(p.slug)}
  ]}];
}
function homeSchemas() {
  return [
    {"@context":"https://schema.org","@type":"Organization",name:"NEXSORA",url:ORIGIN,email:"hello@shopnexsora.store"},
    {"@context":"https://schema.org","@type":"WebSite",name:"NEXSORA",url:ORIGIN,
      potentialAction:{"@type":"SearchAction",target:ORIGIN+"/shop/?q={search_term_string}","query-input":"required name=search_term_string"}}
  ];
}
function metaTags(data) {
  const tags = [
    "<title>"+esc(data.title)+"</title>",
    '<meta name="description" content="'+esc(data.description)+'">',
    '<link rel="canonical" href="'+esc(data.url)+'">',
    '<meta property="og:type" content="'+(data.product?"product":"website")+'">',
    '<meta property="og:site_name" content="NEXSORA">',
    '<meta property="og:title" content="'+esc(data.title)+'">',
    '<meta property="og:description" content="'+esc(data.description)+'">',
    '<meta property="og:url" content="'+esc(data.url)+'">',
    '<meta property="og:image" content="'+esc(data.image||ORIGIN+"/")+'">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="'+esc(data.title)+'">',
    '<meta name="twitter:description" content="'+esc(data.description)+'">',
    '<meta name="twitter:image" content="'+esc(data.image||ORIGIN+"/")+'">'
  ];
  if (Number.isInteger(data.price)) tags.push('<meta property="og:price:amount" content="'+usd(data.price)+'">','<meta property="og:price:currency" content="USD">');
  for (const schema of (data.schemas||[])) tags.push('<script type="application/ld+json">'+ld(schema)+'</script>');
  return tags.join("\n");
}
function sendPage(res,file,data) {
  const source=fs.readFileSync(path.join(process.cwd(),file),"utf8")
    .replace(/<title>[\s\S]*?<\/title>/i,"")
    .replace(/<meta\s+name=["']description["'][^>]*>/i,"")
    .replace(/<link\s+rel=["']canonical["'][^>]*>/i,"");
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300");
  return res.status(200).send(source.replace("</head>",metaTags(data)+"\n</head>"));
}

module.exports = async function seoHandler(req,res) {
  const route=String(req.query?.route||"");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).send("Method Not Allowed");}
  try {
    const sql=database();
    if(route==="sitemap"){
      const [list,policyRows,homeRows]=await Promise.all([
        products(sql),
        sql`SELECT updated_at FROM store_policies WHERE is_published=true`,
        sql`SELECT updated_at FROM homepage_content WHERE id=true LIMIT 1`
      ]);
      const homepageUpdated=homeRows[0]?.updated_at?new Date(homeRows[0].updated_at):new Date(0);
      const latestProductUpdate=list.reduce((latest,p)=>new Date(p.lastmod||0)>latest?new Date(p.lastmod):latest,new Date(0));
      const latestForCategory=category=>list.filter(p=>p.category===category)
        .reduce((latest,p)=>new Date(p.lastmod||0)>latest?new Date(p.lastmod):latest,new Date(0));
      const entries=[
        [ORIGIN+"/",homepageUpdated>latestProductUpdate?homepageUpdated:latestProductUpdate],
        [ORIGIN+"/shop/",latestProductUpdate],
        [ORIGIN+"/shop/?category=home",latestForCategory("home")],
        [ORIGIN+"/shop/?category=lifestyle",latestForCategory("lifestyle")],
        [ORIGIN+"/shop/?category=personal-care",latestForCategory("personal-care")],
        [ORIGIN+"/policies/",policyRows.reduce((latest,row)=>new Date(row.updated_at)>latest?new Date(row.updated_at):latest,new Date(0))]
      ];
      for(const p of list) entries.push([ORIGIN+"/product/?slug="+encodeURIComponent(p.slug),new Date(p.lastmod||Date.now())]);
      const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
        entries.map(e=>"<url><loc>"+esc(e[0])+"</loc><lastmod>"+e[1].toISOString()+"</lastmod></url>").join("")+"</urlset>";
      res.setHeader("Content-Type","application/xml; charset=utf-8");
      res.setHeader("Cache-Control","public, s-maxage=300, stale-while-revalidate=900");
      return res.status(200).send(xml);
    }
    if(route==="robots"){
      const lines=["User-agent: Googlebot","Allow: /","Disallow: /api/","Allow: /api/feed.xml","Disallow: /cart/","Disallow: /checkout","",
        "User-agent: Bingbot","Allow: /","Disallow: /api/","Allow: /api/feed.xml","Disallow: /cart/","Disallow: /checkout","",
        "User-agent: Pinterestbot","Allow: /","Disallow: /api/","Allow: /api/feed.xml","Disallow: /cart/","Disallow: /checkout","",
        "User-agent: *","Allow: /","Disallow: /api/","Allow: /api/feed.xml","Disallow: /cart/","Disallow: /checkout","",
        "Sitemap: "+ORIGIN+"/sitemap.xml",""];
      res.setHeader("Content-Type","text/plain; charset=utf-8");
      res.setHeader("Cache-Control","public, max-age=3600");
      return res.status(200).send(lines.join("\n"));
    }
    if(route==="feed.xml"){
      const list=await products(sql);
      const items=list.map(p=>{
        const image=p.image||p.images[0]||"";
        const extra=p.images.filter(u=>u!==image).map(u=>"<g:additional_image_link>"+esc(u)+"</g:additional_image_link>").join("");
        return "<item><g:id>"+esc(p.slug)+"</g:id><g:title>"+esc(p.name)+"</g:title><g:description>"+esc(p.description)+
          "</g:description><g:link>"+esc(ORIGIN+"/product/?slug="+encodeURIComponent(p.slug))+"</g:link><g:image_link>"+esc(image)+
          "</g:image_link>"+extra+"<g:availability>"+(p.stock_status==="in-stock"?"in_stock":p.stock_status==="preorder"?"preorder":"out_of_stock")+
          "</g:availability><g:price>"+usd(p.price_usd_cents)+" USD</g:price><g:condition>new</g:condition><g:brand>NEXSORA</g:brand>"+
          "<g:shipping><g:country>US</g:country><g:service>Free tracked shipping</g:service><g:price>0.00 USD</g:price></g:shipping></item>";
      }).join("");
      const xml='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>'+
        "<title>NEXSORA Products</title><link>"+ORIGIN+"</link><description>Current NEXSORA catalogue with free tracked US shipping.</description>"+
        items+"</channel></rss>";
      res.setHeader("Content-Type","application/rss+xml; charset=utf-8");
      res.setHeader("Cache-Control","public, s-maxage=300, stale-while-revalidate=900");
      return res.status(200).send(xml);
    }
    const list=await products(sql);
    if(route==="seo-product"){
      const slug=String(req.query?.slug||"").trim().toLowerCase();
      const p=list.find(item=>item.slug===slug);
      if(!p) return res.status(404).send("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Product not found | NEXSORA</title></head><body><main><h1>Product not found</h1><a href=\"/shop/\">Browse NEXSORA products</a></main></body></html>");
      return sendPage(res,"templates/product-seo.html",{
        title:p.name+" – Free Tracked US & Worldwide Shipping | NEXSORA",
        description:String(p.description||"").replace(/\s+/g," ").slice(0,300),
        url:ORIGIN+"/product/?slug="+encodeURIComponent(p.slug),image:p.image,price:Number(p.price_usd_cents),
        product:true,schemas:productSchemas(p)
      });
    }
    if(route==="seo-shop"){
      const category=String(req.query?.category||"").toLowerCase();
      const mediaRows=await sql`SELECT home_collection_image_url,lifestyle_collection_image_url,care_collection_image_url,hero_image_url FROM homepage_content WHERE id=true LIMIT 1`;
      const media=mediaRows[0]||{};
      const categories={
        home:["Home Essentials","Practical home essentials and useful everyday gadgets from NEXSORA."],
        lifestyle:["Lifestyle Gadgets","Explore useful lifestyle gadgets selected for everyday routines at NEXSORA."],
        "personal-care":["Personal Care","Shop practical personal care essentials and everyday tools from NEXSORA."]
      };
      const data=categories[category]||["Shop NEXSORA","Explore practical home essentials, lifestyle gadgets and personal care products with free tracked shipping."];
      const categoryImage=category==="home"?media.home_collection_image_url:
        category==="lifestyle"?media.lifestyle_collection_image_url:
        category==="personal-care"?media.care_collection_image_url:media.hero_image_url;
      const fallbackImage=list.find(p=>p.image)?.image||ORIGIN+"/";
      return sendPage(res,"templates/shop-seo.html",{title:data[0]+" – NEXSORA",description:data[1],
        url:ORIGIN+"/shop/"+(categories[category]?"?category="+encodeURIComponent(category):""),image:abs(categoryImage)||fallbackImage});
    }
    if(route==="seo-policies"){
      const mediaRows=await sql`SELECT hero_image_url FROM homepage_content WHERE id=true LIMIT 1`;
      return sendPage(res,"templates/policies-seo.html",{title:"Shipping, Returns & Store Policies — NEXSORA",
        description:"Read NEXSORA shipping, returns, privacy and terms policies.",url:ORIGIN+"/policies/",
        image:abs(mediaRows[0]?.hero_image_url)||list.find(p=>p.image)?.image||ORIGIN+"/"});
    }
    if(route==="seo-home"){
      const mediaRows=await sql`SELECT hero_image_url FROM homepage_content WHERE id=true LIMIT 1`;
      return sendPage(res,"templates/home-seo.html",{title:"Smart Everyday Essentials & Practical Gadgets — NEXSORA",
        description:"Shop practical gadgets, rechargeable home tools and everyday lifestyle essentials from NEXSORA, with free tracked US and worldwide shipping.",
        url:ORIGIN+"/",image:abs(mediaRows[0]?.hero_image_url)||list.find(p=>p.image)?.image||ORIGIN+"/",schemas:homeSchemas()});
    }
    return res.status(404).json({ok:false,error:"seo_route_not_found"});
  } catch(error) {
    console.error("public_seo_route_failed",{route,errorName:String(error?.name||"Error").slice(0,60)});
    return res.status(503).send("Storefront content is temporarily unavailable.");
  }
};
