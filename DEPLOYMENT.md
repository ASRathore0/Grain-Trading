# 🚀 Hostinger & GitHub Deployment Guide for Grain Trader POS

This guide walks you through deploying the **Grain Trader POS** application from GitHub to **Hostinger** web hosting.

---

## 📋 Architecture Overview
- **Frontend**: React + TypeScript + Vite + Tailwind CSS (compiled directly into static assets `index.html` and `assets/`).
- **Backend API**: PHP REST endpoints in `/api/` (`purchases.php`, `sellers.php`, `dashboard.php`, etc.).
- **Database**: MySQL database (`schema.sql` and `seed.sql`).
- **Web Server Routing**: Apache/LiteSpeed configured via `.htaccess`.

---

## Step 1: Push Project to GitHub

Open your terminal in `c:\Sampp\htdocs\Grain Trader`:

```bash
# 1. Add all files to git
git add .

# 2. Make your initial commit
git commit -m "feat: production ready Grain Trader POS application"

# 3. Rename branch to main
git branch -M main

# 4. Link to your GitHub repository (replace with your repository URL)
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git

# 5. Push code to GitHub
git push -u origin main
```

---

## Step 2: Create MySQL Database on Hostinger

1. Log into your **Hostinger hPanel** ([hpanel.hostinger.com](https://hpanel.hostinger.com)).
2. Go to **Databases** → **Management** → **Create a New MySQL Database and Database User**.
3. Fill in:
   - **Database Name**: e.g. `u123456789_grain_db`
   - **Database Username**: e.g. `u123456789_grain_user`
   - **Password**: Choose a strong password (save this securely)
4. Click **Create**.
5. Once created, click **Enter phpMyAdmin** next to your database:
   - Click the **Import** tab at the top.
   - Choose file: `api/schema.sql` and click **Import** (creates all tables & indexes).
   - Choose file: `api/seed.sql` and click **Import** (populates initial mill settings & grains).

---

## Step 3: Deploy from GitHub to Hostinger

### Method A: Hostinger Git Deployment (Recommended & Instant)
Hostinger has a built-in Git deployment tool:

1. In Hostinger hPanel, use the search bar to find **Git** (under the **Advanced** section).
2. Enter your repository details:
   - **Repository**: `https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git`
   - **Branch**: `main`
   - **Install in Directory**: Leave blank or set to `public_html`
3. Click **Create**.
4. Click **Deploy** to pull the files directly to your live website.

> **Tip (Auto-Deploy on Push)**:
> Hostinger will show a **Webhook URL**. Copy that URL, go to your **GitHub Repository** → **Settings** → **Webhooks** → **Add Webhook**, paste the URL, and select `Just the push event`. Now every time you run `git push`, Hostinger automatically updates your live site!

---

## Step 4: Configure Database Credentials on Hostinger

1. In Hostinger hPanel, open **File Manager** and navigate to `public_html/api/`.
2. Look for `config.example.php`. Rename or copy it to `config.php`.
3. Edit `config.php` with your Hostinger database credentials from Step 2:

```php
<?php
// public_html/api/config.php
return [
    'DB_HOST' => 'localhost',              // Hostinger standard local connection
    'DB_PORT' => '3306',
    'DB_NAME' => 'u604295259_Grain',       // Your Hostinger Database Name
    'DB_USER' => 'u604295259_Mill',        // Your Hostinger Database User
    'DB_PASS' => 'YOUR_PASSWORD_HERE',     // The password you set for this database user
];
```

4. Save and close the file.

---

## 🛡️ Zero-Data-Loss Database Migration System

Whenever you add new features, new tables, or new columns in the future:
1. Place a new SQL file in `api/migrations/` (e.g. `003_add_new_feature.sql`).
2. Run migrations using either:
   - **Browser/URL**: Visit `https://yourdomain.com/api/migrate.php`
   - **Hostinger SSH/Terminal**: Run `php public_html/api/migrate.php`
   - **GitHub Actions**: Set `MIGRATION_URL` in GitHub Secrets to `https://yourdomain.com/api/migrate.php`
3. The migration runner checks the `schema_migrations` table and only runs new pending migrations. **Existing customer data, sales records, and ledger balances are 100% preserved!**

---

## Step 5: Verify Live Website

1. Visit your domain: `https://your-domain.com/`.
2. Check the real-time dashboard: It should display your mill details and statistics.
3. Test a quick purchase:
   - Enter seller name, select grain, add a few sack weights.
   - Click **Save & Generate Receipt**.
   - Confirm receipt generation and WhatsApp / PDF download.
4. Test offline mode: Toggle your device connection or click the **ऑफ़लाइन** badge to verify local queuing and sync.

---

## Future Updates & Development

Whenever you make changes locally:
1. Run `npm run build` inside `frontend/` and copy the built files to root:
   ```powershell
   cd frontend; npm run build; Copy-Item -Recurse -Force dist\* ..\
   ```
2. Push your changes:
   ```bash
   git add .
   git commit -m "update: improvements"
   git push origin main
   ```
3. In Hostinger Git tool, click **Deploy** (or it updates automatically if the webhook is set up).
