import { createRequire } from "node:module";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const nunjucks = require("nunjucks");
const pricing = require("../src/_data/pricing.js");

const root = path.join(process.cwd(), "_site");
const requiredFiles = [
  "index.html",
  "start.html",
  "features.html",
  "pricing.html",
  "download.html",
  "support.html",
  "contact.html",
  "legal.html",
  "blog/index.html",
  "sitemap.xml",
  "feed.xml"
];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

for (const file of requiredFiles) {
  await stat(path.join(root, file));
}

const htmlFiles = (await walk(root)).filter((file) => file.endsWith(".html"));
const failures = [];

function parseTracking(html, rel) {
  const match = html.match(/<script type="application\/json" id="av-tracking">([\s\S]*?)<\/script>/);
  if (!match) {
    failures.push(`${rel}: missing av-tracking config`);
    return null;
  }
  try {
    return JSON.parse(match[1]);
  } catch (error) {
    failures.push(`${rel}: av-tracking JSON did not parse: ${error.message}`);
    return null;
  }
}

for (const file of htmlFiles) {
  const rel = path.relative(root, file);
  const html = await readFile(file, "utf8");
  if (rel !== "start.html" && !html.includes('href="/contact.html"')) failures.push(`${rel}: missing Contact link`);
  if (html.includes("support@arsenalvault.com")) failures.push(`${rel}: exposes support email`);
  if (html.includes("mailto:")) failures.push(`${rel}: contains mailto link`);
  if (!/href="https:\/\/app\.arsenalvault\.com\/register(?:\?[^"]*)?"/.test(html)) failures.push(`${rel}: missing register CTA`);
  if (!html.includes("analytics.arsenalvault.com/script.js")) failures.push(`${rel}: missing analytics`);
  const hubspotLoaders = html.split("hs-script-loader").length - 1;
  if (hubspotLoaders !== 1) failures.push(`${rel}: expected one HubSpot loader, found ${hubspotLoaders}`);
  if (!html.includes("js.hs-scripts.com/245057554.js")) failures.push(`${rel}: missing HubSpot portal script`);
  if (/<script[^>]+src=["'][^"']*js\.hs-scripts\.com\/245057554\.js["']/.test(html)) {
    failures.push(`${rel}: HubSpot loader is not deferred until page load`);
  }
  if (!html.includes("window.addEventListener('load'")) failures.push(`${rel}: HubSpot loader does not wait for page load`);
  if (html.includes("cdn.tailwindcss.com")) failures.push(`${rel}: still loads Tailwind from the CDN`);
  if (!html.includes('href="/css/tailwind.css"')) failures.push(`${rel}: missing compiled Tailwind stylesheet`);
  for (const tag of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\swidth="\d+"/.test(tag[0]) || !/\sheight="\d+"/.test(tag[0])) {
      failures.push(`${rel}: image missing width or height (${tag[0].slice(0, 140)})`);
    }
  }
  const gtagLoaders = html.split("googletagmanager.com/gtag/js?").length - 1;
  if (gtagLoaders !== 1) failures.push(`${rel}: expected one gtag loader, found ${gtagLoaders}`);
  if (!html.includes("https://www.googletagmanager.com/gtag/js?id=AW-18064652064")) {
    failures.push(`${rel}: gtag is not loaded with AW-18064652064`);
  }
  const tracking = parseTracking(html, rel);
  if (tracking) {
    if (tracking.ga4Id !== "G-652RBNGMD2") failures.push(`${rel}: GA4 id is ${tracking.ga4Id}`);
    if (tracking.googleAdsId !== "AW-18064652064") failures.push(`${rel}: Google Ads id is ${tracking.googleAdsId}`);
    if (tracking.googleAdsConversionLabel !== "xw8jCPOQ8aMdEKDu8qVD") {
      failures.push(`${rel}: conversion label is ${tracking.googleAdsConversionLabel}`);
    }
    if (tracking.googleAdsSendTo !== "AW-18064652064/xw8jCPOQ8aMdEKDu8qVD") {
      failures.push(`${rel}: send_to is ${tracking.googleAdsSendTo}`);
    }
    if (tracking.googleAdsSendTo !== `${tracking.googleAdsId}/${tracking.googleAdsConversionLabel}`) {
      failures.push(`${rel}: send_to does not match the Ads id and label`);
    }
    const domains = Array.isArray(tracking.linkerDomains) ? tracking.linkerDomains.join(",") : "";
    if (domains !== "arsenalvault.com,app.arsenalvault.com") failures.push(`${rel}: linker domains are ${domains}`);
  }
  if (!html.includes("gtag('set', 'linker'")) failures.push(`${rel}: missing gtag linker`);
  if (!html.includes("accept_incoming: true")) failures.push(`${rel}: linker does not accept incoming cross-domain hits`);
  if (!html.includes("domains: tracking.linkerDomains")) failures.push(`${rel}: linker is not using the configured domains`);
  if (!html.includes("gtag('config', tracking.ga4Id")) failures.push(`${rel}: missing GA4 config`);
  if (!html.includes("gtag('config', tracking.googleAdsId")) failures.push(`${rel}: missing Google Ads config`);
  if (html.includes("gtag('event', 'conversion'") || html.includes('gtag("event", "conversion"')) {
    failures.push(`${rel}: site fires a Google Ads conversion; AV Sign-up is counted in the app`);
  }
  if (html.includes("AW-XXXXXXXXXX")) failures.push(`${rel}: still contains a Google Ads placeholder`);
}

const tailwindCss = await readFile(path.join(root, "css/tailwind.css"), "utf8");
if (tailwindCss.length < 10000) failures.push("css/tailwind.css is unexpectedly small");
if (!tailwindCss.includes(".text-av-gold")) failures.push("css/tailwind.css is missing av-gold utilities");
if (!tailwindCss.includes(".font-display")) failures.push("css/tailwind.css is missing the display font");

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}
const logoPath = path.join(process.cwd(), "static/img/av-shield-small.png");
const ogPath = path.join(process.cwd(), "img/av-shield-512.png");
const logoStat = await stat(logoPath);
const ogStat = await stat(ogPath);
const logoSize = pngSize(await readFile(logoPath));
const ogSize = pngSize(await readFile(ogPath));
if (logoStat.size > 8 * 1024) failures.push(`av-shield-small.png is ${logoStat.size} bytes, expected about 5 KB`);
if (logoSize.width !== 96 || logoSize.height !== 144) failures.push(`av-shield-small.png is ${logoSize.width}x${logoSize.height}, expected 96x144`);
if (ogStat.size > 90 * 1024) failures.push(`av-shield-512.png is ${ogStat.size} bytes`);
if (ogSize.width !== 512 || ogSize.height !== 512) failures.push("av-shield-512.png is no longer 512x512");

const startPage = await readFile(path.join(root, "start.html"), "utf8");
const startPrimary = "https://app.arsenalvault.com/register?utm_source=google&utm_medium=cpc&utm_campaign=av_gads_soft_v1&utm_content=start_primary";
const startSecondary = "https://arsenalvault.com/claim-prep-checklist.html?utm_source=google&utm_medium=cpc&utm_campaign=av_gads_soft_v1&utm_content=start_secondary";
if (!startPage.includes(startPrimary)) failures.push("start.html: missing av_gads_soft_v1 primary register CTA");
if (!startPage.includes(startSecondary)) failures.push("start.html: missing av_gads_soft_v1 claim-prep checklist CTA");
if (!startPage.includes('rel="canonical" href="https://arsenalvault.com/start"')) failures.push("start.html: canonical is not /start");
if (/free trial/i.test(startPage)) failures.push("start.html: says free trial");
if (startPage.includes("screenshots/")) failures.push("start.html: includes product screenshots");
if (startPage.includes("utm_medium=nav_cta") || startPage.includes("utm_medium=mobile_nav_cta") || startPage.includes("utm_campaign=free_account")) {
  failures.push("start.html: nav CTA still overwrites campaign tags");
}
const startAnchors = [...startPage.matchAll(/<a\b[^>]*href="([^"]+)"/gi)].map((match) => match[1]);
const allowedStartHrefs = new Set([
  "/start",
  startPrimary,
  startSecondary
]);
for (const href of startAnchors) {
  if (!allowedStartHrefs.has(href)) failures.push(`start.html: unexpected link ${href}`);
}
const primaryCount = startAnchors.filter((href) => href === startPrimary).length;
const secondaryCount = startAnchors.filter((href) => href === startSecondary).length;
if (primaryCount < 3) failures.push(`start.html: expected nav, hero, and bottom primary CTAs, found ${primaryCount}`);
if (secondaryCount !== 1) failures.push(`start.html: expected one secondary CTA, found ${secondaryCount}`);
if (!startPage.includes('href="/start"')) failures.push("start.html: logo does not stay on /start");
for (const leak of ["/features.html", "/pricing.html", "/blog/", "/about.html", "/support.html", "/contact.html", "/download.html", "/security.html", "/legal.html"]) {
  if (startPage.includes(`href="${leak}`)) failures.push(`start.html: still links to ${leak}`);
}

const htaccess = await readFile(path.join(root, ".htaccess"), "utf8");
const requiredRedirects = [
  ["www-to-apex", "RewriteRule ^(.*)$ https://arsenalvault.com/$1 [R=301,L,QSA]"],
  ["start.html", "RewriteRule ^start\\.html$ /start [R=301,L,QSA]"],
  ["jasper-partial-", "RewriteRule ^blog/jasper-partial-$ /blog/jasper-partial-recovery-serial-inventory.html [R=301,L]"],
  ["upgrade.html", "RewriteRule ^upgrade\\.html$ /pricing.html [R=301,L]"],
  ["upgrade", "RewriteRule ^upgrade$ /pricing.html [R=301,L]"],
  ["blog checklist", "RewriteRule ^blog/firearm-inventory-checklist\\.html$ /checklist/ [R=301,L]"],
  ["static checklist", "RewriteRule ^static/firearm-inventory-checklist\\.html$ /checklist/ [R=301,L]"],
  ["cost article", "RewriteRule ^blog/how-much-does-firearm-inventory-software-cost\\.html$ /pricing.html [R=301,L]"],
  ["encrypted vault", "RewriteRule ^blog/why-your-firearms-inventory-needs-an-encrypted-vault\\.html$ /security.html [R=301,L]"],
  ["legal-new", "RewriteRule ^legal-new\\.html$ /legal.html [R=301,L]"]
];
for (const [name, rule] of requiredRedirects) {
  if (!htaccess.includes(rule)) failures.push(`.htaccess: missing ${name} redirect`);
}
const wwwRuleAt = htaccess.indexOf("RewriteCond %{HTTP_HOST} ^www\\.arsenalvault\\.com$ [NC]");
const jasperRuleAt = htaccess.indexOf("RewriteRule ^blog/jasper-partial-$");
const cleanUrlRuleAt = htaccess.indexOf("RewriteRule ^(.+)$ $1.html [L,QSA]");
if (wwwRuleAt === -1 || jasperRuleAt === -1 || cleanUrlRuleAt === -1 || !(wwwRuleAt < jasperRuleAt && jasperRuleAt < cleanUrlRuleAt)) {
  failures.push(".htaccess: legacy redirects must stay after the www rule and before the clean-URL rewrite");
}

const sitemap = await readFile(path.join(root, "sitemap.xml"), "utf8");
const feed = await readFile(path.join(root, "feed.xml"), "utf8");
const blogIndex = await readFile(path.join(root, "blog/index.html"), "utf8");
const jasperPost = await readFile(path.join(root, "blog/jasper-partial-recovery-serial-inventory.html"), "utf8");
const fullJasperUrl = "https://arsenalvault.com/blog/jasper-partial-recovery-serial-inventory.html";
if (!sitemap.includes(`<loc>${fullJasperUrl}</loc>`)) failures.push("sitemap.xml: missing full Jasper post URL");
if (!feed.includes(`<link href="${fullJasperUrl}"/>`)) failures.push("feed.xml: missing full Jasper post URL");
if (!blogIndex.includes('href="/blog/jasper-partial-recovery-serial-inventory.html"')) {
  failures.push("blog/index.html: missing full Jasper post link");
}
if (!jasperPost.includes(`rel="canonical" href="${fullJasperUrl}"`)) failures.push("Jasper post: canonical is not the full slug");
if (!jasperPost.includes(`property="og:url" content="${fullJasperUrl}"`)) failures.push("Jasper post: og:url is not the full slug");
for (const [name, html] of [["sitemap.xml", sitemap], ["feed.xml", feed], ["blog/index.html", blogIndex], ["jasper post", jasperPost]]) {
  if (/jasper-partial-(?!recovery)/.test(html)) failures.push(`${name}: publishes truncated jasper-partial- URL`);
}
for (const file of requiredFiles.filter((file) => file.endsWith(".html"))) {
  const url = file === "index.html"
    ? "https://arsenalvault.com/"
    : file === "blog/index.html"
      ? "https://arsenalvault.com/blog/"
      : file === "start.html"
        ? "https://arsenalvault.com/start"
        : `https://arsenalvault.com/${file}`;
  if (!sitemap.includes(url)) failures.push(`sitemap.xml: missing ${url}`);
}

const founderPartial = await readFile(path.join(process.cwd(), "src/_includes/partials/founder-banner.njk"), "utf8");
if (!founderPartial.includes("pricing.showFounderBanner")) {
  failures.push("founder banner is not behind pricing.showFounderBanner");
}
const nunjucksEnv = nunjucks.configure(path.join(process.cwd(), "src/_includes"), { autoescape: true });
const founderOff = nunjucksEnv.render("partials/founder-banner.njk", {
  pricing: { ...pricing, showFounderBanner: false }
});
if (founderOff.trim()) failures.push("founder banner still renders when showFounderBanner is false");
const founderOn = nunjucksEnv.render("partials/founder-banner.njk", { pricing });
if (!founderOn.includes(pricing.founderUrl)) failures.push("founder banner is missing the app pricing link");
if (!founderOn.includes("Claim a founder spot")) failures.push("founder banner is missing the claim button");
if (!founderOn.includes(pricing.founderCloseDate)) failures.push("founder banner is missing the close date");
if (/—/.test(founderOn)) failures.push("founder banner contains an em dash");
if (/of 100 left|spots left|spots remaining|\d+ of 100/i.test(founderOn)) {
  failures.push("founder banner invents a live spots counter");
}

const pricingPage = await readFile(path.join(root, "pricing.html"), "utf8");
const homePage = await readFile(path.join(root, "index.html"), "utf8");
const downloadPage = await readFile(path.join(root, "download.html"), "utf8");
const pricingSurfaces = [
  ["pricing.html", pricingPage],
  ["index.html", homePage],
  ["download.html", downloadPage]
];

function requireText(file, html, text) {
  if (!html.includes(text)) failures.push(`${file}: missing ${text}`);
}

for (const [file, html] of pricingSurfaces) {
  if (/trial/i.test(html)) failures.push(`${file}: contains trial language`);
  if (/MOST POPULAR|Most popular/i.test(html)) failures.push(`${file}: still says Most popular`);
  if (html.includes("$36")) failures.push(`${file}: still shows the old $36 Private Vault price`);
}
if (pricingPage.includes("\u2014")) failures.push("pricing.html: contains an em dash");
if (downloadPage.includes("\u2014")) failures.push("download.html: contains an em dash");

requireText("pricing.html", pricingPage, "Free forever for up to 5 firearms");
requireText("pricing.html", pricingPage, "Best for insurance");
requireText("pricing.html", pricingPage, "Unlimited firearms");
requireText("pricing.html", pricingPage, "2 months free");
requireText("pricing.html", pricingPage, "save 20%");
requireText("pricing.html", pricingPage, pricing.yearlySavingsLabel);
requireText("pricing.html", pricingPage, "Annual license, renews yearly");
requireText("pricing.html", pricingPage, "data-billing=\"monthly\"");
requireText("pricing.html", pricingPage, "data-billing=\"yearly\"");
requireText("pricing.html", pricingPage, `$${pricing.basic.monthly}`);
requireText("pricing.html", pricingPage, `$${pricing.basic.yearly}`);
requireText("pricing.html", pricingPage, `$${pricing.pro.monthly}`);
requireText("pricing.html", pricingPage, `$${pricing.pro.yearly}`);
requireText("pricing.html", pricingPage, `$${pricing.ultimate.monthly}`);
requireText("pricing.html", pricingPage, `$${pricing.ultimate.yearly}`);
requireText("pricing.html", pricingPage, `$${pricing.privateVault.monthly}`);
requireText("pricing.html", pricingPage, `$${pricing.privateVault.yearly}`);
requireText("pricing.html", pricingPage, "Up to 10");
if (pricingPage.includes("10+")) failures.push("pricing.html: still says 10+ members");

if (pricing.showFounderBanner) {
  requireText("pricing.html", pricingPage, "id=\"founder-lifetime\"");
  requireText("pricing.html", pricingPage, pricing.founderUrl);
  requireText("pricing.html", pricingPage, `$${pricing.founderPrice}`);
  requireText("pricing.html", pricingPage, "What is Founder Lifetime?");
  requireText("pricing.html", pricingPage, pricing.founderCloseDate);
} else if (pricingPage.includes("id=\"founder-lifetime\"") || pricingPage.includes("Claim a founder spot")) {
  failures.push("pricing.html: founder banner is present while showFounderBanner is false");
}
if (/of 100 left|spots left|spots remaining/i.test(pricingPage)) {
  failures.push("pricing.html: invents a live spots counter");
}

const supportedAppCategories = new Set([
  "GameApplication",
  "SocialNetworkingApplication",
  "TravelApplication",
  "ShoppingApplication",
  "SportsApplication",
  "LifestyleApplication",
  "BusinessApplication",
  "DesignApplication",
  "DeveloperApplication",
  "DriverApplication",
  "EducationalApplication",
  "HealthApplication",
  "FinanceApplication",
  "SecurityApplication",
  "BrowserApplication",
  "CommunicationApplication",
  "DesktopEnhancementApplication",
  "EntertainmentApplication",
  "MultimediaApplication",
  "HomeApplication",
  "UtilitiesApplication",
  "ReferenceApplication"
]);
const merchantKeys = [
  "aggregateRating",
  "review",
  "shippingDetails",
  "hasMerchantReturnPolicy",
  "gtin",
  "gtin8",
  "gtin12",
  "gtin13",
  "gtin14",
  "brand"
];

function walkJsonLd(node, rel, path) {
  if (Array.isArray(node)) {
    node.forEach((item, index) => walkJsonLd(item, rel, `${path}[${index}]`));
    return;
  }
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    if (merchantKeys.includes(key)) failures.push(`${rel}: JSON-LD ${path}.${key} must not be present`);
    if (key === "@type" && (value === "Product" || (Array.isArray(value) && value.includes("Product")))) {
      failures.push(`${rel}: JSON-LD Product type at ${path}`);
    }
    walkJsonLd(value, rel, `${path}.${key}`);
  }
}

function expectedOffers() {
  const offers = [
    ["Free", pricing.free],
    ["Basic monthly", pricing.basic.monthly],
    ["Basic yearly", pricing.basic.yearly],
    ["Pro monthly", pricing.pro.monthly],
    ["Pro yearly", pricing.pro.yearly],
    ["Ultimate monthly", pricing.ultimate.monthly],
    ["Ultimate yearly", pricing.ultimate.yearly],
    ["Private Vault monthly", pricing.privateVault.monthly],
    ["Private Vault yearly", pricing.privateVault.yearly],
    ["Desktop Basic yearly", pricing.desktop.basic],
    ["Desktop Pro yearly", pricing.desktop.pro],
    ["Desktop Ultimate yearly", pricing.desktop.ultimate]
  ];
  if (pricing.showFounderBanner) offers.push(["Founder Lifetime", pricing.founderPrice]);
  return offers;
}

function assertSoftwareApplication(rel, data) {
  if (data["@context"] !== "https://schema.org") failures.push(`${rel}: JSON-LD context is ${data["@context"]}`);
  if (data["@type"] !== "SoftwareApplication") failures.push(`${rel}: JSON-LD type is ${data["@type"]}`);
  if (data.name !== "Arsenal Vault") failures.push(`${rel}: JSON-LD name is ${data.name}`);
  if (data.applicationCategory !== "LifestyleApplication") {
    failures.push(`${rel}: applicationCategory is ${data.applicationCategory}`);
  }
  if (!supportedAppCategories.has(data.applicationCategory)) {
    failures.push(`${rel}: applicationCategory is not a Google-supported app type`);
  }
  if (data.operatingSystem !== "Web, Windows") failures.push(`${rel}: operatingSystem is ${data.operatingSystem}`);
  if (data.url !== "https://arsenalvault.com/") failures.push(`${rel}: JSON-LD url is ${data.url}`);
  const publisher = data.publisher || {};
  if (publisher["@type"] !== "Organization" || publisher.name !== "Arsenal Vault") {
    failures.push(`${rel}: publisher is not an Organization named Arsenal Vault`);
  }
  if (!Array.isArray(data.offers)) failures.push(`${rel}: offers is not an array`);
  const expected = expectedOffers();
  const offers = Array.isArray(data.offers) ? data.offers : [];
  if (offers.length !== expected.length) {
    failures.push(`${rel}: expected ${expected.length} offers, found ${offers.length}`);
  }
  expected.forEach(([name, amount], index) => {
    const offer = offers[index];
    if (!offer) return;
    if (offer["@type"] !== "Offer") failures.push(`${rel}: offer ${name} type is ${offer["@type"]}`);
    if (offer.name !== name) failures.push(`${rel}: offer ${index} name is ${offer.name}`);
    if (String(offer.price) !== String(amount)) failures.push(`${rel}: offer ${name} price is ${offer.price}, expected ${amount}`);
    if (typeof offer.price !== "number") failures.push(`${rel}: offer ${name} price is not a number`);
    if (offer.priceCurrency !== "USD") failures.push(`${rel}: offer ${name} currency is ${offer.priceCurrency}`);
    if (offer.availability !== "https://schema.org/InStock") {
      failures.push(`${rel}: offer ${name} availability is ${offer.availability}`);
    }
    if (offer.url !== "https://arsenalvault.com/pricing") failures.push(`${rel}: offer ${name} url is ${offer.url}`);
  });
  walkJsonLd(data, rel, "$");
}

const pricingJsonLd = [...pricingPage.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
if (pricingJsonLd.length !== 2) failures.push(`pricing.html: expected SoftwareApplication and FAQ JSON-LD, found ${pricingJsonLd.length}`);
const pricingParsed = [];
for (const block of pricingJsonLd) {
  try {
    pricingParsed.push(JSON.parse(block[1]));
  } catch (error) {
    failures.push(`pricing.html JSON-LD did not parse: ${error.message}`);
  }
}
const pricingApp = pricingParsed.find((data) => data["@type"] === "SoftwareApplication");
const pricingFaq = pricingParsed.find((data) => data["@type"] === "FAQPage");
if (!pricingApp) failures.push("pricing.html: missing SoftwareApplication JSON-LD");
else assertSoftwareApplication("pricing.html", pricingApp);
if (!pricingFaq) failures.push("pricing.html: missing FAQ JSON-LD");
else {
  walkJsonLd(pricingFaq, "pricing.html", "$");
  if (!JSON.stringify(pricingFaq).includes("Free forever for up to 5 firearms")) {
    failures.push("pricing.html FAQ JSON-LD missing free-plan wording");
  }
}
if (pricingPage.includes('"@type": "Product"') || pricingPage.includes('"@type":"Product"')) {
  failures.push("pricing.html: still publishes Product JSON-LD");
}

requireText("index.html", homePage, "Best for insurance");
requireText("index.html", homePage, `$${pricing.basic.yearly}`);
requireText("index.html", homePage, `$${pricing.pro.yearly}`);
requireText("index.html", homePage, `$${pricing.ultimate.yearly}`);
requireText("index.html", homePage, "data-billing=\"yearly\"");
const homeJsonBlocks = [...homePage.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
if (homeJsonBlocks.length !== 1) failures.push(`index.html: expected one JSON-LD block, found ${homeJsonBlocks.length}`);
let homeApp = null;
for (const block of homeJsonBlocks) {
  try {
    const data = JSON.parse(block[1]);
    if (data["@type"] === "SoftwareApplication") homeApp = data;
    walkJsonLd(data, "index.html", "$");
  } catch (error) {
    failures.push(`index.html JSON-LD did not parse: ${error.message}`);
  }
}
if (!homeApp) failures.push("index.html: missing SoftwareApplication JSON-LD");
else {
  assertSoftwareApplication("index.html", homeApp);
  if (pricingApp && JSON.stringify(homeApp) !== JSON.stringify(pricingApp)) {
    failures.push("index.html and pricing.html SoftwareApplication JSON-LD differ");
  }
}
if (homePage.includes('"@type": "Product"') || homePage.includes('"@type":"Product"')) {
  failures.push("index.html: still publishes Product JSON-LD");
}

for (const file of htmlFiles) {
  const rel = path.relative(root, file);
  if (rel === "index.html" || rel === "pricing.html") continue;
  const html = await readFile(file, "utf8");
  if (html.includes("SoftwareApplication")) failures.push(`${rel}: unexpected SoftwareApplication schema`);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const block of blocks) {
    try {
      walkJsonLd(JSON.parse(block[1]), rel, "$");
    } catch (error) {
      failures.push(`${rel}: JSON-LD did not parse: ${error.message}`);
    }
  }
}

const supportPage = await readFile(path.join(root, "support.html"), "utf8");
const securityPage = await readFile(path.join(root, "security.html"), "utf8");
if (supportPage.includes("$36") || securityPage.includes("$36")) {
  failures.push("support or security still shows the old $36 Private Vault price");
}
requireText("support.html", supportPage, `$${pricing.privateVault.yearly}/yr`);
requireText("download.html", downloadPage, "Annual license, renews yearly");

const claimPrep = await readFile(path.join(root, "claim-prep-checklist.html"), "utf8");
const claimThanks = await readFile(path.join(root, "claim-prep-checklist-thanks.html"), "utf8");
const robots = await readFile(path.join(root, "robots.txt"), "utf8");
const pdfHref = /href="[^"]*AV-firearm-insurance-claim-prep-checklist\.pdf"/;
if (pdfHref.test(claimPrep)) failures.push("claim-prep-checklist.html links the PDF before the email form");
if (pdfHref.test(claimThanks)) failures.push("claim-prep-checklist-thanks.html publishes a PDF href before the gate cookie");
if (!claimPrep.includes("av_claim_prep=1")) failures.push("claim-prep form does not set the gate cookie");
if (!claimPrep.includes("/submissions/v3/integration/submit/")) failures.push("claim-prep form does not post to the HubSpot capture");
if (!claimThanks.includes("TODO(Marketer)")) failures.push("claim-prep thanks page is missing TODO(Marketer) placeholder copy");
if (!claimThanks.includes("av_claim_prep=1")) failures.push("thanks page does not check the gate cookie");
if (!claimThanks.includes("link.href = '/static/AV-firearm-insurance-claim-prep-checklist.pdf'")) {
  failures.push("thanks page does not reveal the PDF after the gate cookie");
}
const pdfRule = "RewriteRule ^static/AV-firearm-insurance-claim-prep-checklist\\.pdf$ - [F,L]";
const pdfCond = "RewriteCond %{HTTP_COOKIE} !av_claim_prep=1";
if (!htaccess.includes(pdfRule) || !htaccess.includes(pdfCond)) failures.push(".htaccess: claim-prep PDF is not denied without the gate cookie");
if (!(htaccess.indexOf(pdfCond) < htaccess.indexOf(pdfRule) && htaccess.indexOf(pdfRule) < cleanUrlRuleAt)) {
  failures.push(".htaccess: claim-prep PDF rule must stay before the clean-URL rewrite");
}
const thanksSlashRule = "RewriteRule ^(.+)/$ /$1.html [R=301,L,QSA]";
const startSlashRule = "RewriteRule ^start/$ /start [R=301,L,QSA]";
if (!htaccess.includes(thanksSlashRule)) failures.push(".htaccess: missing trailing-slash to .html redirect");
if (!htaccess.includes(startSlashRule)) failures.push(".htaccess: missing /start/ to /start redirect");
if (!(htaccess.indexOf(startSlashRule) < htaccess.indexOf(thanksSlashRule) && htaccess.indexOf(thanksSlashRule) < cleanUrlRuleAt)) {
  failures.push(".htaccess: trailing-slash redirects must stay before the clean-URL rewrite");
}
if (!(htaccess.indexOf(pdfRule) < htaccess.indexOf(thanksSlashRule))) {
  failures.push(".htaccess: claim-prep PDF rule must stay before the trailing-slash redirects");
}
if (!robots.includes("Disallow: /static/AV-firearm-insurance-claim-prep-checklist.pdf")) {
  failures.push("robots.txt: claim-prep PDF is not disallowed");
}

// Help Center: hub, 7 guides, JSON-LD, links, sitemap, and screenshot placeholders.
const helpCenter = require("../src/_data/helpCenter.js");
const guideSlugs = [
  "getting-started",
  "add-a-firearm",
  "import-firearms-from-spreadsheet",
  "track-ammunition",
  "share-vault-with-spouse",
  "inventory-firearms-for-insurance",
  "private-vault-security"
];
const supportSlashRule = "RewriteRule ^support/$ /support.html [R=301,L]";
if (!htaccess.includes(supportSlashRule)) failures.push(".htaccess: missing /support/ to /support.html redirect");
if (!(htaccess.indexOf(startSlashRule) < htaccess.indexOf(supportSlashRule) && htaccess.indexOf(supportSlashRule) < htaccess.indexOf(thanksSlashRule))) {
  failures.push(".htaccess: /support/ redirect must sit between the /start/ rule and the generic trailing-slash rule");
}
const supportHub = await readFile(path.join(root, "support.html"), "utf8");
if (!supportHub.includes('id="guides"')) failures.push("support.html: missing #guides section");
if (!supportHub.includes('id="faq"') || !supportHub.includes('id="docs"')) failures.push("support.html: #faq or #docs anchor is gone");
if (supportHub.includes("Collection Overview")) failures.push("support.html: still names a Collection Overview report that does not exist in the app");
const guideTitles = new Set();
const jsonLdOf = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const hubLd = jsonLdOf(supportHub).find((d) => d["@type"] === "ItemList");
if (!hubLd || hubLd.itemListElement.length !== guideSlugs.length) failures.push("support.html: guide ItemList JSON-LD is missing or the wrong length");
for (const slug of guideSlugs) {
  const rel = `support/${slug}.html`;
  const canonical = `https://arsenalvault.com/${rel}`;
  let html;
  try {
    html = await readFile(path.join(root, rel), "utf8");
  } catch {
    failures.push(`${rel}: guide was not built`);
    continue;
  }
  if (!html.includes(`<link rel="canonical" href="${canonical}">`)) failures.push(`${rel}: canonical is wrong`);
  if (!sitemap.includes(`<loc>${canonical}</loc>`)) failures.push(`sitemap.xml: missing ${canonical}`);
  if (!supportHub.includes(`href="/${rel}"`)) failures.push(`support.html: does not link to ${rel}`);
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
  if (!title || title.length > 70) failures.push(`${rel}: title is missing or over 70 characters (${title.length})`);
  if (guideTitles.has(title)) failures.push(`${rel}: duplicate title`);
  guideTitles.add(title);
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  if (desc.length < 80 || desc.length > 170) failures.push(`${rel}: meta description length is ${desc.length}, expected 80 to 170`);
  if ((html.match(/<h1\b/g) || []).length !== 1) failures.push(`${rel}: expected exactly one h1`);
  if (html.includes("\u2014")) failures.push(`${rel}: contains an em dash`);
  let blocks = [];
  try {
    blocks = jsonLdOf(html);
  } catch (error) {
    failures.push(`${rel}: JSON-LD did not parse: ${error.message}`);
  }
  const howTo = blocks.find((d) => d["@type"] === "HowTo");
  const faq = blocks.find((d) => d["@type"] === "FAQPage");
  const crumbs = blocks.find((d) => d["@type"] === "BreadcrumbList");
  if (!howTo || !howTo.step || howTo.step.length < 3) failures.push(`${rel}: HowTo JSON-LD is missing or has fewer than 3 steps`);
  else {
    const stepCount = (html.match(/<li id="step-\d+"/g) || []).length;
    if (stepCount !== howTo.step.length) failures.push(`${rel}: ${stepCount} visible steps but ${howTo.step.length} in HowTo JSON-LD`);
    howTo.step.forEach((step, i) => {
      if (step.position !== i + 1 || !step.name || !step.text) failures.push(`${rel}: HowTo step ${i + 1} is incomplete`);
      if (step.url !== `${canonical}#step-${i + 1}`) failures.push(`${rel}: HowTo step ${i + 1} url is wrong`);
    });
  }
  if (!faq || !faq.mainEntity || faq.mainEntity.length < 2) failures.push(`${rel}: FAQPage JSON-LD is missing or too short`);
  else {
    const visibleQuestions = (html.match(/<summary [^>]*>/g) || []).length;
    if (visibleQuestions !== faq.mainEntity.length) failures.push(`${rel}: FAQ JSON-LD does not match the visible questions`);
  }
  if (!crumbs || crumbs.itemListElement.length !== 3) failures.push(`${rel}: BreadcrumbList JSON-LD is missing or wrong`);
  const utm = new RegExp(`href="https://app\\.arsenalvault\\.com/register\\?utm_source=help&utm_medium=cta&utm_campaign=${slug.replace(/-/g, "_")}&utm_content=(header|end)"`, "g");
  if ((html.match(utm) || []).length < 2) failures.push(`${rel}: header and end register CTAs with the help UTMs are missing`);
  const related = (html.match(/Related guides/g) || []).length;
  if (!related) failures.push(`${rel}: no related guides block`);
  for (const link of html.matchAll(/href="(\/support\/[^"#]+)(?:#[^"]*)?"/g)) {
    try {
      await stat(path.join(root, link[1]));
    } catch {
      failures.push(`${rel}: broken internal link ${link[1]}`);
    }
  }
  const placeholders = (html.match(/data-screenshot-placeholder="/g) || []).length;
  const shots = (html.match(/<figure class="mt-4"/g) || []).length;
  if (helpCenter.showPlaceholders === false && placeholders) failures.push(`${rel}: placeholders are still showing but showPlaceholders is false`);
  if (helpCenter.showPlaceholders === false && Object.keys(helpCenter.screenshots).length === 0 && shots) failures.push(`${rel}: screenshots listed without any images`);
  if (/(?:serial|SN)[^<]{0,20}:\s*[A-Z]{2,3}\d{5,}/.test(html)) failures.push(`${rel}: looks like a real-style serial number in the copy`);
}
for (const [id, image] of Object.entries(helpCenter.screenshots)) {
  try {
    await stat(path.join(process.cwd(), image.src.replace(/^\//, "")));
  } catch {
    failures.push(`helpCenter.js: screenshot ${id} points at a missing file (${image.src})`);
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`Generated site check passed (${htmlFiles.length} HTML files).`);
