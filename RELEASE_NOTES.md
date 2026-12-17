# Ma Lumière Backend - Hosting Guide

## Issue with Vercel Serverless Functions
Vercel's automatic Node.js detection conflicts with the `backend/` directory structure, causing `FUNCTION_INVOCATION_FAILED` errors. The platform detects `backend/src/server.js` as the default entry point, overriding the serverless function configuration.

## Recommended Solution: Traditional Node.js Hosting

Host your backend on a traditional Node.js hosting platform that fully supports always-running Node.js servers.

### Option 1: Render.com (Free tier available)
1. Create account at render.com
2. New Web Service → Connect GitHub repository
3. Build Command: `npm install`
4. Start Command: `node backend/src/server.js`
5. Environment variables will be set in the dashboard

### Option 2: Railway.app
1. Create account at railway.app
2. New Project → Deploy from GitHub
3. Set start command: `node backend/src/server.js`
4. Add environment variables in dashboard

### Option 3: Your existing XAMPP server
Since you already have XAMPP installed, you can run the backend locally:
```bash
cd C:\xampp\htdocs\malumere\backend
npm install
npm start
```
Then update your frontend API calls to point to `http://localhost:8787` or your server's IP.

### Option 4: Heroku
1. Create account at heroku.com
2. New Heroku App
3. Set buildpack: `heroku/nodejs`
4. Create `Procfile` with: `web: node backend/src/server.js`
5. Set environment variables in Heroku Dashboard

## Environment Variables Setup

For any of the above hosts, set these environment variables:

```
DB_HOST=your-mysql-host
DB_PORT=3306
DB_USER=your-db-user
DB_PASSWORD=your-db-password
DB_NAME=your-database-name

ML_PORTAL_SECRET=your-portal-secret
ML_NONCE_SECRET=your-nonce-secret

RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXXXXXXXXXXXX
RAZORPAY_KEY_SECRET=your-razorpay-secret
RAZORPAY_MODE=test

ADMIN_USER=admin
ADMIN_PASSWORD=your-admin-password

SMTP_HOST=smtp.your-email-provider.com
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
SMTP_FROM=noreply@yourdomain.com

ML_FRONTEND_URL=https://your-frontend.vercel.app or http://your-server-ip:3000

GMT_OFFSET=5.5  # Your timezone offset in hours
```

## Frontend-Backend Integration

Once your backend is hosted, update your frontend API base URL:

```javascript
// Example: updating API calls
const API_BASE = 'https://your-backend-host.com';  // or http://localhost:8787

// Config endpoint
fetch(`${API_BASE}/wp-json/ml-frontend/v1/config`)

// Appointment booking
fetch(`${API_BASE}/wp-json/ml-clinic/v1/appointments/availability`, { method: 'GET' })

// Payment integration
fetch(`${API_BASE}/wp-json/ml-clinic/v1/appointments/book/payment-order`, { method: 'POST' })
```

## Vercel Frontend Only
Your frontend can remain on Vercel (`malumere.vercel.app`) and simply point to your Node.js backend hostname. The frontend Vue/React app doesn't need to be on the same host as the backend.

## Backend Files Structure
Your current backend structure is fine for traditional hosting:
- `backend/src/server.js` - Main entry point
- `backend/package.json` - Dependencies
- `backend/src/env.js` - Environment configuration
- All service files under `backend/src/services/`

The backend uses standard Node.js `http.createServer()` which works on any Node.js hosting platform.

## Migration Checklist
□ Choose hosting provider (Render recommended for free tier)  
□ Set up MySQL database access (ensure remote connections allowed)  
□ Add all environment variables to host dashboard  
□ Test backend: `curl http://your-host.com/wp-json/ml-frontend/v1/config`  
□ Update frontend API base URL  
□ Test all critical functions: config, bookings, portal, payments  
□ Set up SSL/HTTPS if required  

## Need Help?
If you encounter issues setting up on a specific hosting platform, let me know which one and I can provide platform-specific configuration steps.