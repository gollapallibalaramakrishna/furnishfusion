# FurnishFusion

An online furniture store built with Flask and JavaScript, with a room planner, 3D/AR product preview and an admin dashboard.

## Screenshots

Screenshots coming soon.

<!--
Add PNG files to a "screenshots" folder, then remove this comment's opening and closing lines
and the "Screenshots coming soon." line above.

### Home page
![Home page](screenshots/home.png)

### Product details and 3D view
![Product details](screenshots/product.png)

### Room planner
![Room planner](screenshots/room-planner.png)

### Cart and checkout
![Cart and checkout](screenshots/cart.png)

### Admin dashboard
![Admin dashboard](screenshots/admin.png)
-->

## Features

**Customers**
- Sign up, log in, edit profile and save addresses
- Browse products, write reviews and keep a wishlist
- Compare products
- Place Cash on Delivery orders, apply coupons and download PDF invoices
- Design a room with sofas, beds, chairs, tables and wardrobes, and save the design
- Preview products in 3D, or in AR when a GLB model and a supported device are available

**Admin**
- Manage products, categories, orders, payments and coupons
- View customers, sales, low stock and analytics

**Optional integrations (need your own keys)**
- Razorpay payments
- AI furniture assistant (OpenAI-compatible API)
- Email notifications over SMTP

## Tech stack

- Backend: Python, Flask
- Database: SQLite locally, Turso in production
- Frontend: HTML, CSS, JavaScript
- Invoices: ReportLab
- Deployment config: Vercel

## Getting started

```bash
git clone https://github.com/gollapallibalaramakrishna/furnishfusion.git
cd furnishfusion
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

### Create an admin account

```bash
flask --app app create-admin
```

Then log in on the site and open http://127.0.0.1:5000/admin

## Environment variables

Set these in your terminal or hosting dashboard. See `.env.example`.

| Variable | Purpose |
|---|---|
| `FF_SECRET_KEY` | Session secret. Set a long random value before deploying |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Turso database (required on Vercel) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay payments |
| `FF_AI_API_KEY`, `FF_AI_API_URL`, `FF_AI_MODEL` | AI assistant |
| `FF_SMTP_HOST`, `FF_SMTP_PORT`, `FF_SMTP_USER`, `FF_SMTP_PASSWORD`, `FF_SMTP_FROM` | Email |

## Project structure

```
app.py              Main Flask app and API routes
enhancements.py     Coupons, invoices, payments, AI, email, analytics
templates/          HTML pages
static/             CSS and JavaScript
api/                Vercel entry point
vercel.json         Vercel configuration
```

More setup notes are in `README_ADVANCED_SETUP.txt`.
