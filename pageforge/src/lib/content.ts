export interface FeatureItem {
  icon: string
  title: string
  description: string
}

export const FEATURES: FeatureItem[] = [
  {
    icon: "FileText",
    title: "Full HTML/CSS/JS rendering",
    description:
      "Real headless Chromium renders your markup — flexbox, grid, web fonts and JavaScript all behave exactly like a browser.",
  },
  {
    icon: "Camera",
    title: "URL screenshots",
    description:
      "Capture any public web page as PNG or JPEG with configurable viewport, full-page mode and quality. Private-network access is blocked.",
  },
  {
    icon: "Braces",
    title: "Template variables",
    description:
      "Generate HTML with your own templating engine (Jinja, EJS, Handlebars), then send the finished markup to a single POST endpoint.",
  },
  {
    icon: "Activity",
    title: "99.9% uptime target",
    description:
      "A shared, always-warm Chromium pool keeps p95 render times low and recovers automatically if a render process crashes.",
  },
  {
    icon: "CreditCard",
    title: "Usage-based pricing",
    description:
      "Start free with 100 renders/month. Scale to 20,000 renders/month on Scale. Pay only for the volume you actually render.",
  },
  {
    icon: "Terminal",
    title: "SDK-ready REST",
    description:
      "Plain JSON in, binary out. Works with curl, fetch, axios, Python requests — any HTTP client becomes your PDF SDK.",
  },
]

export interface FaqItem {
  question: string
  answer: string
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How do I convert HTML to PDF with the API?",
    answer:
      "Send a POST request to /v1/pdf with your API key and a JSON body containing your markup in the html field. PageForge renders it in headless Chromium and returns the finished PDF as application/pdf. You can also pass a public url instead of raw html.",
  },
  {
    question: "Can I take a screenshot of any web page?",
    answer:
      "Yes — POST the page URL to /v1/screenshot and receive a PNG or JPEG image. You can control width, height, format and full-page capture. For security, URLs pointing at localhost, private networks and cloud metadata endpoints are rejected (SSRF protection).",
  },
  {
    question: "How is usage counted and what happens when I hit the limit?",
    answer:
      "Every successful render (PDF or screenshot) counts against your plan's monthly quota — 100 renders/month on Free up to 20,000/month on Scale. When the quota is exhausted the API returns a 402 status until the next billing cycle resets on the 1st.",
  },
  {
    question: "Is my API key secure?",
    answer:
      "Keys are shown once at creation and stored only as SHA-256 hashes, so a database leak can never expose them. Every request must carry the key in the Authorization: Bearer header, is rate limited by plan (10/min on Free up to 120/min on Scale), and you can revoke keys instantly from the dashboard.",
  },
  {
    question: "Do you support invoices, reports and other dynamic documents?",
    answer:
      "That is the most common use case. Build an HTML template for your invoice or report, fill it with data on your server, and POST the rendered HTML. printBackground is enabled by default, and page size, margins and filename are all controllable via options.",
  },
]

export const ERROR_CODES: { status: number; code: string; meaning: string; fix: string }[] = [
  {
    status: 401,
    code: "invalid_api_key",
    meaning: "Missing, malformed or revoked API key.",
    fix: "Send Authorization: Bearer pf_live_... with a key created in your dashboard.",
  },
  {
    status: 402,
    code: "quota_exceeded",
    meaning: "Monthly plan quota exhausted.",
    fix: "Upgrade your plan or wait for the monthly reset on the 1st.",
  },
  {
    status: 429,
    code: "rate_limited",
    meaning: "Plan rate limit exceeded: 10/min (Free), 20/min (Starter), 60/min (Growth), 120/min (Scale); 5/min for the public demo.",
    fix: "Back off and retry after the Retry-After interval, or upgrade for a higher limit.",
  },
  {
    status: 422,
    code: "bad_request",
    meaning: "Invalid JSON, missing html/url, oversized body (> 2 MB) or blocked URL.",
    fix: "Check the error message; validate your body against the schema.",
  },
  {
    status: 500,
    code: "render_failed",
    meaning: "The renderer could not complete the job (timeout, crashed page, malformed HTML).",
    fix: "Retry once; if it persists, simplify the document or contact support.",
  },
]
