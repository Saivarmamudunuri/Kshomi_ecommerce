# 🌿 Kshoni — Eco-Luxury Canvas & Jute Bags E-Commerce Platform

> **"Wear Nature. Carry Purpose."**  
> A modern, highly interactive, production-ready full-stack web application designed for **Kshoni**, an artisanal eco-friendly tote and canvas bag brand. Built with Role-Based Access Control (RBAC), direct WhatsApp Click-to-Chat integration, background Amazon affiliate click tracking, interactive MongoDB-synced favorites, and an administrative control panel with real-time sales & engagement analytics.

---

## 🚀 Key Highlights & Architecture

- **Backend**: Node.js & Express.js RESTful API architecture.
- **Database**: MongoDB with official **Mongoose ORM** schemas (`User` and `Product`), featuring a resilient persistence engine that guarantees seamless offline/local compatibility while automatically connecting to MongoDB when available.
- **Authentication & RBAC**: Stateless JSON Web Tokens (JWT) with bcrypt password hashing separating regular **Customers** from **Administrators** with role-guarded route middleware.
- **External Integrations**:
  - **Amazon Affiliate / Direct Purchase Redirection**: Prominent CTA buttons open official product listings in a new tab while firing background tracking calls (`POST /api/products/:id/track-click`) to increment `salesCount`.
  - **WhatsApp Direct Support**: Floating Action Button (FAB) with animated pulse effect linking directly to `https://wa.me/919494241460?text=Hi%20Kshoni%20Team...`, alongside per-product inquiry buttons that pre-populate product title and pricing in chat.
- **Frontend UI/UX**:
  - Eco-luxury aesthetic with Deep Forest Green (`#2C4A3E`), Eco Canvas Beige (`#F7F4EF`), Terracotta (`#D35400`), and Warm Charcoal (`#2C3E50`).
  - 3D card elevation tilt (`translateY(-8px) scale(1.02)`), expanding accent highlight bars, heart particle burst micro-animations, and GSAP smooth entry transitions.
  - Zero heavy external frontend frameworks — 100% vanilla ES6+ and modern CSS Variables for maximum performance.

---

## 🔑 Demo Accounts & Instant Access

For quick evaluation, pre-configured accounts are seeded automatically on first run:

| Role | Email | Password | Privileges |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@kshoni.com` | `admin123` | Full access to `/admin` dashboard, product CRUD, sales leaderboard, user management. |
| **Customer** | `priya@example.com` | `user123` | Browse catalog, toggle favorites, save to wishlist, click Amazon redirection, WhatsApp support. |

> 💡 *Note: The storefront top banner includes **1-Click Demo Buttons** to instantly sign in as either Customer or Admin without typing credentials!*

---

## 📁 Project Structure

```text
kshoni-ecommerce/
├── backend/
│   ├── config/
│   │   ├── db.js                 # MongoDB connection & engine status manager
│   │   └── embeddedStore.js      # Resilient JSON persistent fallback engine
│   ├── controllers/
│   │   ├── authController.js     # Register, login, current profile, profile updates
│   │   ├── productController.js  # Catalog search, filter, sort, CRUD, Amazon track-click, favorites
│   │   └── userController.js     # Admin analytics, user directory, activity viewer, role toggle
│   ├── data/
│   │   └── db.json               # Embedded persistent store data
│   ├── middleware/
│   │   └── auth.js               # JWT verification, isAdmin role guard, optionalAuth
│   ├── models/
│   │   ├── Product.js            # Mongoose Product Schema & validation
│   │   └── User.js               # Mongoose User Schema, bcrypt hooks & methods
│   ├── routes/
│   │   ├── authRoutes.js         # /api/auth routes
│   │   ├── productRoutes.js      # /api/products routes
│   │   └── userRoutes.js         # /api/admin routes (RBAC protected)
│   ├── utils/
│   │   └── seeder.js             # Realistic 12-bag seed data with spiritual & botanical prints
│   ├── .env                      # Backend environment configuration
│   ├── .env.example              # Environment variables template
│   ├── package.json              # Backend dependencies and npm scripts
│   ├── server.js                 # Express application bootstrapper (serves ../frontend)
│   ├── test_http.js              # Comprehensive automated HTTP test suite
│   └── test_server.js            # Database & model test suite
├── frontend/
│   ├── css/
│   │   ├── admin.css             # Admin dashboard, metric cards, leaderboard styling
│   │   └── style.css             # Storefront eco-luxury design system & 3D animations
│   ├── images/                   # Static image assets
│   ├── js/
│   │   ├── admin.js              # Admin dashboard controller (CRUD, charts, user table)
│   │   ├── app.js                # Storefront catalog, live search, favorites, Amazon tracking
│   │   └── auth.js               # Session token management, demo login, toast notifications
│   ├── admin.html                # Admin Control Panel interface
│   └── index.html                # Main Kshoni Storefront
├── package.json                  # Root wrapper scripts delegating to backend/
└── README.md
```

---

## 🛠️ Installation & Quickstart

### 1. Prerequisites
- **Node.js** v18+ (tested on Node v22.19.0)
- **MongoDB** (Optional: the app automatically connects to local MongoDB or MongoDB Atlas if `MONGODB_URI` is specified in `.env`; if MongoDB is not running, it runs seamlessly in embedded persistent mode without crashing).

### 2. Install Dependencies
```bash
cd C:\Users\saiva\.gemini\antigravity\scratch\kshoni-ecommerce\backend
npm install
```

### 3. Environment Variables
Check or customize `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/kshoni
JWT_SECRET=kshoni_eco_luxury_super_secret_jwt_key_2026_secure
JWT_EXPIRE=30d
WHATSAPP_PHONE=919494241460
```

### 4. Start the Application
```bash
npm start
```
The server will boot and display:
```
=================================================
  🌿 KSHONI ECO-LUXURY E-COMMERCE SERVER RUNNING
  Port:      http://localhost:5000
  Admin UI:  http://localhost:5000/admin
  Database:  MongoDB (Mongoose) / Embedded Store
=================================================
```

### 5. Run the Automated Test Suite
```bash
npm test
```
Executes 11 full integration tests verifying HTTP endpoints, authentication, role guards, click tracking, and frontend routing.

---

## 📡 API Reference Overview

### Public & Customer Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/status` | System health check and database engine status |
| `POST` | `/api/auth/register` | Register new customer account (`name`, `email`, `password`) |
| `POST` | `/api/auth/login` | Authenticate customer/admin & receive JWT token |
| `GET` | `/api/auth/me` | Fetch logged-in user profile with populated favorites & wishlist |
| `GET` | `/api/products` | Retrieve catalog with query params (`category`, `search`, `sort`) |
| `GET` | `/api/products/:id` | Retrieve single bag details |
| `POST` | `/api/products/:id/track-click` | Increment Amazon purchase redirection `salesCount` |
| `POST` | `/api/products/:id/like` | Toggle favorite bag (syncs with user and product `likesCount`) |
| `POST` | `/api/products/:id/wishlist` | Toggle wishlist item |

### Administrator Endpoints (`role: 'admin'`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/analytics` | Get metric cards, sales leaderboard, most liked ranking, category stats |
| `GET` | `/api/admin/users` | Searchable directory of all registered customers and roles |
| `GET` | `/api/admin/users/:id/activity` | Detailed summary of user's favorited bags and saved wishlist |
| `PATCH`| `/api/admin/users/:id/role` | Promote or demote user between `'user'` and `'admin'` |
| `POST` | `/api/products` | Create a new tote bag (Title, Category, Price, Image, Amazon URL, etc.) |
| `PUT` | `/api/products/:id` | Update product details, image print, pricing, or Amazon link |
| `DELETE`| `/api/products/:id` | Remove product from inventory |

---

## 🎨 Creative UI/UX Highlights

1. **Parallax Hero with Storytelling**: "Wear Nature. Carry Purpose." with floating eco stats counter and organic background gradient layers.
2. **Interactive Bag Catalog**: Filter by `Hand Bags`, `Carry Bags`, `Lunch Bags`, and `Large Carry Bags` with instant text search and sorting by popularity or price.
3. **Optimistic Favorites & Heart Particles**: Tap any heart icon to instantly spawn floating particle hearts with backend MongoDB synchronization.
4. **Slide-Out Saved Bags Drawer**: View all favorited or wishlisted bags anytime from the navbar without leaving the page.
5. **WhatsApp Floating Pulse**: Continuous CSS keyframe wave effect inviting inquiries directly to `+91 9494241460`.
6. **Amazon Buy Now Redirection**: Zero-lag dual action — immediately opens product page in a new tab while logging redirection conversions in the database.
7. **Admin Sales Leaderboard**: Real-time progress bars ranking bags with the highest Amazon conversions.
