/**
 * KSHONI STOREFRONT INTERACTION CONTROLLER
 * Product Catalog, Live Search, Filtering, Amazon Click Tracking, WhatsApp Inquiries, Favorites & Wishlist
 */

const App = {
  currentCategory: 'All',
  searchQuery: '',
  currentSort: 'popular',
  products: [],
  selectedProduct: null,

  init() {
    this.bindEvents();
    this.loadProducts();
  },

  bindEvents() {
    // Category Tabs
    const tabs = document.querySelectorAll('.category-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        tabs.forEach(t => t.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.currentCategory = e.currentTarget.dataset.category;
        this.loadProducts();
      });
    });

    // Search Input with Debounce
    const searchInput = document.getElementById('catalogSearch');
    const searchClear = document.getElementById('searchClear');
    let debounceTimer;

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        const val = e.target.value.trim();
        if (searchClear) searchClear.style.display = val ? 'block' : 'none';

        debounceTimer = setTimeout(() => {
          this.searchQuery = val;
          this.loadProducts();
        }, 300);
      });
    }

    if (searchClear && searchInput) {
      searchClear.addEventListener('click', () => {
        searchInput.value = '';
        this.searchQuery = '';
        searchClear.style.display = 'none';
        this.loadProducts();
      });
    }

    // Sort Dropdown
    const sortSelect = document.getElementById('catalogSort');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.currentSort = e.target.value;
        this.loadProducts();
      });
    }

    // User Profile Dropdown Toggle
    const userMenuBtn = document.getElementById('navUserBtn');
    const userDropdown = document.getElementById('navUserDropdown');
    if (userMenuBtn && userDropdown) {
      userMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        userDropdown.classList.toggle('show');
      });

      document.addEventListener('click', () => {
        userDropdown.classList.remove('show');
      });
    }

    // Modal Close Buttons
    document.querySelectorAll('.modal-close-trigger').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAllModals();
      });
    });

    // Drawer Backdrop Click
    const drawerBackdrop = document.getElementById('savedDrawerBackdrop');
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', (e) => {
        if (e.target === drawerBackdrop) {
          this.closeDrawer();
        }
      });
    }

    // Nav Drawer Triggers
    const favBtn = document.getElementById('navFavBtn');
    if (favBtn) {
      favBtn.addEventListener('click', () => this.openDrawer('favorites'));
    }

    const wishBtn = document.getElementById('navWishBtn');
    if (wishBtn) {
      wishBtn.addEventListener('click', () => this.openDrawer('wishlist'));
    }

    // Auth Modal Triggers
    const signinBtn = document.getElementById('navSignInBtn');
    if (signinBtn) {
      signinBtn.addEventListener('click', () => this.openAuthModal('login'));
    }

    const logoutBtn = document.getElementById('navLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => Auth.logout());
    }

    // Auth Form Tabs
    const authTabs = document.querySelectorAll('.auth-tab');
    authTabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        authTabs.forEach(t => t.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const mode = e.currentTarget.dataset.mode;
        this.switchAuthMode(mode);
      });
    });

    // Auth Form Submission
    const authForm = document.getElementById('authForm');
    if (authForm) {
      authForm.addEventListener('submit', (e) => this.handleAuthSubmit(e));
    }
  },

  async loadProducts() {
    const grid = document.getElementById('productsGrid');
    const countEl = document.getElementById('resultsCount');
    if (!grid) return;

    grid.innerHTML = `
      <div class="catalog-empty">
        <i class="fa-solid fa-circle-notch fa-spin"></i>
        <h3>Loading Kshoni Collection...</h3>
        <p>Curating handcrafted canvas and jute totes</p>
      </div>
    `;

    try {
      const params = new URLSearchParams();
      if (this.currentCategory && this.currentCategory !== 'All') {
        params.append('category', this.currentCategory);
      }
      if (this.searchQuery) {
        params.append('search', this.searchQuery);
      }
      if (this.currentSort) {
        params.append('sort', this.currentSort);
      }

      const res = await fetch(`/api/products?${params.toString()}`, {
        headers: Auth.getAuthHeaders()
      });

      const data = await res.json();

      if (data.success) {
        this.products = data.products;
        if (countEl) countEl.textContent = `${this.products.length} Products Found`;
        this.renderProducts(this.products);
      } else {
        grid.innerHTML = `<div class="catalog-empty"><h3>Failed to load products.</h3></div>`;
      }
    } catch (err) {
      console.error('Failed to load products:', err);
      grid.innerHTML = `
        <div class="catalog-empty">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <h3>Unable to connect to Kshoni catalog</h3>
          <p>Please check that the server is running on port 5000.</p>
        </div>
      `;
    }
  },

  renderProducts(products) {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    if (!products || products.length === 0) {
      grid.innerHTML = `
        <div class="catalog-empty">
          <i class="fa-solid fa-bag-shopping"></i>
          <h3>No matching bags found</h3>
          <p>Try refining your search keyword or selecting a different category.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = products.map(p => this.createProductCardHTML(p)).join('');

    // Trigger subtle entrance animations if GSAP is loaded
    if (window.gsap) {
      gsap.fromTo('.product-card', 
        { opacity: 0, y: 20 }, 
        { opacity: 1, y: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out' }
      );
    }
  },

  createProductCardHTML(p) {
    const id = p._id || p.id;
    const isFav = Boolean(p.isFavorited);
    const isWish = Boolean(p.isWishlisted);
    const badgeText = p.badge || (p.isFeatured ? 'Featured' : '');
    const mrp = Math.round(p.price * 1.35); // Realistic MRP before discount

    return `
      <article class="product-card" id="card-${id}">
        <div class="card-media">
          ${badgeText ? `<span class="card-badge ${badgeText.toLowerCase() === 'bestseller' ? 'bestseller' : ''}">${badgeText}</span>` : ''}
          
          <div class="card-actions-floating">
            <button class="btn-icon-float ${isFav ? 'active-heart' : ''}" 
                    title="${isFav ? 'Remove from favorites' : 'Add to favorites'}"
                    onclick="App.toggleLike('${id}', event)">
              <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
            </button>
            <button class="btn-icon-float ${isWish ? 'active-wishlist' : ''}" 
                    title="${isWish ? 'Saved in wishlist' : 'Save to wishlist'}"
                    onclick="App.toggleWishlist('${id}', event)">
              <i class="${isWish ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i>
            </button>
          </div>

          <img class="card-img" src="${p.imageUrl}" alt="${p.title}" loading="lazy" />
          
          <button class="btn-quick-view" onclick="App.openQuickView('${id}')">
            <i class="fa-solid fa-eye"></i> Quick View
          </button>
        </div>

        <div class="card-content">
          <span class="card-category">${p.category}</span>
          <h3 class="card-title" title="${p.title}">${p.title}</h3>
          <p class="card-desc">${p.description}</p>

          <div class="card-metrics">
            <span class="metric-pill" id="likes-count-${id}">
              <i class="fa-solid fa-heart"></i> ${p.likesCount || 0}
            </span>
            <span class="metric-pill sales-metric" id="sales-count-${id}">
              <i class="fa-brands fa-amazon"></i> ${p.salesCount || 0} Amazon orders
            </span>
          </div>

          <div class="card-footer">
            <div class="price-row">
              <div>
                <span class="product-price">₹${p.price}</span>
                <span class="product-mrp">₹${mrp}</span>
              </div>
              <span class="eco-guarantee-tag">🌿 100% Eco Cotton</span>
            </div>

            <!-- Prominent Amazon Redirection CTA -->
            <button class="btn-amazon-buy" onclick="App.handleAmazonBuy('${id}', '${encodeURIComponent(p.amazonUrl)}', event)">
              <i class="fa-brands fa-amazon"></i> Buy Now on Amazon <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.75rem;"></i>
            </button>

            <!-- Direct WhatsApp Inquiry -->
            <button class="btn-whatsapp-inquire" onclick="App.openWhatsAppInquiry('${id}', event)">
              <i class="fa-brands fa-whatsapp"></i> Inquire on WhatsApp
            </button>
          </div>
        </div>
      </article>
    `;
  },

  /**
   * Amazon Purchase Redirection:
   * 1. Opens the Amazon URL in a new tab.
   * 2. Non-blockingly fires POST /api/products/:id/track-click to increment salesCount in DB.
   * 3. Updates the product's sales counter in the DOM.
   */
  async handleAmazonBuy(productId, encodedUrl, event) {
    if (event) event.preventDefault();
    const amazonUrl = decodeURIComponent(encodedUrl);

    // 1. Open Amazon in a new tab immediately for zero-lag user experience
    window.open(amazonUrl, '_blank', 'noopener,noreferrer');

    // 2. Fire background tracking request
    try {
      const res = await fetch(`/api/products/${productId}/track-click`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (data.success) {
        // Update sales counter badge on the card
        const countEl = document.getElementById(`sales-count-${productId}`);
        if (countEl) {
          countEl.innerHTML = `<i class="fa-brands fa-amazon"></i> ${data.salesCount} Amazon orders`;
          countEl.style.color = 'var(--color-terracotta)';
        }

        // Also update local cache
        const p = this.products.find(item => (item._id || item.id) === productId);
        if (p) p.salesCount = data.salesCount;
      }
    } catch (err) {
      console.warn('Amazon click tracking logged offline:', err);
    }

    Auth.showToast('Redirecting to Amazon... Thank you for choosing sustainable Kshoni totes!', 'amazon');
  },

  /**
   * WhatsApp Direct Inquiry:
   * Generates a pre-filled WhatsApp message with product name, price, and inquiry details.
   */
  openWhatsAppInquiry(productId, event) {
    if (event) event.preventDefault();
    const product = this.products.find(p => (p._id || p.id) === productId);
    const phone = '919494241460';

    let message = 'Hi Kshoni Team, I have an inquiry about your eco-friendly bags.';
    if (product) {
      message = `Hi Kshoni Team, I am interested in the "${product.title}" (₹${product.price}). Could you please share more details or bulk order options?`;
    }

    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  },

  /**
   * Toggle Favorite:
   * Synchronizes with MongoDB User.favorites and Product.likesCount
   */
  async toggleLike(productId, event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }

    if (!Auth.isAuthenticated()) {
      Auth.showToast('Please sign in to save your favorite eco bags.', 'error');
      this.openAuthModal('login');
      return;
    }

    try {
      const res = await fetch(`/api/products/${productId}/like`, {
        method: 'POST',
        headers: Auth.getAuthHeaders()
      });

      const data = await res.json();

      if (data.success) {
        // Update DOM elements on the card
        const card = document.getElementById(`card-${productId}`);
        if (card) {
          const btn = card.querySelector('.btn-icon-float[title*="favorite"]');
          if (btn) {
            btn.classList.toggle('active-heart', data.isFavorited);
            const icon = btn.querySelector('i');
            if (icon) {
              icon.className = data.isFavorited ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
            }
          }
        }

        // Update likesCount counter
        const countEl = document.getElementById(`likes-count-${productId}`);
        if (countEl) {
          countEl.innerHTML = `<i class="fa-solid fa-heart"></i> ${data.likesCount}`;
        }

        // Update local object
        const prod = this.products.find(p => (p._id || p.id) === productId);
        if (prod) {
          prod.isFavorited = data.isFavorited;
          prod.likesCount = data.likesCount;
        }

        // Update Nav Badge
        const favBadge = document.getElementById('favCountBadge');
        if (favBadge) favBadge.textContent = data.favoritesCount;

        // Visual feedback
        Auth.showToast(data.message, 'success');
        if (data.isFavorited) {
          this.createHeartParticle(event?.clientX, event?.clientY);
        }

        // Refresh user profile in background
        Auth.fetchCurrentUser();
      } else {
        Auth.showToast(data.message || 'Could not update favorite', 'error');
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
      Auth.showToast('Failed to update favorite', 'error');
    }
  },

  /**
   * Toggle Wishlist:
   * Updates user wishlist array in MongoDB
   */
  async toggleWishlist(productId, event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }

    if (!Auth.isAuthenticated()) {
      Auth.showToast('Please sign in to manage your wishlist.', 'error');
      this.openAuthModal('login');
      return;
    }

    try {
      const res = await fetch(`/api/products/${productId}/wishlist`, {
        method: 'POST',
        headers: Auth.getAuthHeaders()
      });

      const data = await res.json();

      if (data.success) {
        const card = document.getElementById(`card-${productId}`);
        if (card) {
          const btn = card.querySelector('.btn-icon-float[title*="wishlist"]');
          if (btn) {
            btn.classList.toggle('active-wishlist', data.isWishlisted);
            const icon = btn.querySelector('i');
            if (icon) {
              icon.className = data.isWishlisted ? 'fa-solid fa-bookmark' : 'fa-regular fa-bookmark';
            }
          }
        }

        const wishBadge = document.getElementById('wishCountBadge');
        if (wishBadge) wishBadge.textContent = data.wishlistCount;

        Auth.showToast(data.message, 'success');
        Auth.fetchCurrentUser();
      } else {
        Auth.showToast(data.message, 'error');
      }
    } catch (err) {
      Auth.showToast('Failed to update wishlist', 'error');
    }
  },

  createHeartParticle(x, y) {
    if (!x || !y) return;
    const particle = document.createElement('div');
    particle.innerHTML = '❤️';
    particle.style.position = 'fixed';
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.pointerEvents = 'none';
    particle.style.zIndex = '9999';
    particle.style.fontSize = '1.4rem';
    particle.style.transition = 'all 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
    document.body.appendChild(particle);

    requestAnimationFrame(() => {
      particle.style.transform = `translate(${Math.random() * 40 - 20}px, -60px) scale(1.5)`;
      particle.style.opacity = '0';
    });

    setTimeout(() => particle.remove(), 850);
  },

  openQuickView(productId) {
    const product = this.products.find(p => (p._id || p.id) === productId);
    if (!product) return;
    this.selectedProduct = product;

    const modal = document.getElementById('quickViewModal');
    const container = document.getElementById('quickViewContent');
    if (!modal || !container) return;

    const id = product._id || product.id;
    const mrp = Math.round(product.price * 1.35);

    container.innerHTML = `
      <div class="quickview-image-wrap">
        <img class="quickview-img" src="${product.imageUrl}" alt="${product.title}" />
      </div>
      <div class="quickview-details">
        <span class="quickview-category">${product.category}</span>
        <h2 class="quickview-title">${product.title}</h2>
        
        <div class="quickview-price-bar">
          <span class="quickview-price">₹${product.price}</span>
          <span class="product-mrp">₹${mrp}</span>
          <span class="card-badge ${product.badge ? '' : 'bestseller'}">${product.badge || 'Eco Verified'}</span>
        </div>

        <p class="quickview-desc">${product.description}</p>

        <ul class="quickview-features">
          <li><i class="fa-solid fa-leaf"></i> 100% Unbleached Eco Cotton & Natural Jute</li>
          <li><i class="fa-solid fa-palette"></i> Non-toxic azo-free artisanal canvas print</li>
          <li><i class="fa-solid fa-shield-halved"></i> Triple-stitched reinforced webbing handles</li>
          <li><i class="fa-solid fa-truck-fast"></i> Fulfilled with Amazon Prime Delivery</li>
        </ul>

        <div class="quickview-actions">
          <button class="btn-amazon-buy" onclick="App.handleAmazonBuy('${id}', '${encodeURIComponent(product.amazonUrl)}', event)">
            <i class="fa-brands fa-amazon"></i> Buy Now on Amazon (₹${product.price})
          </button>
          
          <button class="btn-whatsapp-inquire" onclick="App.openWhatsAppInquiry('${id}', event)">
            <i class="fa-brands fa-whatsapp"></i> Inquire on WhatsApp (+91 9494241460)
          </button>
        </div>
      </div>
    `;

    modal.classList.add('show');
  },

  async openDrawer(type = 'favorites') {
    const backdrop = document.getElementById('savedDrawerBackdrop');
    const titleEl = document.getElementById('drawerTitle');
    const listEl = document.getElementById('drawerList');
    if (!backdrop || !listEl) return;

    if (!Auth.isAuthenticated()) {
      Auth.showToast(`Please sign in to view your ${type}.`, 'error');
      this.openAuthModal('login');
      return;
    }

    titleEl.textContent = type === 'favorites' ? 'My Favorite Bags' : 'My Saved Wishlist';
    listEl.innerHTML = `<p style="text-align:center; padding: 2rem;">Loading your saved items...</p>`;
    backdrop.classList.add('show');

    try {
      const user = await Auth.fetchCurrentUser();
      const items = type === 'favorites' ? user?.favorites : user?.wishlist;

      if (!items || items.length === 0) {
        listEl.innerHTML = `
          <div style="text-align: center; padding: 3rem 1rem; color: var(--color-charcoal-muted);">
            <i class="fa-regular ${type === 'favorites' ? 'fa-heart' : 'fa-bookmark'}" style="font-size: 2.5rem; margin-bottom: 1rem;"></i>
            <h4>No items saved yet</h4>
            <p style="font-size: 0.85rem; margin-top: 0.5rem;">Explore the Kshoni collection and tap the heart icon to save your favorite eco bags.</p>
          </div>
        `;
        return;
      }

      listEl.innerHTML = items.map(p => {
        const id = p._id || p.id;
        return `
          <div class="drawer-item">
            <img class="drawer-item-img" src="${p.imageUrl}" alt="${p.title}" />
            <div class="drawer-item-info">
              <h4 class="drawer-item-title">${p.title}</h4>
              <div class="drawer-item-price">₹${p.price}</div>
              <div class="drawer-item-actions">
                <button class="btn-amazon-buy" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;" 
                        onclick="App.handleAmazonBuy('${id}', '${encodeURIComponent(p.amazonUrl)}', event)">
                  <i class="fa-brands fa-amazon"></i> Buy
                </button>
                <button class="btn-demo-pill" style="color: #e74c3c; border-color: #e74c3c;"
                        onclick="${type === 'favorites' ? `App.toggleLike('${id}', event)` : `App.toggleWishlist('${id}', event)`}">
                  Remove
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    } catch (err) {
      listEl.innerHTML = `<p style="color:red; text-align:center;">Failed to load saved items.</p>`;
    }
  },

  closeDrawer() {
    const backdrop = document.getElementById('savedDrawerBackdrop');
    if (backdrop) backdrop.classList.remove('show');
  },

  openAuthModal(mode = 'login') {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    this.switchAuthMode(mode);
    modal.classList.add('show');
  },

  switchAuthMode(mode) {
    const submitBtn = document.getElementById('authSubmitBtn');
    const nameGroup = document.getElementById('nameGroup');
    const modalTitle = document.getElementById('authModalTitle');
    const tabs = document.querySelectorAll('.auth-tab');

    tabs.forEach(t => t.classList.toggle('active', t.dataset.mode === mode));

    if (mode === 'register') {
      if (nameGroup) nameGroup.style.display = 'block';
      if (modalTitle) modalTitle.textContent = 'Create Kshoni Account';
      if (submitBtn) submitBtn.textContent = 'Join Kshoni';
    } else {
      if (nameGroup) nameGroup.style.display = 'none';
      if (modalTitle) modalTitle.textContent = 'Welcome Back to Kshoni';
      if (submitBtn) submitBtn.textContent = 'Sign In';
    }
  },

  async handleAuthSubmit(e) {
    e.preventDefault();
    const activeTab = document.querySelector('.auth-tab.active');
    const mode = activeTab ? activeTab.dataset.mode : 'login';

    const name = document.getElementById('authName')?.value;
    const email = document.getElementById('authEmail')?.value;
    const password = document.getElementById('authPassword')?.value;

    try {
      if (mode === 'register') {
        await Auth.register(name, email, password);
        Auth.showToast(`Welcome to Kshoni, ${name}!`, 'success');
      } else {
        await Auth.login(email, password);
        Auth.showToast('Signed in successfully!', 'success');
      }

      this.closeAllModals();
      this.loadProducts(); // Refresh catalog to reflect user favorites
    } catch (err) {
      Auth.showToast(err.message, 'error');
    }
  },

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('show'));
    this.closeDrawer();
  }
};

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

window.App = App;
