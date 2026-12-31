import { mountWhatsAppContact } from "./lib/whatsapp.js";

import { loadActiveProducts, getProductBySlug, formatUsd } from "./data/products.js";
import { addToCart } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const content = document.querySelector("#product-detail-content");
const unavailable = document.querySelector("#product-unavailable");
const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

let cart = readCart();
const updateCartCount = () => {
  document.querySelectorAll(".cart-count").forEach((node) => {
    node.textContent = String(getCartItemCount(cart));
  });
};
updateCartCount();
subscribeToCart((next) => { cart = next; updateCartCount(); });

loadActiveProducts().then(() => {
const slug = new URLSearchParams(location.search).get("slug");
  const product = slug ? getProductBySlug(slug) : null;
  
  if (!product) {
    unavailable.hidden = false;
  } else {
    document.title = `${product.name} – Free Tracked US & Worldwide Shipping | NEXSORA`;
    const layout = document.createElement("div");
    layout.className = "product-detail-grid";
  
    const visual = document.createElement("div");
    visual.className = "product-detail-image";
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const baseGalleryImages = Array.isArray(product.images) && product.images.length
      ? product.images.filter((item) => item && typeof item.url === "string" && /^https:\/\//i.test(item.url))
      : [{ url: product.image, alt: product.imageAlt }];
    const variantGalleryImages = variants
      .filter((variant) => typeof variant.imageUrl === "string" && /^https:\/\//i.test(variant.imageUrl))
      .map((variant) => ({ url: variant.imageUrl, alt: variant.label + " — " + product.name }));
    const galleryImages = [...baseGalleryImages];
    for (const item of variantGalleryImages) {
      if (!galleryImages.some((existing) => existing.url === item.url)) galleryImages.push(item);
    }
    const image = document.createElement("img");
    image.className = "product-gallery-main-image";
    image.src = galleryImages[0]?.url || product.image;
    image.alt = galleryImages[0]?.alt || product.imageAlt || product.name;
    image.fetchPriority = "high";
    image.loading = "eager";
    image.addEventListener("error", () => {
      image.hidden = true;
      visual.classList.add("product-image-fallback");
    }, { once: true });
    const videoUrl = typeof product.videoUrl === "string" ? product.videoUrl
      : (product.video && typeof product.video.url === "string" ? product.video.url : "");
    const video = document.createElement("video");
    let activeIndex = 0;
    let rotationTimer = null;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let galleryPaused = prefersReducedMotion.matches;
    const thumbnails = document.createElement("div");
    thumbnails.className = "product-gallery-thumbnails";
    thumbnails.setAttribute("aria-label", "Product media");
    const previousMedia = document.createElement("button");
    previousMedia.type = "button";
    previousMedia.className = "product-gallery-nav product-gallery-nav-previous";
    previousMedia.textContent = "‹";
    previousMedia.setAttribute("aria-label", "Show previous product media");
    const nextMedia = document.createElement("button");
    nextMedia.type = "button";
    nextMedia.className = "product-gallery-nav product-gallery-nav-next";
    nextMedia.textContent = "›";
    nextMedia.setAttribute("aria-label", "Show next product media");
    const mediaPosition = document.createElement("span");
    mediaPosition.className = "product-gallery-position";
    mediaPosition.setAttribute("aria-live", "polite");
    previousMedia.addEventListener("click", () => goToMedia(currentMediaIndex() - 1));
    nextMedia.addEventListener("click", () => goToMedia(currentMediaIndex() + 1));
    const setActiveImage = (index) => {
      if (!galleryImages.length) return;
      activeIndex = (index + galleryImages.length) % galleryImages.length;
      video.pause();
      video.hidden = true;
      image.hidden = false;
      visual.classList.remove("product-image-fallback");
      image.src = galleryImages[activeIndex].url;
      image.alt = galleryImages[activeIndex].alt || product.name;
      thumbnails.querySelectorAll("button[data-gallery-index]").forEach((button) => {
        button.setAttribute("aria-pressed", String(Number(button.dataset.galleryIndex) === activeIndex));
      });
      const videoThumb = thumbnails.querySelector("[data-gallery-video]");
      if (videoThumb) videoThumb.setAttribute("aria-pressed", "false");
      updateGalleryControls();
    };
    const showVideo = (restart = true) => {
      if (!videoUrl) return;
      stopRotation();
      image.hidden = true;
      video.hidden = false;
      thumbnails.querySelectorAll("button[data-gallery-index]").forEach((button) => button.setAttribute("aria-pressed", "false"));
      const videoThumb = thumbnails.querySelector("[data-gallery-video]");
      if (videoThumb) videoThumb.setAttribute("aria-pressed", "true");
      if (restart) video.currentTime = 0;
      video.play().catch(() => { video.controls = true; });
      updateGalleryControls();
    };
    const mediaCount = galleryImages.length + (videoUrl ? 1 : 0);
    const currentMediaIndex = () => videoUrl && !video.hidden ? 0 : activeIndex + (videoUrl ? 1 : 0);
    const goToMedia = (index) => {
      if (!mediaCount) return;
      const next = (index + mediaCount) % mediaCount;
      if (videoUrl && next === 0) showVideo();
      else setActiveImage(next - (videoUrl ? 1 : 0));
      startRotation();
    };
    const updateGalleryControls = () => {
      const active = currentMediaIndex();
      previousMedia.setAttribute("aria-label", "Show previous product media");
      nextMedia.setAttribute("aria-label", "Show next product media");
      mediaPosition.textContent = mediaCount ? `${active + 1} / ${mediaCount}` : "";
      previousMedia.hidden = mediaCount < 2;
      nextMedia.hidden = mediaCount < 2;
      mediaPosition.hidden = mediaCount < 2;
      visual.dataset.activeMedia = String(active);
    };
    const stopRotation = () => { if (rotationTimer) window.clearInterval(rotationTimer); rotationTimer = null; };
    // Product media must remain stable while a customer evaluates an item.
    // Image changes are manual; never rotate away from the selected video or image.
    const startRotation = () => { stopRotation(); };
    galleryImages.forEach((item, index) => {
      const thumbnail = document.createElement("button");
      thumbnail.type = "button";
      thumbnail.className = "product-gallery-thumbnail";
      thumbnail.dataset.galleryIndex = String(index);
      thumbnail.setAttribute("aria-label", `Show product image ${index + 1}`);
      thumbnail.setAttribute("aria-pressed", String(index === 0));
      const thumbImage = document.createElement("img");
      thumbImage.src = item.url;
      thumbImage.alt = "";
      thumbImage.loading = "lazy";
      thumbImage.addEventListener("error", () => { thumbnail.hidden = true; }, { once: true });
      thumbnail.append(thumbImage);
      thumbnail.addEventListener("click", () => {
        video.pause();
        video.hidden = true;
        setActiveImage(index);
        startRotation();
      });
      thumbnails.append(thumbnail);
    });
    if (videoUrl && /^https:\/\//i.test(videoUrl)) {
      const videoThumbnail = document.createElement("button");
      videoThumbnail.type = "button";
      videoThumbnail.className = "product-gallery-thumbnail product-gallery-video-thumbnail";
      videoThumbnail.dataset.galleryVideo = "true";
      videoThumbnail.setAttribute("aria-label", "Play product video");
      videoThumbnail.setAttribute("aria-pressed", "false");
      const videoThumbLabel = document.createElement("span");
      videoThumbLabel.setAttribute("aria-hidden", "true");
      videoThumbLabel.textContent = "▶";
      videoThumbnail.append(videoThumbLabel);
      videoThumbnail.addEventListener("click", () => showVideo());
      thumbnails.append(videoThumbnail);
    }
    if (videoUrl && /^https:\/\//i.test(videoUrl)) {
      video.className = "product-gallery-video";
      video.src = videoUrl;
      video.controls = true;
      video.muted = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.autoplay = true;
      image.hidden = true;
      video.addEventListener("ended", () => {
        // Keep the video visible at its end state so native controls expose replay.
        // Do not replace it with an image or advance the gallery automatically.
        video.pause();
        video.controls = true;
        updateGalleryControls();
      });
      video.addEventListener("error", () => {
        video.hidden = true;
        image.hidden = false;
        startRotation();
      }, { once: true });
      visual.append(video);
      video.play().catch(() => { video.controls = true; });
    } else {
      startRotation();
    }
    visual.append(previousMedia, nextMedia, mediaPosition, image, thumbnails);
    visual.addEventListener("mouseenter", () => { galleryPaused = true; stopRotation(); });
    visual.addEventListener("mouseleave", () => { galleryPaused = prefersReducedMotion.matches; startRotation(); });
    visual.addEventListener("focusin", () => { galleryPaused = true; stopRotation(); });
    visual.addEventListener("focusout", (event) => {
      if (!visual.contains(event.relatedTarget)) {
        galleryPaused = prefersReducedMotion.matches;
        startRotation();
      }
    });

    // Pointer gestures work consistently on Android and iOS after video playback.
    // Keep vertical page scrolling native while interpreting horizontal drags as gallery swipes.
    let pointerStart = null;
    visual.addEventListener("pointerdown", (event) => {
      if ((event.pointerType !== "touch" && event.pointerType !== "pen") ||
          event.target.closest("button")) return;
      pointerStart = { x: event.clientX, y: event.clientY };
    }, { passive: true });
    visual.addEventListener("pointerup", (event) => {
      if (!pointerStart) return;
      const deltaX = event.clientX - pointerStart.x;
      const deltaY = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        if (videoUrl && !video.hidden) video.pause();
        goToMedia(currentMediaIndex() + (deltaX < 0 ? 1 : -1));
      }
    }, { passive: true });
    visual.addEventListener("pointercancel", () => { pointerStart = null; }, { passive: true });
  
    const info = document.createElement("div");
    info.className = "product-detail-info";
    const category = document.createElement("p");
    category.className = "eyebrow";
    const categoryLabels = {
      home: "HOME ESSENTIALS",
      "home-essentials": "HOME ESSENTIALS",
      lifestyle: "LIFESTYLE GADGETS",
      "lifestyle-gadgets": "LIFESTYLE GADGETS",
      "personal-care": "PERSONAL CARE"
    };
    const categorySlug = String(product.category || "").trim().toLowerCase().replace(/\s+/g, "-");
    category.textContent = categoryLabels[categorySlug] || categorySlug.replace(/-/g, " ").toUpperCase();
    const name = document.createElement("h1");
    name.textContent = product.name;
    const price = document.createElement("p");
    price.className = "product-detail-price";
    let selectedVariant = variants[0] || null;
    const optionLabel = document.createElement("label");
    optionLabel.className = "product-variant-label";
    optionLabel.textContent = product.slug === "portable-mini-garment-steamer" ? "Choose a colour" : "Choose an option";
    const optionSelect = document.createElement("select");
    optionSelect.className = "product-variant-select";
    optionSelect.setAttribute("aria-label", product.slug === "portable-mini-garment-steamer" ? "Choose a steamer colour" : "Choose a product option");
    for (const variant of variants) {
      const option = document.createElement("option");
      option.value = variant.id; option.textContent = variant.label; optionSelect.append(option);
    }
    if (variants.length) { optionSelect.value = selectedVariant.id; optionLabel.append(optionSelect); }
    const renderPrice = () => {
      const currentPrice = selectedVariant ? selectedVariant.priceUsdCents : product.priceUsdCents;
      const compareAt = selectedVariant ? selectedVariant.compareAtUsdCents : product.compareAtUsdCents;
      price.replaceChildren(document.createTextNode(formatUsd(currentPrice)));
      if (Number.isInteger(compareAt) && compareAt > currentPrice) {
        const comparePrice = document.createElement("del");
        comparePrice.className = "product-detail-compare-price";
        comparePrice.textContent = formatUsd(compareAt);
        comparePrice.style.cssText = "display:inline-block;margin-left:10px;color:#85877f;font-size:13px;font-weight:400";
        price.append(comparePrice);
      }
      const selectedImageIndex = selectedVariant?.imageUrl
        ? galleryImages.findIndex((item) => item.url === selectedVariant.imageUrl)
        : 0;
      // Keep the product video as the initial hero media. Variant changes may
      // select their matching image only after the customer has left the video.
      const videoIsActive = Boolean(videoUrl && !video.hidden);
      if (!videoIsActive && selectedImageIndex >= 0 && galleryImages[selectedImageIndex]) {
        stopRotation();
        galleryPaused = true;
        setActiveImage(selectedImageIndex);
      } else if (!videoIsActive && baseGalleryImages[0] && !videoUrl) {
        stopRotation();
        galleryPaused = true;
        setActiveImage(galleryImages.findIndex((item) => item.url === baseGalleryImages[0].url));
      }
      const status = selectedVariant ? selectedVariant.stockStatus : product.stockStatus;
      stock.textContent = status === "in-stock" ? "In stock" : status === "out-of-stock" ? "Out of stock" : "Available for preorder";
      add.disabled = status !== "in-stock";
      add.textContent = status === "in-stock" ? "Add to bag" : status === "out-of-stock" ? "Out of stock" : "Pre-order unavailable";
    };
    const description = document.createElement("div");
    description.className = "product-detail-description";
    const descriptionText = String(product.description || "").trim();
    const descriptionLines = descriptionText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const introParts = [];
    const bulletItems = [];
    let hasFeaturesHeading = false;

    for (const line of descriptionLines.length ? descriptionLines : [descriptionText]) {
      const segments = line.split(/\s+-\s+/).map((part) => part.trim()).filter(Boolean);
      const lineStartsWithBullet = /^[-–—]\s*/.test(line);
      const parts = lineStartsWithBullet
        ? [line.replace(/^[-–—]\s*/, "")]
        : segments;

      for (const rawPart of parts) {
        const part = rawPart.replace(/^[-–—]\s*/, "").trim();
        if (!part) continue;
        if (/^features\s*:?$/i.test(part)) {
          hasFeaturesHeading = true;
        } else if (lineStartsWithBullet || segments.length > 1) {
          bulletItems.push(part);
        } else {
          introParts.push(part);
        }
      }
    }

    if (introParts.length) {
      const intro = document.createElement("p");
      intro.textContent = introParts.join(" ");
      description.append(intro);
    }
    if (hasFeaturesHeading) {
      const heading = document.createElement("p");
      heading.className = "product-description-features-heading";
      const strong = document.createElement("strong");
      strong.textContent = "Features";
      heading.append(strong);
      description.append(heading);
    }
    if (bulletItems.length) {
      const list = document.createElement("ul");
      bulletItems.forEach((item) => {
        const entry = document.createElement("li");
        entry.textContent = item.replace(/^[-–—]\s*/, "").trim();
        list.append(entry);
      });
      description.append(list);
    }
    const stock = document.createElement("p");
    stock.className = "product-stock";
    stock.textContent = product.stockStatus === "in-stock" ? "In stock" : product.stockStatus === "out-of-stock" ? "Out of stock" : "Available for preorder";
    const quantityWrap = document.createElement("div");
    quantityWrap.className = "product-quantity-control";
    const quantityLabel = document.createElement("label");
    quantityLabel.textContent = "Quantity";
    quantityLabel.htmlFor = "product-quantity";
    const quantityStepper = document.createElement("div");
    quantityStepper.className = "product-quantity-stepper";
    const quantityInput = document.createElement("input");
    quantityInput.id = "product-quantity";
    quantityInput.type = "number";
    quantityInput.inputMode = "numeric";
    quantityInput.min = "1";
    quantityInput.max = "99";
    quantityInput.step = "1";
    quantityInput.value = "1";
    quantityInput.setAttribute("aria-label", "Product quantity");
    const quantityDown = document.createElement("button");
    quantityDown.type = "button"; quantityDown.textContent = "−"; quantityDown.setAttribute("aria-label", "Decrease quantity");
    const quantityUp = document.createElement("button");
    quantityUp.type = "button"; quantityUp.textContent = "+"; quantityUp.setAttribute("aria-label", "Increase quantity");
    const clampQuantity = () => {
      const value = Number.parseInt(quantityInput.value, 10);
      quantityInput.value = String(Number.isFinite(value) ? Math.max(1, Math.min(99, value)) : 1);
    };
    quantityDown.addEventListener("click", () => { clampQuantity(); quantityInput.value = String(Math.max(1, Number(quantityInput.value) - 1)); });
    quantityUp.addEventListener("click", () => { clampQuantity(); quantityInput.value = String(Math.min(99, Number(quantityInput.value) + 1)); });
    quantityInput.addEventListener("change", clampQuantity);
    quantityStepper.append(quantityDown, quantityInput, quantityUp);
    quantityWrap.append(quantityLabel, quantityStepper);
    const add = document.createElement("button");
    add.className = "primary-link product-detail-add";
    add.type = "button";
    add.addEventListener("click", () => {
      clampQuantity();
      cart = writeCart(addToCart(cart, product.id, Number(quantityInput.value), selectedVariant?.id || null));
      updateCartCount();
      add.textContent = "Added to bag";
    });
    if (variants.length) {
      optionSelect.addEventListener("change", () => {
        selectedVariant = variants.find(variant => variant.id === optionSelect.value) || null;
        renderPrice();
      });
    }
    info.append(category, name, price);
    if (variants.length) info.append(optionLabel);
    const trust = document.createElement("ul");
    trust.className = "product-trust-badges";
    trust.setAttribute("aria-label", "Shopping information");
    ["International shipping options", "Thoughtfully selected", "Secure payment options"].forEach((label) => {
      const badge = document.createElement("li");
      badge.textContent = label;
      trust.append(badge);
    });
    const paymentMethods = document.createElement("div");
    paymentMethods.className = "product-payment-methods";
    paymentMethods.setAttribute("aria-label", "Accepted payment methods");
    const paymentBadges = [
      ["Visa", '<svg viewBox="0 0 54 24" role="img" aria-hidden="true"><text x="2" y="19" fill="#1A1F71" font-family="Arial,sans-serif" font-size="22" font-weight="700" font-style="italic" letter-spacing="-1.2">VISA</text></svg>'],
      ["Mastercard", '<svg viewBox="0 0 54 24" role="img" aria-hidden="true"><circle cx="22" cy="12" r="9.5" fill="#EB001B"/><circle cx="32" cy="12" r="9.5" fill="#F79E1B"/><path d="M27 4.7a9.5 9.5 0 0 1 0 14.6 9.5 9.5 0 0 1 0-14.6Z" fill="#FF5F00"/></svg>'],
      ["American Express", '<svg viewBox="0 0 54 24" role="img" aria-hidden="true"><rect x="2" y="1" width="50" height="22" rx="2" fill="#006FCF"/><text x="27" y="10" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="6.5" font-weight="700">AMERICAN</text><text x="27" y="18" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="8" font-weight="700">EXPRESS</text></svg>'],
      ["Apple Pay", '<svg viewBox="0 0 54 24" role="img" aria-hidden="true"><path d="M17.2 7.1c.9-1.1.8-2.2.8-2.6-1.1.1-2.2.7-2.9 1.5-.7.8-1 1.7-.9 2.5 1.1.1 2.2-.5 3-1.4Zm.8 1.7c-1.6-.1-2.4.8-3.4.8s-1.7-.8-3.1-.8c-1.6 0-3.1 1-3.9 2.5-1.7 3 .2 7.5 1.8 9.7.8 1.1 1.7 2.2 2.8 2.2 1.1 0 1.5-.7 2.9-.7s1.8.7 3 .7c1.2 0 2-.9 2.8-2.1.9-1.3 1.2-2.6 1.2-2.7-.1 0-2.4-.9-2.4-3.6 0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-2.5-4.4-2.6Z" fill="#111"/><text x="27" y="17" fill="#111" font-family="Arial,sans-serif" font-size="10" font-weight="600">Pay</text></svg>'],
      ["Verve", '<svg viewBox="0 0 54 24" role="img" aria-hidden="true"><text x="27" y="17" text-anchor="middle" fill="#183B68" font-family="Arial,sans-serif" font-size="17" font-weight="800" font-style="italic" letter-spacing="-1">verve</text></svg>'],
      ["Paystack", '<svg viewBox="0 0 54 24" role="img" aria-hidden="true"><path d="M4 5h11a6 6 0 0 1 0 12H9v4H4V5Zm5 4v4h5a2 2 0 0 0 0-4H9Z" fill="#00C3F7"/><text x="19" y="16" fill="#0B4F71" font-family="Arial,sans-serif" font-size="9.5" font-weight="700" letter-spacing="-.4">paystack</text></svg>'],
      ["Flutterwave", '<svg viewBox="0 0 96 24" role="img" aria-hidden="true"><path d="M4 7c3-4 7-4 9-1 2 3-1 6-4 7 4-1 7 1 6 4-1 3-5 4-9 1 3 0 4-2 3-3-1-1-3 0-5 1 2-3 2-5 0-6-1-1-2-1-4-3Z" fill="#F5A623"/><path d="M8 4c2-2 5-2 7 0 2 2 1 4-1 6 4-2 7-1 7 2 0 3-3 5-7 4 2-1 2-3 1-4-1-1-3 0-5 2 1-3 0-5-2-6Z" fill="#F04B5B"/><text x="24" y="16" fill="#242424" font-family="Arial,sans-serif" font-size="11.5" font-weight="700">flutterwave</text></svg>'],
      ["Bank Transfer", '<svg viewBox="0 0 80 24" role="img" aria-hidden="true"><path d="M4 8 15 2l11 6v2H4V8Zm2 4h3v7H6v-7Zm7 0h3v7h-3v-7Zm7 0h3v7h-3v-7ZM4 21h22v-1H4v1Z" fill="#53665B"/><text x="29" y="16" fill="#26332D" font-family="Arial,sans-serif" font-size="12" font-weight="700">Transfer</text></svg>']
    ];
    for (const [label, markup] of paymentBadges) {
      const badge = document.createElement("span");
      badge.className = "product-payment-badge";
      badge.setAttribute("role", "img");
      badge.setAttribute("aria-label", label);
      badge.title = label;
      badge.innerHTML = markup;
      paymentMethods.append(badge);
    }
    info.append(description, stock, quantityWrap, add, paymentMethods, trust);
    renderPrice();
    layout.append(visual, info);
    content.append(layout);
    loadProductReviews(product);
  }
});

mountWhatsAppContact();


// Public product reviews: only owner-approved submissions are rendered.
const reviewsSection=document.querySelector("#product-reviews");
const reviewsSummary=document.querySelector("#reviews-summary");
const reviewsList=document.querySelector("#reviews-list");
const reviewForm=document.querySelector("#review-form");
const reviewFormMessage=document.querySelector("#review-form-message");
const reviewSubmit=document.querySelector("#review-submit");

function reviewNode(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=text;
 return node;
}
function renderPublicReviews(data){
 reviewsSummary.replaceChildren();
 const average=Number(data.average_rating||0);
 const count=Number(data.review_count||0);
 const score=reviewNode("strong","reviews-average",count?average.toFixed(1):"—");
 const stars=reviewNode("span","review-stars",count?"★".repeat(Math.round(average))+"☆".repeat(5-Math.round(average)):"No ratings yet");
 const total=reviewNode("small","reviews-total",count+" "+(count===1?"review":"reviews"));
 reviewsSummary.append(score,stars,total);
 reviewsList.replaceChildren();
 if(!data.reviews?.length){
  reviewsList.append(reviewNode("p","reviews-empty","No published reviews yet. Be the first to share your experience."));
  return;
 }
 for(const review of data.reviews){
  const card=reviewNode("article","public-review");
  const head=reviewNode("div","public-review-head");
  const customer=reviewNode("strong","",review.customer_name);
  const date=reviewNode("time","",new Date(review.created_at).toLocaleDateString());
  const rating=reviewNode("span","review-stars","★".repeat(review.rating)+"☆".repeat(5-review.rating));
  const text=reviewNode("p","public-review-copy",review.review_text);
  head.append(customer,date);
  card.append(head,rating,text);
  if(review.verified_purchase)card.append(reviewNode("span","verified-review","Verified purchase"));
  if(review.owner_reply){
   const reply=reviewNode("div","owner-review-reply");
   reply.append(reviewNode("strong","","NEXSORA response"),reviewNode("p","",review.owner_reply));
   card.append(reply);
  }
  reviewsList.append(card);
 }
}
async function loadProductReviews(product){
 reviewsSection.hidden=false;
 try{
  const response=await fetch("/api/reviews?slug="+encodeURIComponent(product.slug),{headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("reviews_unavailable");
  const data=await response.json();
  if(!data.ok)throw new Error("reviews_unavailable");
  renderPublicReviews(data);
  reviewForm.dataset.productId=data.productId;
 }catch(_error){
  reviewsSummary.textContent="Ratings temporarily unavailable";
  reviewsList.textContent="Published reviews could not be loaded right now.";
  reviewForm.hidden=true;
 }
}
reviewForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const productId=reviewForm.dataset.productId;
 if(!productId)return;
 const formData=new FormData(reviewForm);
 const payload={
  productId,
  name:String(formData.get("name")||""),
  email:String(formData.get("email")||""),
  rating:Number(formData.get("rating")),
  reviewText:String(formData.get("reviewText")||""),
  website:String(formData.get("website")||"")
 };
 reviewSubmit.disabled=true;
 reviewSubmit.textContent="Submitting…";
 reviewFormMessage.textContent="";
 try{
  const response=await fetch("/api/reviews",{
   method:"POST",credentials:"same-origin",
   headers:{"Content-Type":"application/json","Accept":"application/json"},
   body:JSON.stringify(payload)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
   const messages={
    400:"Check the form. Reviews must contain at least 20 characters.",
    403:"Please reload this page and submit your review again.",
    404:"This product is no longer available for reviews.",
    409:"A review from this email address was already submitted for this product recently.",
    429:"Too many submissions. Please try again in about an hour."
   };
   throw new Error(messages[response.status]||"Your review could not be submitted. Try again later.");
  }
  reviewForm.reset();
  reviewFormMessage.textContent="Review received. It is pending moderation and will appear if approved.";
 }catch(error){
  reviewFormMessage.textContent=error.message||"Your review could not be submitted. Try again later.";
 }finally{
  reviewSubmit.disabled=false;
  reviewSubmit.innerHTML='Submit review <span aria-hidden="true">↗</span>';
 }
});
