import turso_serverless
import os, sqlite3, json, hmac, hashlib, base64, urllib.request, urllib.error, smtplib
from email.message import EmailMessage
from datetime import datetime, timedelta
from io import BytesIO
from flask import request, jsonify, session, send_file

def register_enhancements(app, db, login_required, admin_required, bad, current_user):
    def init_advanced_db():
        con=db()
        con.executescript("""
        CREATE TABLE IF NOT EXISTS coupons(
          id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL,
          discount_type TEXT NOT NULL DEFAULT 'percent', discount_value REAL NOT NULL,
          min_order REAL NOT NULL DEFAULT 0, max_discount REAL DEFAULT 0,
          expires_at TEXT DEFAULT '', usage_limit INTEGER DEFAULT 0,
          used_count INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS coupon_uses(
          id INTEGER PRIMARY KEY AUTOINCREMENT, coupon_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL, order_id INTEGER, used_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS email_log(
          id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT NOT NULL,
          subject TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
        );
        """)
        # Safe additive migrations for existing databases.
        cols={r['name'] for r in con.execute("PRAGMA table_info(orders)").fetchall()}
        for name, typ in [('subtotal','REAL NOT NULL DEFAULT 0'),('discount','REAL NOT NULL DEFAULT 0'),('coupon_code',"TEXT NOT NULL DEFAULT ''")]:
            if name not in cols: con.execute(f'ALTER TABLE orders ADD COLUMN {name} {typ}')
        pcols={r['name'] for r in con.execute("PRAGMA table_info(products)").fetchall()}
        if 'model_url' not in pcols: con.execute("ALTER TABLE products ADD COLUMN model_url TEXT DEFAULT ''")
        paycols={r['name'] for r in con.execute("PRAGMA table_info(payments)").fetchall()}
        if 'gateway_order_id' not in paycols: con.execute("ALTER TABLE payments ADD COLUMN gateway_order_id TEXT DEFAULT ''")
        con.commit(); con.close()

    def email_send(to, subject, body):
        host=os.getenv('FF_SMTP_HOST'); user=os.getenv('FF_SMTP_USER'); password=os.getenv('FF_SMTP_PASSWORD')
        if not all([host,user,password,os.getenv('FF_SMTP_FROM')]):
            return False, 'SMTP is not configured'
        msg=EmailMessage(); msg['From']=os.getenv('FF_SMTP_FROM'); msg['To']=to; msg['Subject']=subject; msg.set_content(body)
        try:
            with smtplib.SMTP(host, int(os.getenv('FF_SMTP_PORT','587')), timeout=15) as s:
                s.starttls(); s.login(user,password); s.send_message(msg)
            status='Sent'; detail='Email sent'
        except Exception as e:
            status='Failed'; detail=str(e)[:250]
        con=db(); con.execute('INSERT INTO email_log(recipient,subject,status,created_at) VALUES(?,?,?,?)',(to,subject,status,datetime.utcnow().isoformat())); con.commit(); con.close()
        return status=='Sent', detail

    @app.get('/api/advanced/config')
    def advanced_config():
        return jsonify(razorpay=bool(os.getenv('RAZORPAY_KEY_ID') and os.getenv('RAZORPAY_KEY_SECRET')),
                       ai=bool(os.getenv('FF_AI_API_KEY')), email=bool(os.getenv('FF_SMTP_HOST') and os.getenv('FF_SMTP_USER')),
                       ar=True)

    @app.route('/api/coupons/validate', methods=['POST'])
    @login_required
    def coupon_validate():
        d=request.get_json(silent=True) or {}; code=str(d.get('code','')).strip().upper()
        try: subtotal=max(0,float(d.get('subtotal',0)))
        except (TypeError,ValueError): return bad('Invalid subtotal')
        con=db(); c=con.execute('SELECT * FROM coupons WHERE code=? AND active=1',(code,)).fetchone(); con.close()
        if not c: return bad('Coupon code is invalid or inactive.',404)
        if c['expires_at'] and c['expires_at'] < datetime.utcnow().isoformat(): return bad('Coupon has expired.')
        if c['usage_limit'] and c['used_count'] >= c['usage_limit']: return bad('Coupon usage limit reached.')
        if subtotal < c['min_order']: return bad(f"Minimum order value is ₹{c['min_order']:.2f}.")
        discount=subtotal*c['discount_value']/100 if c['discount_type']=='percent' else c['discount_value']
        if c['max_discount']>0: discount=min(discount,c['max_discount'])
        discount=min(subtotal,max(0,discount))
        return jsonify(code=code,subtotal=round(subtotal,2),discount=round(discount,2),total=round(subtotal-discount,2))

    @app.route('/api/admin/coupons', methods=['GET','POST'])
    @admin_required
    def admin_coupons():
        con=db()
        if request.method=='POST':
            d=request.get_json(silent=True) or {}; code=str(d.get('code','')).strip().upper()
            typ=d.get('discount_type','percent')
            try: value=float(d.get('discount_value',0)); minimum=float(d.get('min_order',0)); maximum=float(d.get('max_discount',0)); limit=int(d.get('usage_limit',0))
            except (TypeError,ValueError): con.close(); return bad('Invalid coupon values')
            if not code or typ not in ('percent','fixed') or value<=0 or minimum<0 or maximum<0 or limit<0 or (typ=='percent' and value>100):
                con.close(); return bad('Enter valid coupon details.')
            try:
                con.execute('INSERT INTO coupons(code,discount_type,discount_value,min_order,max_discount,expires_at,usage_limit) VALUES(?,?,?,?,?,?,?)',
                            (code,typ,value,minimum,maximum,(str(d.get('expires_at',''))+'T23:59:59' if d.get('expires_at') else ''),limit)); con.commit()
            except (sqlite3.IntegrityError, turso_serverless.IntegrityError): con.close(); return bad('Coupon already exists.',409)
        rows=con.execute('SELECT * FROM coupons ORDER BY id DESC').fetchall(); con.close()
        return jsonify(coupons=[dict(r) for r in rows])

    @app.put('/api/admin/coupons/<int:cid>')
    @admin_required
    def admin_coupon_update(cid):
        d=request.get_json(silent=True) or {}; con=db()
        cur=con.execute('UPDATE coupons SET active=? WHERE id=?',(1 if d.get('active') else 0,cid)); con.commit(); con.close()
        if not cur.rowcount:return bad('Coupon not found.',404)
        return jsonify(message='Coupon updated.')

    @app.get('/api/orders/<int:oid>/invoice')
    @login_required
    def invoice_pdf(oid):
        u=current_user(); con=db()
        order=con.execute('SELECT * FROM orders WHERE id=? AND user_id=?',(oid,u['id'])).fetchone()
        if not order: con.close(); return bad('Order not found.',404)
        items=con.execute('SELECT name,price,quantity FROM order_items WHERE order_id=?',(oid,)).fetchall(); con.close()
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.pdfgen import canvas
        except ImportError: return bad('PDF library missing. Install reportlab.',500)
        stream=BytesIO(); c=canvas.Canvas(stream,pagesize=A4); w,h=A4
        c.setTitle(f'FurnishFusion Invoice {oid}')
        c.setFont('Helvetica-Bold',22); c.drawString(48,h-55,'FurnishFusion')
        c.setFont('Helvetica-Bold',15); c.drawString(48,h-90,f'Invoice / Order #{oid}')
        c.setFont('Helvetica',10); c.drawString(48,h-112,f'Customer: {u["name"]} ({u["email"]})')
        c.drawString(48,h-128,f'Delivery address: {order["address"][:95]}')
        c.drawString(48,h-144,f'Date: {order["created_at"]}   Status: {order["status"]}')
        y=h-185; c.setFont('Helvetica-Bold',10); c.drawString(48,y,'Item'); c.drawString(340,y,'Qty'); c.drawString(390,y,'Price'); c.drawString(470,y,'Total')
        y-=18; c.setFont('Helvetica',9)
        for it in items:
            if y<70: c.showPage(); y=h-60; c.setFont('Helvetica',9)
            c.drawString(48,y,str(it['name'])[:48]); c.drawRightString(365,y,str(it['quantity']))
            c.drawRightString(445,y,f'{it["price"]:.2f}'); c.drawRightString(545,y,f'{it["price"]*it["quantity"]:.2f}'); y-=17
        subtotal=order['subtotal'] or order['total']; discount=order['discount'] or 0
        y-=15; c.setFont('Helvetica-Bold',11); c.drawRightString(545,y,f'Subtotal: INR {subtotal:.2f}'); y-=18
        c.drawRightString(545,y,f'Discount: INR {discount:.2f}'); y-=22
        c.setFont('Helvetica-Bold',13); c.drawRightString(545,y,f'TOTAL: INR {order["total"]:.2f}')
        c.setFont('Helvetica',8); c.drawString(48,35,'Thank you for shopping with FurnishFusion.')
        c.save(); stream.seek(0)
        return send_file(stream,mimetype='application/pdf',as_attachment=True,download_name=f'FurnishFusion-Invoice-{oid}.pdf')

    @app.post('/api/payments/razorpay/order')
    @login_required
    def razorpay_create():
        kid=os.getenv('RAZORPAY_KEY_ID'); secret=os.getenv('RAZORPAY_KEY_SECRET')
        if not kid or not secret:return bad('Razorpay keys are not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',503)
        d=request.get_json(silent=True) or {}
        try: oid=int(d.get('order_id'))
        except (TypeError,ValueError): return bad('Invalid order id')
        con=db(); order=con.execute('SELECT id,total FROM orders WHERE id=? AND user_id=?',(oid,current_user()['id'])).fetchone(); con.close()
        if not order:return bad('Order not found.',404)
        payload=json.dumps({'amount':int(round(order['total']*100)),'currency':'INR','receipt':f'ff_order_{oid}'}).encode()
        req=urllib.request.Request('https://api.razorpay.com/v1/orders',data=payload,headers={'Authorization':'Basic '+base64.b64encode(f'{kid}:{secret}'.encode()).decode(),'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(req,timeout=20) as res: remote=json.loads(res.read().decode())
        except Exception as e:return bad('Razorpay order creation failed. Check credentials and network.',502)
        con=db(); con.execute("UPDATE payments SET method='Razorpay',status='Pending',gateway_order_id=? WHERE order_id=?",(remote['id'],oid)); con.commit(); con.close()
        return jsonify(key_id=kid,razorpay_order_id=remote['id'],amount=remote['amount'],currency=remote['currency'],order_id=oid)

    @app.post('/api/payments/razorpay/verify')
    @login_required
    def razorpay_verify():
        d=request.get_json(silent=True) or {}; secret=os.getenv('RAZORPAY_KEY_SECRET','')
        if not secret:return bad('Razorpay is not configured.',503)
        oid=d.get('order_id'); payid=str(d.get('razorpay_payment_id','')); rorder=str(d.get('razorpay_order_id','')); signature=str(d.get('razorpay_signature',''))
        con=db(); own=con.execute('SELECT id FROM orders WHERE id=? AND user_id=?',(oid,current_user()['id'])).fetchone()
        payment=con.execute('SELECT gateway_order_id FROM payments WHERE order_id=?',(oid,)).fetchone()
        if not own:con.close();return bad('Order not found.',404)
        if not payment or not payment['gateway_order_id'] or payment['gateway_order_id']!=rorder:
            con.close();return bad('Payment order does not match this order.',400)
        expected=hmac.new(secret.encode(),f'{rorder}|{payid}'.encode(),hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected,signature):con.close();return bad('Payment signature verification failed.',400)
        con.execute("UPDATE payments SET method='Razorpay',status='Paid' WHERE order_id=?",(oid,))
        con.commit();con.close()
        return jsonify(message='Payment verified.',status='Paid')

    @app.post('/api/ai/assistant')
    def ai_assistant():
        key=os.getenv('FF_AI_API_KEY'); endpoint=os.getenv('FF_AI_API_URL','https://api.openai.com/v1/chat/completions')
        if not key:return bad('AI assistant is not configured. Set FF_AI_API_KEY.',503)
        d=request.get_json(silent=True) or {}; question=str(d.get('message','')).strip()[:1500]
        if not question:return bad('Enter a question.')
        body=json.dumps({'model':os.getenv('FF_AI_MODEL','gpt-4o-mini'),'messages':[{'role':'system','content':'You are FurnishFusion furniture shopping assistant. Give concise, practical furniture buying and room styling suggestions. Never claim a product is in stock unless the user supplies that fact.'},{'role':'user','content':question}],'temperature':0.6}).encode()
        req=urllib.request.Request(endpoint,data=body,headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
        try:
            with urllib.request.urlopen(req,timeout=35) as res: data=json.loads(res.read().decode())
            answer=data['choices'][0]['message']['content']
            return jsonify(answer=answer)
        except Exception:return bad('AI provider request failed. Check AI key, model and endpoint.',502)

    @app.post('/api/notifications/email')
    @login_required
    def send_test_email():
        u=current_user(); ok, detail=email_send(u['email'],'FurnishFusion email notification test','Your email notifications are configured.')
        if not ok:return bad(detail,503)
        return jsonify(message='Test email sent.')

    @app.post('/api/admin/orders/<int:oid>/notify')
    @admin_required
    def admin_order_status_email(oid):
        con=db()
        row=con.execute('SELECT o.id,o.total,o.status,o.tracking_number,u.name,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?',(oid,)).fetchone()
        con.close()
        if not row:return bad('Order not found.',404)
        body=f"Hello {row['name']}, order #{oid} status: {row['status']}. Tracking number: {row['tracking_number'] or 'Not assigned yet'}. Order total: INR {row['total']:.2f}."
        ok,detail=email_send(row['email'],f'FurnishFusion order update #{oid}',body)
        if not ok:return bad(detail,503)
        return jsonify(message='Order status email sent.')

    @app.post('/api/notifications/order')
    @login_required
    def order_email_notification():
        d=request.get_json(silent=True) or {}
        try: oid=int(d.get('order_id'))
        except (TypeError,ValueError): return bad('Invalid order id')
        u=current_user(); con=db()
        order=con.execute('SELECT id,total,status,created_at FROM orders WHERE id=? AND user_id=?',(oid,u['id'])).fetchone()
        con.close()
        if not order:return bad('Order not found.',404)
        ok,detail=email_send(u['email'],f'FurnishFusion order confirmation #{oid}',
            f"Hello {u['name']}, your order #{oid} has been recorded. Total: INR {order['total']:.2f}. Status: {order['status']}.")
        if not ok:return bad(detail,503)
        return jsonify(message='Order email sent.')

    @app.get('/api/admin/analytics')
    @admin_required
    def advanced_analytics():
        con=db()
        monthly=con.execute("""SELECT substr(created_at,1,7) month,COUNT(*) orders,ROUND(SUM(total),2) revenue FROM orders WHERE status!='Cancelled' GROUP BY substr(created_at,1,7) ORDER BY month DESC LIMIT 12""").fetchall()
        top=con.execute("""SELECT oi.name, SUM(oi.quantity) quantity, ROUND(SUM(oi.price*oi.quantity),2) revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status!='Cancelled' GROUP BY oi.name ORDER BY quantity DESC LIMIT 8""").fetchall()
        status=con.execute("SELECT status,COUNT(*) count FROM orders GROUP BY status").fetchall()
        payments=con.execute("SELECT status,COUNT(*) count FROM payments GROUP BY status").fetchall()
        con.close()
        return jsonify(monthly=[dict(x) for x in reversed(monthly)],top_products=[dict(x) for x in top],order_status=[dict(x) for x in status],payment_status=[dict(x) for x in payments])

    app.extensions['furnishfusion_init_advanced_db']=init_advanced_db
