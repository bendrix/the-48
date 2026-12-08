# Stage 2 Setup Guide: "Get in the Loop" (Google Sheets + Brevo + Canadian CASL)

Your website now has a live, secure `/api/loop` endpoint built right into Astro + Cloudflare Workers.
Whenever someone submits the "Get in the Loop" form on your Homepage or Enter page, it:
1. Checks the anti-spam trap.
2. Verifies they checked the Canadian CASL opt-in box.
3. Saves a row to your **Google Sheet** AND adds them to **Brevo** (with 1-click unsubscribe built in).

---

## Step 1: Connect Your Google Sheet (2 Minutes, $0)
1. Create a new Google Sheet named **The 48 — In The Loop**.
2. In Row 1, type these exact column headers across A1 to G1:
   `Timestamp | Name | Email | Role | Note | CASL Consent | Source Page`
3. In the top menu of Google Sheets, click **Extensions -> Apps Script**.
4. Delete any starter text in the editor and paste this exact script:

```javascript
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    data.timestamp || new Date().toISOString(),
    data.name || '',
    data.email || '',
    data.role || '',
    data.note || '',
    data.caslConsent || 'YES',
    data.sourcePage || 'website'
  ]);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

5. Click **Deploy -> New deployment**.
6. Click the gear icon next to *Select type* -> choose **Web app**.
   - **Execute as:** Me
   - **Who has access:** Anyone
7. Click **Deploy**, authorize it when Google asks, and copy the **Web app URL** (it ends in `/exec`).

---

## Step 2: Grab Your Free Brevo API Key (2 Minutes, $0)
1. Create a free account at **brevo.com** (Free tier = up to 100,000 contacts, 300 emails/day, automatic Canadian CASL 1-click unsubscribe).
2. In Brevo, go to **Contacts -> Lists** and create a list (e.g., `The 48 Community`) — note its small **ID number** (usually `#2` or `#3`).
3. Click your profile name (top right) -> **SMTP & API -> API Keys** -> **Generate a new API key**.
4. Copy that key (`xkeysib-...`).

---

## Step 3: Paste Both Into Cloudflare Secrets (1 Minute — 100% Private)
Never put API keys inside GitHub! Put them in Cloudflare's encrypted vault:
1. Open **Cloudflare Dashboard -> Workers & Pages -> `the-48`**.
2. Click **Settings -> Variables and Secrets -> + Add**.
3. Add these three entries (choose **Secret** for the URL and API Key):
   - `GOOGLE_SHEETS_WEBHOOK_URL` = *(paste your Google Apps Script `/exec` URL)*
   - `BREVO_API_KEY` = *(paste your Brevo `xkeysib-...` key)*
   - `BREVO_LIST_ID` = *(paste your Brevo List ID number, e.g., `2`)*
4. Click **Deploy** (or Save).

That's it! Go to your live site, test submitting your own name and email on **"Get in the Loop"**, and watch it pop into your Google Sheet and Brevo list within 2 seconds.
