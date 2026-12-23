FURNISHFUSION - FULL STACK VERSION

Linux Mint lo run cheyadaniki:
1. ZIP extract cheyyandi.
2. FurnishFusion_FullStack folder lo Terminal open cheyyandi.
3. Commands run cheyyandi:
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   python app.py
4. Firefox lo http://127.0.0.1:5000 open cheyyandi.

Admin account create cheyyadaniki (first time):
1. Server ni Ctrl+C tho stop cheyyandi.
2. Terminal lo: flask --app app create-admin
3. Admin email, name, strong password enter cheyyandi.
4. Malli python app.py run cheyyandi.
5. http://127.0.0.1:5000/admin open cheyyandi.

Important:
- Database furnishfusion.db automatic ga create avutundi.
- Signup/login passwords database lo secure hash ga store avutayi.
- Forgot password local development lo reset link Flask terminal lo print avutundi.
- Payment gateway connect cheyyaledu; orders COD/Pending ga record avutayi. Real online payments kosam payment provider integration and merchant account avasaram.
- Deployment mundu FF_SECRET_KEY environment variable ni strong random secret tho set cheyyali; debug mode off cheyyali; HTTPS use cheyyali.
- Admin dashboard access admin role unna account ki matrame.
