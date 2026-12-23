
/* =====================================
   FURNISHFUSION - MAIN JAVASCRIPT
===================================== */

const CART_KEY = "furnishfusion_cart";
const WISHLIST_KEY = "furnishfusion_wishlist";
const ACCOUNT_KEY = "furnishfusion_demo_account";

function readStorage(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
    } catch {
        return fallback;
    }
}

let cart = readStorage(CART_KEY, []);
let wishlist = readStorage(WISHLIST_KEY, []);
let activeCategory = "all";

/* ---------- SAVE DATA ---------- */

function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function saveWishlist() {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
}

/* ---------- GET PRODUCT INFORMATION ---------- */

function getProductInfo(card) {
    const name = card.querySelector("h3")?.textContent.trim() || "Furniture";
    const priceText = card.querySelector(".price")?.textContent || "₹0";
    const price = Number(priceText.replace(/[^\d.]/g, "")) || 0;
    const image = card.querySelector("img")?.src || "";
    const description =
        card.querySelector(".product-description")?.textContent.trim() ||
        "Beautiful furniture for your home.";

    return {
        id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        databaseId: Number(card.dataset.productId) || null,
        modelUrl: card.dataset.modelUrl || '',
        category: (card.dataset.category || '').toLowerCase(),
        name,
        price,
        image,
        description
    };
}

function getAllProducts() {
    return [...document.querySelectorAll(".product-card")].map(getProductInfo);
}

/* ---------- CART ---------- */

function addToCart(product) {
    const existing = cart.find(item => item.id === product.id);

    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({ ...product, quantity: 1 });
    }

    saveCart();
    renderCart();
    showToast(`${product.name} added to cart!`);
}

function changeQuantity(productId, amount) {
    const item = cart.find(product => product.id === productId);
    if (!item) return;

    item.quantity += amount;

    if (item.quantity <= 0) {
        cart = cart.filter(product => product.id !== productId);
    }

    saveCart();
    renderCart();
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    renderCart();
}

function getCartTotal() {
    return cart.reduce((total, item) => total + item.price * item.quantity, 0);
}

function formatPrice(amount) {
    return "₹" + amount.toLocaleString("en-IN");
}

function renderCart() {
    const count = cart.reduce((total, item) => total + item.quantity, 0);
    const countElement = document.getElementById("cart-count");

    if (countElement) countElement.textContent = count;

    const cartItems = document.getElementById("ff-cart-items");
    const totalElement = document.getElementById("ff-cart-total");

    if (!cartItems || !totalElement) return;

    if (cart.length === 0) {
        cartItems.innerHTML = '<p class="ff-empty-cart">Your cart is empty.</p>';
    } else {
        cartItems.innerHTML = cart.map(item => `
            <div class="ff-cart-item">
                <img src="${item.image}" alt="${escapeHTML(item.name)}">
                <div class="ff-cart-info">
                    <strong>${escapeHTML(item.name)}</strong>
                    <span>${formatPrice(item.price)}</span>
                    <div class="ff-quantity">
                        <button type="button" data-action="minus" data-id="${escapeHTML(item.id)}">−</button>
                        <span>${item.quantity}</span>
                        <button type="button" data-action="plus" data-id="${escapeHTML(item.id)}">+</button>
                    </div>
                </div>
                <button type="button" class="ff-remove" data-action="remove" data-id="${escapeHTML(item.id)}">Remove</button>
            </div>
        `).join("");
    }

    totalElement.textContent = formatPrice(getCartTotal());
}

function openCart() {
    renderCart();
    document.getElementById("ff-cart-overlay")?.classList.add("active");
    document.body.classList.add("ff-no-scroll");
}

function closeCart() {
    document.getElementById("ff-cart-overlay")?.classList.remove("active");
    document.body.classList.remove("ff-no-scroll");
}

/* ---------- WISHLIST ---------- */

function toggleWishlist(product, button) {
    const exists = wishlist.some(item => item.id === product.id);

    if (exists) {
        wishlist = wishlist.filter(item => item.id !== product.id);
        showToast("Removed from wishlist");
    } else {
        wishlist.push(product);
        showToast("Added to wishlist!");
    }

    saveWishlist();
    updateWishlistButtons();
}

function updateWishlistButtons() {
    document.querySelectorAll(".product-card").forEach(card => {
        const product = getProductInfo(card);
        const button = card.querySelector(".wishlist-btn");

        if (!button) return;

        const saved = wishlist.some(item => item.id === product.id);
        button.classList.toggle("active", saved);
        button.textContent = saved ? "♥ Wishlisted" : "♡ Wishlist";
        button.setAttribute("aria-pressed", String(saved));
    });
}

/* ---------- PRODUCT DETAILS ---------- */


function showProductDetails(product) {
    const modal = document.getElementById("ff-product-modal");
    if (!modal) return;

    modal.innerHTML = `
        <div class="ff-modal-card">
            <button type="button" class="ff-modal-close"
                data-close="product" aria-label="Close">×</button>

            <img class="ff-detail-image"
                src="${escapeHTML(product.image)}"
                alt="${escapeHTML(product.name)}">

            <h2>${escapeHTML(product.name)}</h2>
            <h3>${formatPrice(product.price)}</h3>
            <p>${escapeHTML(product.description)}</p>

            <section class="ff-3d-section">
                <h3>Explore in 3D</h3>
                <p>Drag to rotate and scroll to zoom.</p>
                <div id="ff-3d-viewer"></div>
            </section>

            <button type="button" class="ff-primary-btn" id="ff-detail-add">
                Add to Cart
            </button>

            <section class="ff-reviews">
                <h3>Customer Reviews & Ratings</h3>
                <div id="ff-review-summary">Loading ratings...</div>
                <div id="ff-review-list"></div>

                <h4>Write a Review</h4>
                <form id="ff-review-form">
                    <label for="ff-review-rating">Your Rating</label>
                    <select id="ff-review-rating" required>
                        <option value="">Choose stars</option>
                        <option value="5">★★★★★ - Excellent</option>
                        <option value="4">★★★★ - Very Good</option>
                        <option value="3">★★★ - Good</option>
                        <option value="2">★★ - Fair</option>
                        <option value="1">★ - Poor</option>
                    </select>

                    <label for="ff-review-text">Your Review</label>
                    <textarea id="ff-review-text" minlength="3"
                        maxlength="1000" required
                        placeholder="Share your experience with this furniture..."></textarea>

                    <button type="submit" class="ff-primary-btn">
                        Submit Review
                    </button>
                    <p id="ff-review-message" role="status"></p>
                </form>
            </section>
        </div>
    `;

    modal.classList.add("active");
    document.body.classList.add("ff-no-scroll");

    if (typeof window.initFF3DViewer === "function") {
        window.initFF3DViewer(product);
    }

    document.getElementById("ff-detail-add").addEventListener("click", () => {
        addToCart(product);
        modal.classList.remove("active");
        document.body.classList.remove("ff-no-scroll");
    });

    if (product.databaseId) {
        ffLoadProductReviews(product.databaseId);
    } else {
        document.getElementById("ff-review-summary").textContent =
            "Reviews are not available for this product yet.";
    }

    document.getElementById("ff-review-form").addEventListener("submit", async event => {
        event.preventDefault();

        const rating = Number(document.getElementById("ff-review-rating").value);
        const review = document.getElementById("ff-review-text").value.trim();
        const message = document.getElementById("ff-review-message");

        if (!product.databaseId) {
            message.textContent = "Product database ID is missing.";
            return;
        }

        message.textContent = "Submitting...";

        try {
            const response = await fetch(
                `/api/products/${product.databaseId}/reviews`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ rating, review })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                message.textContent = data.message || "Could not submit review.";
                return;
            }

            message.textContent = "Your review was saved successfully!";
            document.getElementById("ff-review-form").reset();
            await ffLoadProductReviews(product.databaseId);

        } catch (error) {
            message.textContent = "Unable to connect. Please try again.";
        }
    });
}

async function ffLoadProductReviews(productId) {
    const summary = document.getElementById("ff-review-summary");
    const list = document.getElementById("ff-review-list");

    if (!summary || !list) return;

    try {
        const response = await fetch(`/api/products/${productId}/reviews`);
        if (!response.ok) throw new Error("Reviews could not load");

        const data = await response.json();

        summary.textContent =
            `★ ${Number(data.average_rating || 0).toFixed(1)} / 5 · ` +
            `${data.review_count || 0} customer reviews`;

        list.innerHTML = "";

        if (!data.reviews || data.reviews.length === 0) {
            list.textContent = "No reviews yet. Be the first to review!";
            return;
        }

        data.reviews.forEach(item => {
            const article = document.createElement("article");
            article.className = "ff-review-item";

            const heading = document.createElement("strong");
            heading.textContent = item.customer_name || "Customer";

            const stars = document.createElement("div");
            stars.className = "ff-review-stars";
            stars.textContent = "★".repeat(item.rating) + "☆".repeat(5 - item.rating);

            const content = document.createElement("p");
            content.textContent = item.review;

            const date = document.createElement("small");
            date.textContent = item.updated_at || item.created_at || "";

            article.append(heading, stars, content, date);
            list.appendChild(article);
        });

    } catch (error) {
        summary.textContent = "Could not load reviews. Please refresh and try again.";
    }
}

/* ---------- SEARCH AND CATEGORY FILTER ---------- */

function filterProducts() {
    const searchInput = document.getElementById("product-search");
    const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : "";
    const cards = document.querySelectorAll(".product-card");
    let visibleCount = 0;

    cards.forEach(card => {
        const product = getProductInfo(card);
        const category = (card.dataset.category || "").toLowerCase();

        const matchesSearch =
            product.name.toLowerCase().includes(searchTerm) ||
            product.description.toLowerCase().includes(searchTerm);

        const matchesCategory =
            activeCategory === "all" || category === activeCategory;

        const visible = matchesSearch && matchesCategory;
        card.style.display = visible ? "" : "none";

        if (visible) visibleCount++;
    });

    const message = document.getElementById("no-products-message");
    if (message) message.style.display = visibleCount === 0 ? "block" : "none";

    document.querySelectorAll(".filter-buttons button").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.category === activeCategory
        );
    });
}

/* ---------- ACCOUNT MODAL (FRONTEND DEMO) ---------- */

function openAccountModal() {
    const modal = document.getElementById("ff-account-modal");
    if (modal) {
        modal.classList.add("active");
        document.body.classList.add("ff-no-scroll");
    }
}

function closeAccountModal() {
    document.getElementById("ff-account-modal")?.classList.remove("active");
    document.body.classList.remove("ff-no-scroll");
}

function showAccountForm(mode) {
    const modal = document.getElementById("ff-account-modal");
    if (!modal) return;

    const isSignup = mode === "signup";

    modal.innerHTML = `
        <div class="ff-modal-card ff-account-card">
            <button type="button" class="ff-modal-close" data-close="account" aria-label="Close">×</button>
            <h2>${isSignup ? "Create Account" : "Welcome Back"}</h2>
            <p>${isSignup ? "Join FurnishFusion today." : "Login to your demo account."}</p>

            <form id="ff-account-form">
                ${isSignup ? `
                    <label for="ff-account-name">Full Name</label>
                    <input id="ff-account-name" type="text" required placeholder="Enter your name">
                ` : ""}

                <label for="ff-account-email">Email Address</label>
                <input id="ff-account-email" type="email" required placeholder="Enter your email">

                <label for="ff-account-password">Password</label>
                <input id="ff-account-password" type="password" required minlength="6" placeholder="At least 6 characters">

                <button class="ff-primary-btn" type="submit">
                    ${isSignup ? "Create Account" : "Login"}
                </button>
                <p id="ff-account-message" aria-live="polite"></p>
            </form>

            <p class="ff-switch-account">
                ${isSignup ? "Already have an account?" : "Don't have an account?"}
                <button type="button" id="ff-switch-mode">
                    ${isSignup ? "Login" : "Sign Up"}
                </button>
            </p>
            <small>This is a frontend demo only. It does not create a secure account.</small>
        </div>
    `;

    modal.classList.add("active");
    document.body.classList.add("ff-no-scroll");

    document.getElementById("ff-switch-mode").addEventListener("click", () => {
        showAccountForm(isSignup ? "login" : "signup");
    });

    document.getElementById("ff-account-form").addEventListener("submit", event => {
        event.preventDefault();

        const email = document.getElementById("ff-account-email").value.trim();
        const password = document.getElementById("ff-account-password").value;
        const message = document.getElementById("ff-account-message");

        if (isSignup) {
            const name = document.getElementById("ff-account-name").value.trim();
            if (!name) {
                message.textContent = "Please enter your name.";
                return;
            }

            // Demo only: do not store the password.
            localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ name, email }));
            message.textContent = "Demo account details saved. You can now login.";
            return;
        }

        const savedAccount = readStorage(ACCOUNT_KEY, null);

        if (savedAccount && savedAccount.email.toLowerCase() === email.toLowerCase()) {
            message.textContent = "Demo login successful. Welcome!";
            const accountButton = document.getElementById("ff-account-trigger");
            if (accountButton) accountButton.textContent = `Hello, ${savedAccount.name}`;
        } else {
            message.textContent = "No matching demo account found. Please sign up first.";
        }
    });
}

/* ---------- TOAST MESSAGE ---------- */

function showToast(message) {
    let toast = document.getElementById("ff-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "ff-toast";
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(window.ffToastTimer);
    window.ffToastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

/* ---------- HTML TEXT SAFETY ---------- */

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

/* ---------- CREATE POPUPS AND STYLES ---------- */

function createInterface() {
    const style = document.createElement("style");

    style.textContent = `
        .ff-no-scroll { overflow: hidden; }

        #ff-cart-overlay, #ff-account-modal, #ff-product-modal {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 9999;
            background: rgba(25, 18, 12, .65);
            align-items: center;
            justify-content: center;
            padding: 18px;
        }

        #ff-cart-overlay.active, #ff-account-modal.active,
        #ff-product-modal.active { display: flex; }

        .ff-cart-panel, .ff-modal-card {
            background: #fffaf3;
            color: #39291f;
            width: min(100%, 480px);
            max-height: 90vh;
            overflow-y: auto;
            padding: 25px;
            border-radius: 15px;
            position: relative;
        }

        .ff-cart-panel { margin-left: auto; height: 100%; }
        .ff-cart-item {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 13px 0;
            border-bottom: 1px solid #e8ddd0;
        }

        .ff-cart-item img {
            width: 75px;
            height: 75px;
            object-fit: cover;
            border-radius: 8px;
        }

        .ff-cart-info { flex: 1; display: grid; gap: 5px; }
        .ff-quantity { display: flex; align-items: center; gap: 12px; }
        .ff-quantity button, .ff-remove {
            cursor: pointer;
            padding: 5px 9px;
            border: 1px solid #c9ad91;
            background: #fff;
            border-radius: 5px;
        }

        .ff-modal-close {
            position: absolute;
            top: 10px;
            right: 15px;
            border: 0;
            background: transparent;
            font-size: 28px;
            cursor: pointer;
        }

        .ff-detail-image {
            width: 100%;
            max-height: 240px;
            object-fit: cover;
            border-radius: 10px;
        }

        .ff-primary-btn {
            background: #70452e;
            color: white;
            border: 0;
            border-radius: 7px;
            padding: 12px 20px;
            cursor: pointer;
            margin-top: 10px;
        }

        .ff-account-card input {
            display: block;
            width: 100%;
            padding: 11px;
            margin: 7px 0 14px;
            border: 1px solid #d5c5b5;
            border-radius: 6px;
            box-sizing: border-box;
        }

        .ff-switch-account button {
            border: 0;
            background: transparent;
            color: #70452e;
            text-decoration: underline;
            cursor: pointer;
        }

        #ff-toast {
            position: fixed;
            bottom: 25px;
            left: 50%;
            transform: translateX(-50%);
            background: #39291f;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            opacity: 0;
            pointer-events: none;
            z-index: 10001;
            transition: opacity .2s;
        }

        #ff-toast.show { opacity: 1; }

        .wishlist-btn.active { color: #a83232; }
        .ff-empty-cart { text-align: center; padding: 25px; }
    `;

    document.head.appendChild(style);

    const cartOverlay = document.createElement("div");
    cartOverlay.id = "ff-cart-overlay";
    cartOverlay.innerHTML = `
        <div class="ff-cart-panel">
            <button type="button" class="ff-modal-close" data-close="cart" aria-label="Close">×</button>
            <h2>Your Shopping Cart</h2>
            <div id="ff-cart-items"></div>
            <h3>Total: <span id="ff-cart-total">₹0</span></h3>
            <button type="button" class="ff-primary-btn" id="ff-go-checkout">Proceed to Checkout</button>
        </div>
    `;
    document.body.appendChild(cartOverlay);

    const accountModal = document.createElement("div");
    accountModal.id = "ff-account-modal";
    document.body.appendChild(accountModal);

    const productModal = document.createElement("div");
    productModal.id = "ff-product-modal";
    document.body.appendChild(productModal);
}

/* ---------- CONNECT PRODUCT BUTTONS ---------- */

function setupProducts() {
    document.querySelectorAll(".product-card").forEach(card => {
        const product = getProductInfo(card);

        const addButton = [...card.querySelectorAll("button")].find(button =>
            button.textContent.toLowerCase().includes("add to cart")
        );

        const wishlistButton = card.querySelector(".wishlist-btn");
        const detailsButton = card.querySelector(".details-btn");

        if (addButton) {
            addButton.addEventListener("click", () => addToCart(product));
        }

        if (wishlistButton) {
            wishlistButton.addEventListener("click", () => {
                toggleWishlist(product, wishlistButton);
            });
        }

        if (detailsButton) {
            detailsButton.addEventListener("click", () => {
                showProductDetails(product);
            });
        }
    });

    updateWishlistButtons();
}

/* ---------- FORM HANDLERS ---------- */

function setupForms() {
    const newsletter = document.getElementById("newsletter-form");

    newsletter?.addEventListener("submit", event => {
        event.preventDefault();
        const message = document.getElementById("newsletter-message");
        if (message) message.textContent = "Thank you for subscribing!";
        newsletter.reset();
    });

    const contact = document.getElementById("contact-form");

    contact?.addEventListener("submit", event => {
        event.preventDefault();
        const message = document.getElementById("contact-message");
        if (message) message.textContent = "Thank you! Your message is ready, but online sending needs a backend.";
        contact.reset();
    });

    const checkout = document.getElementById("checkout-form");

    checkout?.addEventListener("submit", event => {
        event.preventDefault();

        const message = document.getElementById("checkout-message");

        if (cart.length === 0) {
            if (message) message.textContent = "Your cart is empty. Add products before checkout.";
            return;
        }

        if (message) {
            message.textContent =
                `Demo checkout complete! Cart total: ${formatPrice(getCartTotal())}. No real order was submitted.`;
        }

        cart = [];
        saveCart();
        renderCart();
        checkout.reset();
    });
}

/* ---------- START WEBSITE ---------- */

document.addEventListener("DOMContentLoaded", () => {
    createInterface();
    setupProducts();
    setupForms();
    renderCart();

    // Account button
    const accountButton = document.getElementById("ff-account-trigger");

    if (accountButton) {
        accountButton.removeAttribute("onclick");
        accountButton.addEventListener("click", () => showAccountForm("login"));
    }

    // Search
    document.getElementById("product-search")?.addEventListener("input", filterProducts);

    document.getElementById("clear-search")?.addEventListener("click", () => {
        const input = document.getElementById("product-search");
        if (input) input.value = "";
        filterProducts();
    });

    // Category filter buttons
    document.querySelectorAll(".filter-buttons button").forEach(button => {
        button.addEventListener("click", () => {
            activeCategory = button.dataset.category || "all";
            filterProducts();
        });
    });

    // Category links
    document.querySelectorAll(".category-list a[data-category]").forEach(link => {
        link.addEventListener("click", () => {
            activeCategory = link.dataset.category || "all";
            filterProducts();
        });
    });

    // Popup close buttons and cart item actions
    document.addEventListener("click", event => {
        const closeTarget = event.target.closest("[data-close]");

        if (closeTarget) {
            const type = closeTarget.dataset.close;

            if (type === "cart") closeCart();
            if (type === "account") closeAccountModal();
            if (type === "product") {
                document.getElementById("ff-product-modal")?.classList.remove("active");
                document.body.classList.remove("ff-no-scroll");
            }
        }

        const actionButton = event.target.closest("[data-action]");

        if (actionButton) {
            const id = actionButton.dataset.id;
            const action = actionButton.dataset.action;

            if (action === "plus") changeQuantity(id, 1);
            if (action === "minus") changeQuantity(id, -1);
            if (action === "remove") removeFromCart(id);
        }
    });

    // Click outside a popup to close it
    ["ff-cart-overlay", "ff-account-modal", "ff-product-modal"].forEach(id => {
        document.getElementById(id)?.addEventListener("click", event => {
            if (event.target.id === id) {
                event.currentTarget.classList.remove("active");
                document.body.classList.remove("ff-no-scroll");
            }
        });
    });

    // Proceed to checkout
    document.getElementById("ff-go-checkout")?.addEventListener("click", () => {
        closeCart();
        document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth" });
    });

    filterProducts();
});
