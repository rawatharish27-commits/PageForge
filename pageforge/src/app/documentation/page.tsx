import type { Metadata } from "next";
import { ShieldCheck, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OriginCodeBlock } from "@/components/origin-code-block";
import { ERROR_CODES } from "@/lib/content";

export const metadata: Metadata = {
  title: "API Documentation — HTML to PDF & Screenshot endpoints",
  description:
    "PageForge API docs: authenticate with a Bearer key, POST /v1/pdf to convert HTML or a URL into a PDF, POST /v1/screenshot to capture pages as PNG/JPEG. Error codes, rate limits and examples.",
  alternates: { canonical: "/documentation" },
};

function ParamTable({
  rows,
}: {
  rows: { name: string; type: string; required: boolean; description: string }[]
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200">
      <Table>
        <TableHeader>
          <TableRow className="bg-zinc-50">
            <TableHead className="font-semibold">Parameter</TableHead>
            <TableHead className="font-semibold">Type</TableHead>
            <TableHead className="font-semibold">Required</TableHead>
            <TableHead className="font-semibold">Description</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.name}>
              <TableCell className="font-mono text-[13px] font-medium text-zinc-900">{r.name}</TableCell>
              <TableCell className="font-mono text-[13px] text-zinc-500">{r.type}</TableCell>
              <TableCell>
                {r.required ? (
                  <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">required</Badge>
                ) : (
                  <Badge variant="secondary">optional</Badge>
                )}
              </TableCell>
              <TableCell className="text-sm text-zinc-600">{r.description}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function DocSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-zinc-200 py-10 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-bold tracking-tight text-zinc-900">{title}</h2>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}

export default function DocsPage() {
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
          {/* On-page nav */}
          <nav className="hidden lg:block" aria-label="Docs sections">
            <ul className="sticky top-24 space-y-1 text-sm">
              {[
                ["authentication", "Authentication"],
                ["post-pdf", "POST /v1/pdf"],
                ["post-screenshot", "POST /v1/screenshot"],
                ["get-usage", "GET /v1/usage"],
                ["sdks", "SDK examples"],
                ["rate-limits", "Rate limits & quotas"],
                ["security", "Security & SSRF"],
                ["errors", "Error codes"],
                ["billing", "Billing & webhooks"],
              ].map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="block rounded-md px-3 py-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="max-w-3xl space-y-10">
            <header>
              <p className="font-mono text-sm text-emerald-700">API reference</p>
              <h1 className="mt-2 text-4xl font-bold tracking-tight text-zinc-900">
                PageForge API Documentation
              </h1>
              <p className="mt-4 text-zinc-600">
                Two endpoints, JSON in, binary out. All requests are HTTPS POST with a Bearer API
                key. Every snippet below targets this deployment and works as-is once you paste
                your own key.
              </p>
            </header>

            <DocSection id="authentication" title="Authentication">
              <p className="text-zinc-600">
                Create a key in your{" "}
                <a href="/dashboard" className="font-medium text-zinc-900 underline underline-offset-4">
                  dashboard
                </a>
                . Keys look like <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">pf_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx</code>{" "}
                and are displayed only once — store them in an environment variable, never in
                source control. Send them in the <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">Authorization</code> header:
              </p>
              <OriginCodeBlock
                language="http"
                ariaLabel="Authorization header example"
                codeTemplate={`Authorization: Bearer pf_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}
              />
              <p className="text-sm text-zinc-500">
                Requests without a valid key return <code className="font-mono">401 invalid_api_key</code>.
                Revoked keys stop working immediately.
              </p>
            </DocSection>

            <DocSection id="post-pdf" title="POST /v1/pdf">
              <p className="text-zinc-600">
                Converts HTML markup — or any public URL — into a PDF rendered by headless
                Chromium. Returns <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">application/pdf</code>{" "}
                with the rendered document.
              </p>
              <ParamTable
                rows={[
                  { name: "html", type: "string", required: false, description: "HTML document to render. Mutually exclusive with url — html wins if both are sent. Max ~1.5M characters." },
                  { name: "url", type: "string", required: false, description: "Public http(s) URL to convert. Must resolve to a public IP (private ranges and metadata endpoints are blocked)." },
                  { name: "options.pageSize", type: '"A4" | "Letter"', required: false, description: "Page format for the PDF. Defaults to A4. Ignored when options.width + options.height are provided." },
                  { name: "options.width / options.height", type: "number (mm, 10–2000)", required: false, description: "Custom page dimensions in millimetres (e.g. 210×297 for A4, 100×50 for a ticket). Overrides pageSize when both are set." },
                  { name: "options.orientation", type: '"portrait" | "landscape"', required: false, description: 'Page orientation. Defaults to "portrait".' },
                  { name: "options.margin", type: "CSS length", required: false, description: 'Margin applied to all four sides, e.g. "12mm", "0.5in", "24px". Defaults to "12mm".' },
                  { name: "options.filename", type: "string", required: false, description: 'Base name used in Content-Disposition, e.g. "invoice". Defaults to "pageforge".' },
                  { name: "options.displayHeaderFooter", type: "boolean", required: false, description: "Render the header/footer templates on every page. Defaults to false." },
                  { name: "options.headerTemplate / options.footerTemplate", type: "HTML string", required: false, description: 'Header/footer HTML snippets (max 10k chars each). Chromium classes like pageNumber and totalPages are available. Requires displayHeaderFooter.' },
                  { name: "options.pageRanges", type: "string", required: false, description: 'Comma-separated page ranges to keep, e.g. "1-5, 8, 11-13".' },
                  { name: "options.scale", type: "number 0.1–2", required: false, description: "Page scaling factor. Defaults to 1." },
                ]}
              />
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example for HTML to PDF"
                codeTemplate={`curl -X POST {{ORIGIN}}/api/v1/pdf \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Hello from PageForge</h1><p>Rendered today</p>",
    "options": { "pageSize": "A4", "margin": "12mm", "filename": "hello" }
  }' \\
  --output hello.pdf`}
              />
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example converting a URL to PDF"
                codeTemplate={`# convert a live web page into a PDF
curl -X POST {{ORIGIN}}/api/v1/pdf \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com", "options": {"filename": "example"}}' \\
  --output example.pdf`}
              />
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example with custom page size and header footer"
                codeTemplate={`# a 100x50mm ticket with a numbered footer
curl -X POST {{ORIGIN}}/api/v1/pdf \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Ticket #0042</h1>",
    "options": {
      "width": 100, "height": 50,
      "displayHeaderFooter": true,
      "footerTemplate": "<div style=\"font-size:9px;width:100%;text-align:center\">Page <span class=pageNumber></span>/<span class=totalPages></span></div>"
    }
  }' \\
  --output ticket.pdf`}
              />
              <OriginCodeBlock
                language="javascript"
                ariaLabel="JavaScript fetch example for HTML to PDF"
                codeTemplate={`const res = await fetch("{{ORIGIN}}/api/v1/pdf", {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${process.env.PAGEFORGE_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    html: "<h1>Weekly report</h1><p>42 signups, 8 upgrades</p>",
    options: { pageSize: "A4", margin: "12mm", filename: "weekly-report" },
  }),
});

if (!res.ok) {
  const { error } = await res.json();
  throw new Error(\`\${res.status} \${error.code}: \${error.message}\`);
}

const pdf = Buffer.from(await res.arrayBuffer());
require("fs").writeFileSync("weekly-report.pdf", pdf);`}
              />
            </DocSection>

            <DocSection id="post-screenshot" title="POST /v1/screenshot">
              <p className="text-zinc-600">
                Captures a public web page as an image. Returns{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">image/png</code>{" "}
                or <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">image/jpeg</code>.
              </p>
              <ParamTable
                rows={[
                  { name: "url", type: "string", required: true, description: "Public http(s) URL to capture. Private/internal addresses are rejected with 422." },
                  { name: "options.width", type: "int 16–3840", required: false, description: "Viewport width in pixels. Defaults to 1280." },
                  { name: "options.height", type: "int 16–2160", required: false, description: "Viewport height in pixels. Defaults to 720." },
                  { name: "options.format", type: '"png" | "jpeg"', required: false, description: 'Output format. Defaults to "png".' },
                  { name: "options.fullPage", type: "boolean", required: false, description: "Capture the entire scrollable page instead of just the viewport. Defaults to false." },
                  { name: "options.quality", type: "int 10–100", required: false, description: "JPEG quality (ignored for PNG)." },
                ]}
              />
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example for URL screenshot"
                codeTemplate={`curl -X POST {{ORIGIN}}/api/v1/screenshot \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com",
    "options": { "width": 1280, "height": 720, "format": "png", "fullPage": false }
  }' \\
  --output screenshot.png`}
              />
            </DocSection>

            <DocSection id="get-usage" title="GET /v1/usage">
              <p className="text-zinc-600">
                Machine-readable quota for the calling API key — poll it to back off before hitting
                <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">402</code>
                or <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">429</code>.
              </p>
              <OriginCodeBlock
                language="bash"
                ariaLabel="curl example for usage endpoint"
                codeTemplate={`curl {{ORIGIN}}/api/v1/usage \\
  -H "Authorization: Bearer pf_live_YOUR_API_KEY"`}
              />
              <OriginCodeBlock
                language="json"
                ariaLabel="usage endpoint response"
                codeTemplate={`{
  "plan": "GROWTH",
  "monthlyUsed": 1234,
  "monthlyLimit": 5000,
  "monthlyRemaining": 3766,
  "resetsAt": "2027-01-01T00:00:00.000Z",
  "rateLimitPerMinute": 60,
  "daily": [ { "date": "2026-12-25", "renders": 42 } ]
}`}
              />
            </DocSection>

            <DocSection id="sdks" title="SDK examples">
              <p className="text-zinc-600">
                The API is plain JSON in, binary out — any HTTP client works. The Node.js and Python
                snippets below are executed against the live API as part of the test suite; the PHP
                and Java examples are reference implementations of the same request shape.
              </p>
              <h3 className="mt-2 font-semibold text-zinc-900">Node.js (18+, no dependencies)</h3>
              <OriginCodeBlock
                language="javascript"
                ariaLabel="Node.js SDK example"
                codeTemplate={`import { writeFile } from "node:fs/promises";

const res = await fetch("{{ORIGIN}}/api/v1/pdf", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.PAGEFORGE_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    html: "<h1>Invoice #0042</h1><p>Total due: $11.80</p>",
    options: { pageSize: "A4", margin: "12mm", filename: "invoice-0042" },
  }),
});

if (!res.ok) {
  const { error } = await res.json();
  throw new Error(\`\${res.status} \${error.code}: \${error.message}\`);
}

await writeFile("invoice-0042.pdf", Buffer.from(await res.arrayBuffer()));`}
              />
              <h3 className="mt-2 font-semibold text-zinc-900">Python (requests)</h3>
              <OriginCodeBlock
                language="python"
                ariaLabel="Python SDK example"
                codeTemplate={`import os, requests

resp = requests.post(
    "{{ORIGIN}}/api/v1/pdf",
    headers={"Authorization": f"Bearer {os.environ['PAGEFORGE_API_KEY']}"},
    json={
        "html": "<h1>Invoice #0042</h1><p>Total due: $11.80</p>",
        "options": {"pageSize": "A4", "margin": "12mm", "filename": "invoice-0042"},
    },
    timeout=60,
)
resp.raise_for_status()  # raises with PageForge error body on 4xx/5xx

with open("invoice-0042.pdf", "wb") as f:
    f.write(resp.content)`}
              />
              <h3 className="mt-2 font-semibold text-zinc-900">PHP (cURL)</h3>
              <OriginCodeBlock
                language="php"
                ariaLabel="PHP SDK example"
                codeTemplate={`<?php
$ch = curl_init("{{ORIGIN}}/api/v1/pdf");
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    "Authorization: Bearer " . getenv("PAGEFORGE_API_KEY"),
    "Content-Type: application/json",
  ],
  CURLOPT_POSTFIELDS => json_encode([
    "html" => "<h1>Invoice #0042</h1>",
    "options" => ["pageSize" => "A4", "margin" => "12mm"],
  ]),
]);
$pdf = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);
if ($status !== 200) { throw new RuntimeException("PageForge render failed: HTTP $status"); }
file_put_contents("invoice-0042.pdf", $pdf);`}
              />
              <h3 className="mt-2 font-semibold text-zinc-900">Java 11+ (HttpClient)</h3>
              <OriginCodeBlock
                language="java"
                ariaLabel="Java SDK example"
                codeTemplate={`import java.net.URI;
import java.net.http.*;
import java.nio.file.*;

var client = HttpClient.newHttpClient();
var request = HttpRequest.newBuilder()
    .uri(URI.create("{{ORIGIN}}/api/v1/pdf"))
    .header("Authorization", "Bearer " + System.getenv("PAGEFORGE_API_KEY"))
    .header("Content-Type", "application/json")
    .POST(HttpRequest.BodyPublishers.ofString("""
        {"html":"<h1>Invoice #0042</h1>","options":{"pageSize":"A4","margin":"12mm"}}
        """))
    .build();

var response = client.send(request, HttpResponse.BodyHandlers.ofByteArray());
if (response.statusCode() != 200) {
  throw new RuntimeException("PageForge render failed: HTTP " + response.statusCode());
}
Files.write(Path.of("invoice-0042.pdf"), response.body());`}
              />
              <p className="text-sm text-zinc-500">
                Official npm/pip packages are on the roadmap (PLAN.md P2); until then these snippets
                are the recommended integration path.
              </p>
            </DocSection>

            <DocSection id="fonts" title="Fonts & international text">
              <ul className="list-disc space-y-2 pl-5 text-zinc-600">
                <li>Rendering hosts ship DejaVu Sans/Serif/Mono, Liberation Sans/Serif/Mono (metric-compatible with Arial, Times New Roman and Courier New), and the CJK families <strong>WenQuanYi Zen Hei</strong> and <strong>Noto Sans SC</strong>.</li>
                <li>For CJK content, put a CJK family <strong>first</strong> in the CSS stack: <code className="font-mono">font-family: 'WenQuanYi Zen Hei', Arial, sans-serif</code> — it covers Latin and CJK and embeds as a TrueType subset.</li>
                <li>Font families are resolved with fontconfig on the render host — custom font files cannot be uploaded yet (planned: template fonts).</li>
              </ul>
            </DocSection>

            <DocSection id="rate-limits" title="Rate limits & quotas">
              <ul className="list-disc space-y-2 pl-5 text-zinc-600">
                <li>Requests per minute per API key, by plan: <strong>Free 10 · Starter 20 · Growth 60 · Scale 120</strong>. Bursts beyond that return <code className="font-mono">429 rate_limited</code> with a <code className="font-mono">Retry-After</code> header.</li>
                <li>Monthly render quotas by plan: Free 100 · Starter 1,000 · Growth 5,000 · Scale 20,000. Exceeded quotas return <code className="font-mono">402 quota_exceeded</code>. Quotas reset on the 1st of each month (UTC); failed renders are never counted.</li>
                <li>Request bodies are limited to 2 MB and renders time out after 30 seconds.</li>
                <li>The public landing-page demo endpoint allows 5 renders per minute per IP.</li>
                <li>Every render is logged with endpoint, status, byte size and duration — visible in your dashboard.</li>
              </ul>
            </DocSection>

            <DocSection id="security" title="Security & SSRF protection">
              <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-sm text-zinc-600">
                  URL-based renders are screened against server-side request forgery: only{" "}
                  <strong>public http/https</strong> targets are allowed. localhost, 127.0.0.0/8,
                  10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16 (cloud metadata), ::1,
                  unique-local IPv6 and non-standard ports are refused with{" "}
                  <code className="font-mono">422</code>. DNS is re-validated for every subresource
                  the page loads while rendering.
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-zinc-700" />
                <p className="text-sm text-zinc-600">
                  API keys are stored as SHA-256 hashes only. Passwords are hashed with bcrypt.
                  Session cookies are HttpOnly and SameSite=Lax. Full keys never appear in logs.
                </p>
              </div>
            </DocSection>

            <DocSection id="errors" title="Error codes">
              <div className="overflow-x-auto rounded-xl border border-zinc-200">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-zinc-50">
                      <TableHead className="font-semibold">HTTP status</TableHead>
                      <TableHead className="font-semibold">code</TableHead>
                      <TableHead className="font-semibold">Meaning</TableHead>
                      <TableHead className="font-semibold">How to fix</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ERROR_CODES.map((e) => (
                      <TableRow key={e.code}>
                        <TableCell className="font-mono text-[13px] font-semibold">{e.status}</TableCell>
                        <TableCell className="font-mono text-[13px] text-zinc-900">{e.code}</TableCell>
                        <TableCell className="text-sm text-zinc-600">{e.meaning}</TableCell>
                        <TableCell className="text-sm text-zinc-600">{e.fix}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm text-zinc-500">
                Error bodies always use the same shape:{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">{`{ "error": { "code": "quota_exceeded", "message": "..." } }`}</code>
              </p>
            </DocSection>

            <DocSection id="billing" title="Billing & webhooks">
              <p className="text-zinc-600">
                Plans are billed monthly per account. Razorpay is the payment gateway:
                <code className="mx-1 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">POST /api/billing/razorpay/order</code>
                creates an order and{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">POST /api/billing/razorpay/verify</code>{" "}
                verifies the HMAC-SHA256 checkout signature before activating a plan. A webhook at{" "}
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[13px]">POST /api/billing/razorpay/webhook</code>{" "}
                reconciles payments whose checkout session never returns (signature-verified, idempotent).
              </p>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-medium text-amber-900">Requires owner approval &amp; Razorpay KYC</p>
                <p className="mt-1 text-sm text-amber-900/90">
                  Real payments are gated: <code className="font-mono">RAZORPAY_KEY_ID</code> /{" "}
                  <code className="font-mono">RAZORPAY_KEY_SECRET</code> are unset in this deployment,
                  so the billing endpoints answer <code className="font-mono">503 razorpay_not_configured</code>.
                  Demo plan activation is disabled in production by default and only available where
                  the owner explicitly enables it (<code className="font-mono">DEMO_BILLING=1</code>).
                </p>
              </div>
            </DocSection>
          </div>
        </div>
      </div>
    </div>
  );
}
