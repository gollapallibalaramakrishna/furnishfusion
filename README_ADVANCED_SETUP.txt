FurnishFusion Advanced Upgrade
==============================

This upgrade keeps the original Flask/SQLite storefront and adds:
1. Razorpay checkout endpoints (requires Razorpay test/live credentials).
2. AI furniture assistant endpoint (requires an OpenAI-compatible API key).
3. GLB 3D / AR preview using <model-viewer> (requires a hosted HTTPS .glb model and a compatible device/browser for AR).
4. Product comparison for 2–4 database products.
5. Coupon creation, activation/deactivation, validation and order discount application.
6. Customer order invoice PDF download.
7. SMTP order email notification (requires SMTP settings).
8. Admin monthly revenue, top products, order/payment status analytics.
9. Real GLB product model rendering with auto-rotation when an admin adds a model URL; the existing procedural viewer remains the fallback.

IMPORTANT SERVICE REQUIREMENTS
------------------------------
The project code is ready for configuration, but external services cannot be activated without your own credentials/assets. Never paste private API keys into public GitHub repositories or chat.

Environment variables (set in the terminal before starting Flask):

Required for real Razorpay test/live checkout:
  export RAZORPAY_KEY_ID="your_key_id"
  export RAZORPAY_KEY_SECRET="your_key_secret"

Required for AI assistant:
  export FF_AI_API_KEY="your_ai_provider_key"
  export FF_AI_API_URL="https://api.openai.com/v1/chat/completions"
  export FF_AI_MODEL="gpt-4o-mini"

Required for email notifications:
  export FF_SMTP_HOST="smtp.example.com"
  export FF_SMTP_PORT="587"
  export FF_SMTP_USER="your_smtp_username"
  export FF_SMTP_PASSWORD="your_smtp_password"
  export FF_SMTP_FROM="store@example.com"

Before production:
  export FF_SECRET_KEY="a-long-random-secret"
  Use HTTPS, production WSGI server, secure environment variables, and provider live-mode review.

Install / run
-------------
  cd ~/Desktop/FurnishFusion_FullStack
  source .venv/bin/activate
  pip install -r requirements.txt
  python app.py

Open:
  http://127.0.0.1:5000

Feature notes
-------------
- Razorpay uses a server-created Razorpay order and verifies the checkout HMAC signature. Test with Razorpay test keys first.
- The current COD checkout remains available.
- Coupon codes are created from Admin > Coupons. The order API validates and applies the discount server-side.
- Invoice PDFs are available from My Account > My Orders.
- AI assistant returns a clear configuration error until FF_AI_API_KEY is configured.
- Email notifications return a configuration error until SMTP settings are configured.
- For photorealistic product models, add a trusted HTTPS .glb URL in Admin > Products when creating/editing a product. The product details viewer then uses the GLB model. Existing procedural models remain the fallback.
- The AR preview accepts a trusted HTTPS .glb URL. WebXR / Scene Viewer / Quick Look support varies by device/browser and requires a valid model file.
- Do not use unknown GLB URLs. Only load models from trusted sources.

Database safety
---------------
The app adds tables and columns with CREATE TABLE IF NOT EXISTS / additive ALTER TABLE migrations. It does not delete existing products, users, orders, or room designs.
Back up furnishfusion.db before running any upgrade.
