import os, sqlite3, secrets, json, math
import turso_serverless
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, render_template, request, jsonify, session, redirect, url_for, flash
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

BASE_DIR=os.path.dirname(os.path.abspath(__file__))
DB_PATH=os.path.join(BASE_DIR,'furnishfusion.db')
app=Flask(__name__)
app.config.update(SECRET_KEY=os.environ.get('FF_SECRET_KEY','change-this-secret-before-deployment'), SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax')

DB_INTEGRITY_ERRORS = (sqlite3.IntegrityError, turso_serverless.IntegrityError)

def db():
    url = os.environ.get('TURSO_DATABASE_URL')
    token = os.environ.get('TURSO_AUTH_TOKEN')

    if url and token:
        con = turso_serverless.connect(url, auth_token=token)
        con.row_factory = turso_serverless.Row
        return con

    if os.environ.get('VERCEL'):
        raise RuntimeError('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured.')

    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    con=db(); c=con.cursor()
    c.executescript('''
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,phone TEXT DEFAULT '',role TEXT NOT NULL DEFAULT 'customer',created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,category_id INTEGER,price REAL NOT NULL,description TEXT DEFAULT '',image TEXT DEFAULT '',stock INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,FOREIGN KEY(category_id) REFERENCES categories(id));
    CREATE TABLE IF NOT EXISTS addresses(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,label TEXT NOT NULL,address TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id));
    CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,total REAL NOT NULL,status TEXT NOT NULL DEFAULT 'Placed',tracking_number TEXT DEFAULT '',address TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id));
    CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER NOT NULL,product_id INTEGER,name TEXT NOT NULL,price REAL NOT NULL,quantity INTEGER NOT NULL,FOREIGN KEY(order_id) REFERENCES orders(id));
    CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER NOT NULL,amount REAL NOT NULL,method TEXT NOT NULL DEFAULT 'COD',status TEXT NOT NULL DEFAULT 'Pending',created_at TEXT NOT NULL,FOREIGN KEY(order_id) REFERENCES orders(id));
    CREATE TABLE IF NOT EXISTS wishlist(user_id INTEGER NOT NULL,product_key TEXT NOT NULL,name TEXT NOT NULL,price REAL NOT NULL,image TEXT DEFAULT '',PRIMARY KEY(user_id,product_key),FOREIGN KEY(user_id) REFERENCES users(id));
    CREATE TABLE IF NOT EXISTS reviews(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        review TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(product_id,user_id),
        FOREIGN KEY(product_id) REFERENCES products(id),
        FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS password_resets(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id));
    ''')

    c.execute('''CREATE TABLE IF NOT EXISTS room_designs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        design_name TEXT NOT NULL DEFAULT 'My Room Design',
        room_data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )''')
    for name in ['Sofas','Beds','Chairs','Dining','Storage','Decor']: c.execute('INSERT OR IGNORE INTO categories(name) VALUES(?)',(name,))
    if c.execute('SELECT COUNT(*) FROM products').fetchone()[0]==0:
        samples=[('Luxury Modern Sofa','Sofas',24999,'Premium modern sofa','https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800',8),('Elegant Wooden Bed','Beds',32999,'Comfortable wooden bed','https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=800',5),('Classic Lounge Chair','Chairs',8999,'Comfortable accent chair','https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=800',12)]
        for n,cat,p,d,img,stock in samples:
            cid=c.execute('SELECT id FROM categories WHERE name=?',(cat,)).fetchone()[0]
            c.execute('INSERT INTO products(name,category_id,price,description,image,stock,created_at) VALUES(?,?,?,?,?,?,?)',(n,cid,p,d,img,stock,datetime.utcnow().isoformat()))
    con.commit(); con.close()

def current_user():
    uid=session.get('user_id')
    if not uid:return None
    con=db(); row=con.execute('SELECT id,name,email,phone,role FROM users WHERE id=?',(uid,)).fetchone(); con.close(); return dict(row) if row else None

def login_required(fn):
    @wraps(fn)
    def wrapper(*a,**kw):
        if not current_user(): return jsonify(message='Please login first.'),401
        return fn(*a,**kw)
    return wrapper

def admin_required(fn):
    @wraps(fn)
    def wrapper(*a,**kw):
        u=current_user()
        if not u:return jsonify(message='Please login first.'),401
        if u['role']!='admin':return jsonify(message='Admin access required.'),403
        return fn(*a,**kw)
    return wrapper

def bad(msg,code=400):return jsonify(message=msg),code
@app.route('/api/products')
def get_products():
    con = db()
    rows = con.execute("""
        SELECT p.id, p.name, p.price, p.description,
               p.image, p.stock, p.model_url, c.name AS category
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.active = 1
        ORDER BY p.id DESC
    """).fetchall()
    con.close()
    return jsonify(products=[dict(row) for row in rows])

@app.route('/api/products/<int:product_id>/reviews', methods=['GET', 'POST'])
def product_reviews(product_id):
    con = db()

    product = con.execute(
        "SELECT id FROM products WHERE id=? AND active=1",
        (product_id,)
    ).fetchone()

    if not product:
        con.close()
        return bad('Product not found.', 404)

    if request.method == 'POST':
        user = current_user()
        if not user:
            con.close()
            return bad('Please login to submit a review.', 401)

        data = request.get_json() or {}

        try:
            rating = int(data.get('rating', 0))
        except (TypeError, ValueError):
            con.close()
            return bad('Rating must be between 1 and 5.')

        review = str(data.get('review') or '').strip()

        if rating < 1 or rating > 5:
            con.close()
            return bad('Choose a rating between 1 and 5.')

        if len(review) < 3 or len(review) > 1000:
            con.close()
            return bad('Review must contain 3 to 1000 characters.')

        now = datetime.utcnow().isoformat(timespec='seconds')

        con.execute("""
            INSERT INTO reviews
            (product_id, user_id, rating, review, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(product_id, user_id)
            DO UPDATE SET
                rating=excluded.rating,
                review=excluded.review,
                updated_at=excluded.updated_at
        """, (product_id, user['id'], rating, review, now, now))

        con.commit()

    rows = con.execute("""
        SELECT r.id, r.rating, r.review, r.created_at,
               r.updated_at, u.name AS customer_name
        FROM reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.product_id=?
        ORDER BY r.id DESC
    """, (product_id,)).fetchall()

    summary = con.execute("""
        SELECT COUNT(*) AS review_count,
               COALESCE(AVG(rating), 0) AS average_rating
        FROM reviews WHERE product_id=?
    """, (product_id,)).fetchone()

    con.close()

    return jsonify(
        reviews=[dict(row) for row in rows],
        review_count=summary['review_count'],
        average_rating=round(summary['average_rating'], 1)
    )

@app.route('/')
def home():return render_template('index.html')
@app.route('/account')
def account_page():return redirect('/#home')
@app.route('/admin')
def admin_page():return render_template('admin.html')

@app.post('/api/auth/signup')
def signup():
    data=request.get_json() or {}; name=(data.get('name') or '').strip(); email=(data.get('email') or '').strip().lower(); pw=data.get('password') or ''
    if len(name)<2 or '@' not in email or len(pw)<8:return bad('Enter a valid name, email and password (minimum 8 characters).')
    con=db()
    try:
        cur=con.execute('INSERT INTO users(name,email,password_hash,created_at) VALUES(?,?,?,?)',(name,email,generate_password_hash(pw),datetime.utcnow().isoformat()));con.commit();session['user_id']=cur.lastrowid
    except DB_INTEGRITY_ERRORS:con.close();return bad('An account with this email already exists.',409)
    con.close();return jsonify(user=current_user()),201

@app.post('/api/auth/login')
def login():
    d=request.get_json() or {}; con=db(); row=con.execute('SELECT * FROM users WHERE email=?',((d.get('email') or '').strip().lower(),)).fetchone();con.close()
    if not row or not check_password_hash(row['password_hash'],d.get('password') or ''):return bad('Email or password is incorrect.',401)
    session['user_id']=row['id'];return jsonify(user=current_user())
@app.post('/api/auth/logout')
def logout():session.clear();return jsonify(message='Logged out.')
@app.get('/api/auth/me')
def me():
    u=current_user()
    if not u:return bad('Not logged in.',401)
    return jsonify(user=u)
@app.post('/api/auth/forgot-password')
def forgot():
    email=(request.get_json() or {}).get('email','').strip().lower();con=db();u=con.execute('SELECT id FROM users WHERE email=?',(email,)).fetchone()
    if u:
        token=secrets.token_urlsafe(24);expiry=(datetime.utcnow()+timedelta(hours=1)).isoformat();con.execute('INSERT INTO password_resets(token,user_id,expires_at) VALUES(?,?,?)',(token,u['id'],expiry));con.commit();print(f'PASSWORD RESET (local dev only): http://127.0.0.1:5000/reset/{token}')
    con.close();return jsonify(message='If that email exists, a reset link has been printed in the Flask terminal (local development only).')
@app.route('/reset/<token>',methods=['GET','POST'])
def reset_password(token):
    con=db();r=con.execute('SELECT * FROM password_resets WHERE token=?',(token,)).fetchone()
    if not r or r['expires_at']<datetime.utcnow().isoformat():con.close();return 'Reset link invalid or expired.',400
    if request.method=='POST':
        pw=request.form.get('password','')
        if len(pw)<8:con.close();return 'Password must contain at least 8 characters.',400
        con.execute('UPDATE users SET password_hash=? WHERE id=?',(generate_password_hash(pw),r['user_id']));con.execute('DELETE FROM password_resets WHERE token=?',(token,));con.commit();con.close();return 'Password updated. Return to FurnishFusion and login.'
    con.close();return '''<!doctype html><title>Reset Password</title><h2>Set a new password</h2><form method="post"><input type="password" name="password" minlength="8" required placeholder="New password"><button>Update password</button></form>'''

@app.route('/api/profile',methods=['GET','PUT'])
@login_required
def profile():
    u=current_user()
    if request.method=='PUT':
        d=request.get_json() or {};name=(d.get('name') or '').strip();phone=(d.get('phone') or '').strip()
        if len(name)<2:return bad('Name is required.')
        con=db();con.execute('UPDATE users SET name=?,phone=? WHERE id=?',(name,phone,u['id']));con.commit();con.close();u=current_user()
    return jsonify(user=u)
@app.route('/api/addresses',methods=['GET','POST'])
@login_required
def addresses():
    u=current_user();con=db()
    if request.method=='POST':
        d=request.get_json() or {};label=(d.get('label') or 'Address').strip();address=(d.get('address') or '').strip()
        if not address:con.close();return bad('Address is required.')
        con.execute('INSERT INTO addresses(user_id,label,address) VALUES(?,?,?)',(u['id'],label,address));con.commit()
    rows=con.execute('SELECT id,label,address FROM addresses WHERE user_id=?',(u['id'],)).fetchall();con.close();return jsonify(addresses=[dict(x) for x in rows])
@app.delete('/api/addresses/<int:aid>')
@login_required
def delete_address(aid):
    con=db();con.execute('DELETE FROM addresses WHERE id=? AND user_id=?',(aid,current_user()['id']));con.commit();con.close();return jsonify(message='Address deleted.')
@app.route('/api/wishlist',methods=['GET','POST'])
@login_required
def wishlist_api():
    u=current_user();con=db()
    if request.method=='POST':
        d=request.get_json() or {};key=str(d.get('id') or d.get('name') or '')[:180];name=str(d.get('name') or 'Furniture')[:180]
        if not key:con.close();return bad('Product information missing.')
        existing=con.execute('SELECT 1 FROM wishlist WHERE user_id=? AND product_key=?',(u['id'],key)).fetchone()
        if existing: con.execute('DELETE FROM wishlist WHERE user_id=? AND product_key=?',(u['id'],key))
        else: con.execute('INSERT INTO wishlist(user_id,product_key,name,price,image) VALUES(?,?,?,?,?)',(u['id'],key,name,float(d.get('price') or 0),str(d.get('image') or '')[:1000]))
        con.commit()
    rows=con.execute('SELECT product_key AS id,name,price,image FROM wishlist WHERE user_id=?',(u['id'],)).fetchall();con.close();return jsonify(items=[dict(x) for x in rows])

@app.route('/api/orders',methods=['GET','POST'])
@login_required
def orders_api():
    u=current_user();con=db(); created_order_id=None
    if request.method=='POST':
        d=request.get_json() or {};items=d.get('items') or [];address=(d.get('address') or '').strip()
        if not items or not address:con.close();return bad('Cart items and delivery address are required.')
        subtotal=0;validated=[]
        for it in items:
            name=str(it.get('name') or 'Furniture')[:180];price=max(0,float(it.get('price') or 0));qty=max(1,min(int(it.get('quantity') or 1),50));subtotal+=price*qty;validated.append((name,price,qty))
        discount=0; coupon_code=str(d.get('coupon_code') or '').strip().upper()
        if coupon_code:
            coupon=con.execute('SELECT * FROM coupons WHERE code=? AND active=1',(coupon_code,)).fetchone()
            if not coupon: con.close(); return bad('Coupon code is invalid or inactive.')
            if coupon['expires_at'] and coupon['expires_at'] < datetime.utcnow().isoformat(): con.close(); return bad('Coupon has expired.')
            if coupon['usage_limit'] and coupon['used_count'] >= coupon['usage_limit']: con.close(); return bad('Coupon usage limit reached.')
            if subtotal < coupon['min_order']: con.close(); return bad('Minimum order value for coupon is not met.')
            discount=subtotal*coupon['discount_value']/100 if coupon['discount_type']=='percent' else coupon['discount_value']
            if coupon['max_discount']>0: discount=min(discount,coupon['max_discount'])
            discount=min(subtotal,max(0,discount))
        total=round(subtotal-discount,2)
        cur=con.execute('INSERT INTO orders(user_id,total,status,address,created_at,subtotal,discount,coupon_code) VALUES(?,?,?,?,?,?,?,?)',(u['id'],total,'Placed',address,datetime.utcnow().isoformat(timespec='seconds'),subtotal,discount,coupon_code));oid=cur.lastrowid;created_order_id=oid
        for name,price,qty in validated:con.execute('INSERT INTO order_items(order_id,name,price,quantity) VALUES(?,?,?,?)',(oid,name,price,qty))
        con.execute('INSERT INTO payments(order_id,amount,method,status,created_at) VALUES(?,?,?,?,?)',(oid,total,'COD','Pending',datetime.utcnow().isoformat(timespec='seconds')))
        if coupon_code:
            con.execute('UPDATE coupons SET used_count=used_count+1 WHERE code=?',(coupon_code,))
            con.execute('INSERT INTO coupon_uses(coupon_id,user_id,order_id,used_at) SELECT id,?,?,? FROM coupons WHERE code=?',(u['id'],oid,datetime.utcnow().isoformat(timespec='seconds'),coupon_code))
        con.commit()
    rows=con.execute('SELECT id,total,status,tracking_number,address,created_at FROM orders WHERE user_id=? ORDER BY id DESC',(u['id'],)).fetchall();created=next((dict(x) for x in rows if x['id']==created_order_id),None);con.close();return jsonify(order=created,orders=[dict(x) for x in rows])



# ---------- ROOM PLANNER API ----------
@app.route('/api/room-designs', methods=['GET', 'POST'])
@login_required
def room_designs_api():
    user = current_user()
    con = db()

    if request.method == 'POST':
        data = request.get_json(silent=True) or {}
        name = str(data.get('design_name') or 'My Room Design').strip()[:100]
        furniture = data.get('furniture')

        if not isinstance(furniture, list) or len(furniture) > 80:
            con.close()
            return bad('Invalid room furniture data.')

        allowed = {'sofa', 'bed', 'chair', 'table', 'wardrobe'}
        clean = []

        for item in furniture:
            if not isinstance(item, dict) or item.get('type') not in allowed:
                con.close()
                return bad('Invalid furniture item.')

            try:
                values = {
                    key: float(item.get(key, default))
                    for key, default in {
                        'x': 0, 'z': 0, 'rotation': 0,
                        'scaleX': 1, 'scaleY': 1, 'scaleZ': 1
                    }.items()
                }
            except (TypeError, ValueError):
                con.close()
                return bad('Invalid furniture measurements.')

            if not all(math.isfinite(v) for v in values.values()):
                con.close()
                return bad('Invalid furniture measurements.')

            values['x'] = max(-5, min(5, values['x']))
            values['z'] = max(-5, min(5, values['z']))
            for key in ('scaleX', 'scaleY', 'scaleZ'):
                values[key] = max(0.5, min(2.5, values[key]))

            clean.append({'type': item['type'], **values})

        now = datetime.utcnow().isoformat(timespec='seconds')
        cur = con.execute(
            'INSERT INTO room_designs(user_id,design_name,room_data,created_at,updated_at) VALUES(?,?,?,?,?)',
            (user['id'], name or 'My Room Design',
             json.dumps(clean), now, now)
        )
        con.commit()
        design_id = cur.lastrowid
        con.close()
        return jsonify(message='Room design saved.', id=design_id), 201

    rows = con.execute(
        'SELECT id,design_name,created_at,updated_at FROM room_designs WHERE user_id=? ORDER BY updated_at DESC',
        (user['id'],)
    ).fetchall()
    con.close()
    return jsonify(designs=[dict(row) for row in rows])


@app.route('/api/room-designs/<int:design_id>', methods=['GET', 'PUT', 'DELETE'])
@login_required
def room_design_item(design_id):
    user = current_user()
    con = db()
    row = con.execute(
        'SELECT * FROM room_designs WHERE id=? AND user_id=?',
        (design_id, user['id'])
    ).fetchone()

    if not row:
        con.close()
        return bad('Room design not found.', 404)

    if request.method == 'DELETE':
        con.execute(
            'DELETE FROM room_designs WHERE id=? AND user_id=?',
            (design_id, user['id'])
        )
        con.commit()
        con.close()
        return jsonify(message='Room design deleted.')

    if request.method == 'PUT':
        data = request.get_json(silent=True) or {}
        furniture = data.get('furniture')
        if not isinstance(furniture, list) or len(furniture) > 80:
            con.close()
            return bad('Invalid room furniture data.')

        allowed = {'sofa', 'bed', 'chair', 'table', 'wardrobe'}
        clean = []
        for item in furniture:
            if not isinstance(item, dict) or item.get('type') not in allowed:
                con.close()
                return bad('Invalid furniture item.')
            try:
                values = {
                    key: float(item.get(key, default))
                    for key, default in {
                        'x': 0, 'z': 0, 'rotation': 0,
                        'scaleX': 1, 'scaleY': 1, 'scaleZ': 1
                    }.items()
                }
            except (TypeError, ValueError):
                con.close()
                return bad('Invalid furniture measurements.')
            if not all(math.isfinite(v) for v in values.values()):
                con.close()
                return bad('Invalid furniture measurements.')
            values['x'] = max(-5, min(5, values['x']))
            values['z'] = max(-5, min(5, values['z']))
            for key in ('scaleX', 'scaleY', 'scaleZ'):
                values[key] = max(0.5, min(2.5, values[key]))
            clean.append({'type': item['type'], **values})

        name = str(data.get('design_name') or row['design_name']).strip()[:100]
        con.execute(
            'UPDATE room_designs SET design_name=?,room_data=?,updated_at=? WHERE id=? AND user_id=?',
            (name or 'My Room Design', json.dumps(clean),
             datetime.utcnow().isoformat(timespec='seconds'),
             design_id, user['id'])
        )
        con.commit()
        con.close()
        return jsonify(message='Room design updated.')

    result = dict(row)
    result['furniture'] = json.loads(result.pop('room_data'))
    con.close()
    return jsonify(design=result)



@app.get('/api/room-designs')
@login_required
def room_designs_list():
    user=current_user()
    con=db()
    rows=con.execute('SELECT id,design_name,created_at,updated_at FROM room_designs WHERE user_id=? ORDER BY updated_at DESC',(user['id'],)).fetchall()
    con.close()
    return jsonify(designs=[dict(row) for row in rows])

@app.post('/api/room-designs')
@login_required
def room_designs_create():
    user=current_user()
    data=request.get_json(silent=True) or {}
    name=str(data.get('design_name') or 'My Room Design').strip()[:80]
    room=data.get('room_data')
    if isinstance(room,str):
        try: room=json.loads(room)
        except Exception: return bad('Invalid room data')
    if not isinstance(room,dict) or not isinstance(room.get('furniture',[]),list):
        return bad('Invalid room design')
    if len(room.get('furniture',[]))>100: return bad('Too many furniture items')
    room_json=json.dumps(room)
    if len(room_json)>100000: return bad('Room design is too large')
    now=datetime.now().isoformat(timespec='seconds')
    con=db()
    cur=con.execute('INSERT INTO room_designs(user_id,design_name,room_data,created_at,updated_at) VALUES(?,?,?,?,?)',(user['id'],name or 'My Room Design',room_json,now,now))
    con.commit()
    design_id=cur.lastrowid
    con.close()
    return jsonify(message='Design saved',id=design_id),201

@app.get('/api/room-designs/<int:design_id>')
@login_required
def room_designs_get(design_id):
    user=current_user()
    con=db()
    row=con.execute('SELECT id,design_name,room_data,created_at,updated_at FROM room_designs WHERE id=? AND user_id=?',(design_id,user['id'])).fetchone()
    con.close()
    if not row: return bad('Design not found',404)
    item=dict(row)
    item['room_data']=json.loads(item['room_data'])
    return jsonify(design=item)

@app.delete('/api/room-designs/<int:design_id>')
@login_required
def room_designs_delete(design_id):
    user=current_user()
    con=db()
    cur=con.execute('DELETE FROM room_designs WHERE id=? AND user_id=?',(design_id,user['id']))
    con.commit()
    con.close()
    if not cur.rowcount: return bad('Design not found',404)
    return jsonify(message='Design deleted')

@app.get('/api/admin/overview')
@admin_required
def admin_overview():
    con=db();data={'products':con.execute('SELECT COUNT(*) FROM products').fetchone()[0],'orders':con.execute('SELECT COUNT(*) FROM orders').fetchone()[0],'customers':con.execute("SELECT COUNT(*) FROM users WHERE role='customer'").fetchone()[0],'sales':con.execute("SELECT COALESCE(SUM(total),0) FROM orders WHERE status!='Cancelled'").fetchone()[0],'low_stock':con.execute('SELECT COUNT(*) FROM products WHERE stock<5').fetchone()[0]};con.close();return jsonify(data)
@app.route('/api/admin/products',methods=['GET','POST'])
@admin_required
def admin_products():
    con=db()
    if request.method=='POST':
        d=request.get_json() or {};name=(d.get('name') or '').strip();price=float(d.get('price') or 0);stock=int(d.get('stock') or 0);cat=int(d.get('category_id') or 1)
        if not name or price<0 or stock<0:con.close();return bad('Product name, valid price and stock are required.')
        con.execute('INSERT INTO products(name,category_id,price,description,image,stock,model_url,created_at) VALUES(?,?,?,?,?,?,?,?)',(name,cat,price,d.get('description',''),d.get('image',''),stock,d.get('model_url',''),datetime.utcnow().isoformat()));con.commit()
    rows=con.execute('SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.id DESC').fetchall();con.close();return jsonify(products=[dict(x) for x in rows])
@app.route('/api/admin/products/<int:pid>',methods=['PUT','DELETE'])
@admin_required
def admin_product_item(pid):
    con=db()
    if request.method=='DELETE':con.execute('DELETE FROM products WHERE id=?',(pid,))
    else:
        d=request.get_json() or {};con.execute('UPDATE products SET name=?,price=?,description=?,image=?,stock=?,category_id=?,model_url=? WHERE id=?',(d.get('name',''),float(d.get('price') or 0),d.get('description',''),d.get('image',''),int(d.get('stock') or 0),int(d.get('category_id') or 1),d.get('model_url',''),pid))
    con.commit();con.close();return jsonify(message='Product updated.')
@app.route('/api/admin/orders',methods=['GET','PUT'])
@admin_required
def admin_orders():
    con=db()
    if request.method=='PUT':
        d=request.get_json() or {};con.execute('UPDATE orders SET status=?,tracking_number=? WHERE id=?',(d.get('status','Placed'),d.get('tracking_number',''),int(d.get('id') or 0)));con.commit()
    rows=con.execute('SELECT o.*,u.name customer,u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC').fetchall();con.close();return jsonify(orders=[dict(x) for x in rows])
@app.get('/api/admin/customers')
@admin_required
def admin_customers():
    con=db();rows=con.execute("SELECT id,name,email,phone,created_at FROM users WHERE role='customer' ORDER BY id DESC").fetchall();con.close();return jsonify(customers=[dict(x) for x in rows])
@app.route('/api/admin/categories',methods=['GET','POST'])
@admin_required
def admin_categories():
    con=db()
    if request.method=='POST':
        name=(request.get_json() or {}).get('name','').strip()
        if name:
            try:con.execute('INSERT INTO categories(name) VALUES(?)',(name,));con.commit()
            except DB_INTEGRITY_ERRORS:con.close();return bad('Category already exists.',409)
    rows=con.execute('SELECT * FROM categories ORDER BY name').fetchall();con.close();return jsonify(categories=[dict(x) for x in rows])
@app.route('/api/admin/payments',methods=['GET','PUT'])
@admin_required
def admin_payments():
    con=db()
    if request.method=='PUT':
        d=request.get_json() or {};con.execute('UPDATE payments SET status=? WHERE id=?',(d.get('status','Pending'),int(d.get('id') or 0)));con.commit()
    rows=con.execute('SELECT p.*,o.user_id FROM payments p JOIN orders o ON o.id=p.order_id ORDER BY p.id DESC').fetchall();con.close();return jsonify(payments=[dict(x) for x in rows])

@app.cli.command('create-admin')
def create_admin():
    email=input('Admin email: ').strip().lower();name=input('Admin name: ').strip() or 'Administrator';pw=__import__('getpass').getpass('Admin password (min 12 chars): ')
    if len(pw)<12:print('Use at least 12 characters.');return
    con=db()
    try:con.execute('INSERT INTO users(name,email,password_hash,role,created_at) VALUES(?,?,?,?,?)',(name,email,generate_password_hash(pw),'admin',datetime.utcnow().isoformat()));con.commit();print('Admin account created.')
    except DB_INTEGRITY_ERRORS:print('That email already exists. Ask an existing administrator to grant admin role.')
    con.close()

from enhancements import register_enhancements
register_enhancements(app, db, login_required, admin_required, bad, current_user)
with app.app_context():
    init_db()
    app.extensions['furnishfusion_init_advanced_db']()
if __name__=='__main__':app.run(debug=True)
