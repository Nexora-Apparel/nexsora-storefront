/**
 * Public catalogue loaded from the server. Only published products with
 * persistent product images are returned by the public API.
 */
import { formatUsd } from "../lib/money.js";

const EDITORIAL_COPY = {
  "heatless-satin-hair-curling-rod-set": {sourceName:"Heatless Satin Hair Curling Rod Set",sourceDescriptionStart:"Heatless Satin Hair Curling Rod Set\n\nCreate beautiful curls",name:"Heatless Satin Curling Set",description:"Create soft-looking curls and waves without relying on heated styling tools. The satin-wrapped rod offers a comfortable, reusable way to style your hair at home or overnight.\n\nA simple wrap-and-secure design makes it easy to build into your routine.\n\nFeatures\n\n- Heat-free styling routine.\n- Soft satin finish.\n- Reusable design for at-home or overnight use.\n\nAvailable in 3-piece and 6-piece options."},
  "2-in-1-glass-oil-dispenser-sprayer-470ml": {sourceName:"2-in-1 Glass Oil Dispenser & Sprayer – Dark Green, 470ml",sourceDescriptionStart:"2-in-1 Glass Oil Dispenser & Sprayer – 470ml",name:"Glass Oil Dispenser & Sprayer",description:"A considered kitchen essential for more controlled everyday cooking. This 470ml glass bottle lets you pour or spray compatible oils and dressings, depending on what the moment calls for.\n\nFeatures\n\n- Two dispensing options in one bottle.\n- 470ml capacity for everyday use.\n- Dark green glass finish.\n\nSuitable for cooking oils and compatible liquids."},
  "portable-usb-rechargeable-water-dispenser-pump": {sourceName:"Portable USB Rechargeable Water Dispenser Pump",sourceDescriptionStart:"Portable USB Rechargeable Water Dispenser Pump\n\nMake accessing drinking water easier",name:"Rechargeable Water Dispenser Pump",description:"Make everyday water access simpler. This compact, USB-rechargeable pump helps dispense drinking water from compatible large containers with the press of a button.\n\nDesigned for convenient use around the kitchen, home or office.\n\nFeatures\n\n- Convenient push-button dispensing.\n- USB-rechargeable operation.\n- Compact and portable design.\n- Available in White and Dark Grey."},
  "motion-sensor-cabinet-lights": {sourceName:"Motion-Sensor Cabinet Light",sourceDescriptionStart:"Motion-Sensor Cabinet Light – 50cm, 36 LED",name:"Motion-Sensor Cabinet Light",description:"Bring practical light to the corners that need it. This 50cm light bar uses 36 LEDs and a built-in motion sensor to illuminate wardrobes, cupboards, kitchen cabinets and other indoor spaces.\n\nA simple way to make everyday spaces easier to navigate.\n\nFeatures\n\n- 50cm light bar with 36 LEDs.\n- Motion-activated illumination.\n- Suitable for wardrobes, cabinets and cupboards.\n- Compact design for indoor spaces."},
  "portable-mini-garment-steamer": {sourceName:"Portable Mini Garment Steamer – Compact Clothes Wrinkle Remover",sourceDescriptionStart:"Keep your clothes looking neat and presentable wherever you go",name:"Portable Mini Garment Steamer",description:"A quick, convenient way to refresh the clothes you reach for every day. This compact garment steamer helps smooth visible wrinkles without the setup of a traditional ironing board.\n\nIts portable size makes it useful for home routines, travel and last-minute outfit touch-ups.\n\nFeatures\n\n- Compact, easy-to-store design.\n- Helps reduce visible clothing wrinkles.\n- Suitable for home use and travel.\n- A practical addition to everyday garment care."},
  "electric-makeup-brush-cleaner-machine": {sourceName:"Electric Makeup Brush Cleaner Machine",sourceDescriptionStart:"Electric Makeup Brush Cleaner Machine\n\nKeep your makeup brushes cleaner",name:"Electric Makeup Brush Cleaner",description:"Make brush care feel a little simpler. This electric cleaner helps lift makeup residue and everyday buildup from your brushes, reducing the effort of washing them by hand.\n\nA practical addition to a considered beauty routine.\n\nFeatures\n\n- Helps remove makeup residue and buildup.\n- Convenient electric cleaning design.\n- Less manual effort during brush care.\n- Designed for everyday beauty routines."}
};
let products = [];
let catalogueLoaded = false;

export async function loadActiveProducts() {
  try {
    const response = await fetch("/api/products", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("catalogue_unavailable");
    const data = await response.json();
    catalogueLoaded = true;
    products = Array.isArray(data.products) ? data.products.filter((item) =>
      item && item.active === true && typeof item.id === "string" &&
      typeof item.image === "string" && /^https:\/\//i.test(item.image)
    ).map((item) => {
      const editorial = EDITORIAL_COPY[item.slug];
      if (!editorial) return item;
      const polished = { ...item };
      if (item.name === editorial.sourceName) polished.name = editorial.name;
      if (typeof item.description === "string" && item.description.startsWith(editorial.sourceDescriptionStart)) {
        polished.description = editorial.description;
      }
      return polished;
    }) : [];
  } catch {
    catalogueLoaded = false;
    products = [];
  }
  return getActiveProducts();
}

export function isCatalogueLoaded() {
  return catalogueLoaded;
}

export function getActiveProducts() {
  return products.filter((product) => product.active === true);
}

export function getProductBySlug(slug) {
  return getActiveProducts().find((product) => product.slug === slug) ?? null;
}

export { formatUsd };
