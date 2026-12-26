export const SAMPLE_HTML = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #18181b; padding: 40px; }
      .brand { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; }
      .brand h1 { font-size: 22px; letter-spacing: -0.02em; }
      .brand .doc { color: #71717a; font-size: 13px; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
      th { text-align: left; border-bottom: 2px solid #18181b; padding: 10px 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #71717a; }
      td { border-bottom: 1px solid #e4e4e7; padding: 12px 8px; }
      .totals { margin-top: 24px; margin-left: auto; width: 240px; font-size: 14px; }
      .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
      .totals .grand { border-top: 2px solid #18181b; font-weight: 700; font-size: 16px; margin-top: 6px; padding-top: 10px; }
      .note { margin-top: 40px; font-size: 12px; color: #a1a1aa; }
      .accent { color: #059669; font-weight: 600; }
    </style>
  </head>
  <body>
    <div class="brand">
      <h1>Acme Analytics</h1>
      <div class="doc">Invoice #INV-2026-0042 &middot; Dec 26, 2026</div>
    </div>
    <p style="font-size: 14px; color: #52525b;">Billed to: Northwind Traders, 42 Market Street, Mumbai</p>
    <table>
      <thead>
        <tr><th>Item</th><th>Qty</th><th>Unit price</th><th style="text-align:right;">Amount</th></tr>
      </thead>
      <tbody>
        <tr><td>PDF API renders — December</td><td>1,000</td><td>$0.006</td><td style="text-align:right;">$6.00</td></tr>
        <tr><td>Screenshot API renders — December</td><td>400</td><td>$0.004</td><td style="text-align:right;">$1.60</td></tr>
        <tr><td>Priority render queue</td><td>1</td><td>$2.40</td><td style="text-align:right;">$2.40</td></tr>
      </tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>$10.00</span></div>
      <div><span>Tax (18% GST)</span><span>$1.80</span></div>
      <div class="grand"><span>Total due</span><span>$11.80</span></div>
    </div>
    <p class="note">Rendered by <span class="accent">PageForge API</span> — this document was generated from the HTML above in a single POST request.</p>
  </body>
</html>`
