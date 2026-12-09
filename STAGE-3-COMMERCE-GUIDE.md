# Stage 3 Setup Guide: Printful + Square In-Site Checkout (Zero Code Edits)

Everything for your persistent top-right Shopping Cart, Printful live product sync, and Square in-site checkout (for BOTH merch and donations/sponsorships) is now built into your website.

To activate live products and live payments, just paste your tokens into Cloudflare's encrypted **Runtime variables and secrets** popup (`the-48 -> Settings -> Runtime variables and secrets -> + Add variable`).

---

## Part 1: Connect Printful (~60 Seconds)
Because you already built your shirts/mugs in Printful and baked shipping into your prices, Printful is super fast:

1. Log into **Printful** and go to **`developers.printful.com`** (or in your Printful Dashboard: **Settings -> API**).
2. Click **Create a token** (Private Token).
3. Give it a name (e.g., `The 48 Website`), select your store, and check permissions for **Sync Products (Read)** and **Orders (Read & Write)**.
4. Copy the token.
5. In Cloudflare (`the-48 -> Settings -> Runtime variables and secrets -> + Add variable`):
   - **Key:** `PRINTFUL_API_TOKEN`
   - **Value:** *(paste your Printful token)*
   - Check **Secret** -> click **Add variable and deploy**.

Your `/shop/` page will immediately pull your live Printful shirts, mugs, colors, sizes, and baked-in CAD prices!

---

## Part 2: Connect Square In-Site Checkout (~3 Minutes)
1. Go to **`developer.squareup.com`** and sign in with your existing Square account.
2. Click **`+` (Create an application)** and name it **`The 48 Website`**.
3. Open your new app and look at the **Sandbox** tab first (to test with fake cards for free) — or switch to **Production** when you're ready for real cards.
4. Copy these 3 values from Square:
   - **Application ID** (from the **Credentials** tab)
   - **Access Token** (from the **Credentials** tab)
   - **Location ID** (from the **Locations** tab)
5. Paste all 4 variables into Cloudflare (`the-48 -> Settings -> Runtime variables and secrets -> + Add variable`):
   - **Key:** `SQUARE_ENV` | **Value:** `sandbox` *(change to `production` when ready for real money)* | Secret: unchecked
   - **Key:** `SQUARE_APPLICATION_ID` | **Value:** *(paste Application ID)* | Secret: unchecked
   - **Key:** `SQUARE_LOCATION_ID` | **Value:** *(paste Location ID)* | Secret: unchecked
   - **Key:** `SQUARE_ACCESS_TOKEN` | **Value:** *(paste Access Token)* | **Check Secret**
6. Click **Add variable and deploy**.

Now test both:
- Click any item on **/shop/** -> pick a size -> **Add to Cart** -> pay right inside the slide-out drawer.
- Click **Donate via Square ->** or **$50 Friend of the Festival** on **/sponsors/** -> pay right inside the drawer without ever leaving your site!
