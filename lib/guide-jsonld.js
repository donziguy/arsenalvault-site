// JSON-LD builders for the Help Center guides. Each returns a JSON string that
// is safe to place inside <script type="application/ld+json">.

function stripHtml(value) {
  return String(value || "")
    .replace(/([^.!?:;,\s])\s*<\/li>/g, "$1. ")
    .replace(/<\/(?:p|li|ul|ol|h[1-6]|div)>|<br\s*\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function toScriptJson(value) {
  return JSON.stringify(value, null, 2).replace(/</g, "\\u003c");
}

function howToJsonLd(steps, name, canonical, description) {
  return toScriptJson({
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    description: stripHtml(description),
    step: (steps || []).map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: stripHtml(step.title),
      text: stripHtml(step.body),
      url: `${canonical}#step-${index + 1}`
    }))
  });
}

function faqJsonLd(faq) {
  return toScriptJson({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: (faq || []).map((item) => ({
      "@type": "Question",
      name: stripHtml(item.q),
      acceptedAnswer: { "@type": "Answer", text: stripHtml(item.a) }
    }))
  });
}

function breadcrumbJsonLd(title, canonical) {
  return toScriptJson({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Arsenal Vault", item: "https://arsenalvault.com/" },
      { "@type": "ListItem", position: 2, name: "Help Center", item: "https://arsenalvault.com/support.html" },
      { "@type": "ListItem", position: 3, name: stripHtml(title), item: canonical }
    ]
  });
}

function guideListJsonLd(guides) {
  return toScriptJson({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Arsenal Vault how-to guides",
    itemListElement: (guides || []).map((guide, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: stripHtml(guide.data.h1),
      url: guide.data.canonical
    }))
  });
}

module.exports = { stripHtml, howToJsonLd, faqJsonLd, breadcrumbJsonLd, guideListJsonLd };
