# 🌿 Kshoni — React + Express Eco-Luxury E-Commerce Platform

> **"Wear Nature. Carry Purpose."**  
> Full-stack e-commerce platform for **Kshoni** (eco-friendly canvas and jute bags), powered by **React 19 + Vite + React Router** on the frontend and **Node.js + Express + MongoDB (Mongoose)** on the backend, hardened with `HttpOnly` JWT cookies, CSRF protection, RBAC, and input sanitization.

---

## 🚀 Architecture Overview

- **Frontend (`frontend/`)**: React 19 (JSX), Vite 6, React Router v7, Context API (`AuthContext`, `WishlistContext`, `CartContext`), custom hooks (`useAuth`, `useProducts`), centralized API service (`services/api.js`), and preserved Kshoni CSS design system (`style.css`, `product.css`, `admin.css`).
- **Backend (`backend/`)**: Node.js, Express.js REST API, Mongoose ODM (`User`, `Product`), embedded persistent JSON store fallback (`backend/data/db.json`), `helmet`, `cookie-parser`, `express-rate-limit`, `express-validator`, and double-submit CSRF protection.
- **Integrations**:
  - **Amazon Affiliate / Direct Buy**: Opens external Amazon product URLs in a new tab while tracking redirection clicks via `POST /api/products/:id/track-click`.
  - **WhatsApp Click-to-Chat**: Floating support button and per-product inquiry links targeting `+91 9494241460`.
  - **Shopping Bag (Cart)**: Client-persisted cart with quantity controls, subtotal/total calculation, and clear notice that direct payment/checkout integration is pending.

---

## 📁 Project Structure

```text
kshoni-ecommerce/
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   └── embeddedStore.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── productController.js
│   │   └── userController.js
│   ├── data/
│   │   └── db.json
│   ├── middleware/
│   │   ├── auth.js
│   │   └── security.js
│   ├── models/
│   │   ├── Product.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── productRoutes.js
│   │   └── userRoutes.js
│   ├── utils/
│   │   └── seeder.js
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── test_http.js
│   └── test_server.js
├── frontend/
│   ├── public/images/
│   ├── src/
│   │   ├── assets/css/
│   │   │   ├── admin.css
│   │   │   ├── product.css
│   │   │   └── style.css
│   │   ├── assets/images/
│   │   ├── components/
│   │   │   ├── CategoryFilter.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── Loading.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProductCard.jsx
│   │   │   ├── ProductGrid.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── SearchBar.jsx
│   │   │   ├── SortProducts.jsx
│   │   │   └── Toast.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   ├── CartContext.jsx
│   │   │   └── WishlistContext.jsx
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   └── useProducts.js
│   │   ├── pages/
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── Home.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── NotFound.jsx
│   │   │   ├── Register.jsx
│   │   │   └── Unauthorized.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   ├── authService.js
│   │   │   └── productService.js
│   │   ├── utils/helpers.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── package.json
└── README.md
```

---

## 🛠️ Running & Testing

### Development Mode (Two Terminals)
1. Start the Express API server (`http://localhost:5000`):
   ```bash
   npm start
   ```
2. Start the Vite React dev server (`http://localhost:5173`, proxying `/api` to `:5000`):
   ```bash
   npm run dev:frontend
   ```

### Production Mode (Single Express Server)
```bash
npm run build:frontend
npm start
```
Then open `http://localhost:5000` (and `http://localhost:5000/admin` for the protected Admin Dashboard).

### Run Full-Stack Automated QA Tests
```bash
npm test
```
