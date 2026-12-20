# Authentication System

A secure user authentication system with registration, login, protected pages, and logout. Passwords are hashed with bcrypt, sessions use JWT stored in an **HttpOnly cookie**, and logout **revokes** the token on the server. Built as part of the **WeIntern Full Stack Development Internship (Week 2, Task 3)**.

**Stack:** Node.js, Express (ES Modules), MongoDB with Mongoose, bcryptjs, jsonwebtoken, plain HTML/CSS/JavaScript frontend

---

## Features

- **Register** with username, email, and password (strong-password rules, live checklist in the form)
- **Login** that validates credentials against the database
- **Password hashing** with bcrypt (cost factor 12, automatic salt)
- **Session management** with a JWT in an HttpOnly, SameSite=Strict cookie
- **Protected routes:** the dashboard page and the `/api/auth/me` endpoint require a valid session
- **Logout that invalidates the session:** the token's unique id is stored in a revoke list, so a copied token stops working
- Clear error messages for invalid input and invalid credentials
- Rate limiting on register and login, secure HTTP headers, and input sanitization

---

## Project Structure

```
auth-system/
├── auth/                          # Separate authentication module
│   ├── auth.config.js             # Cookie name and shared cookie options
│   ├── auth.controller.js         # register, login, getMe, logout
│   ├── auth.middleware.js         # protect (API) and protectPage (pages)
│   ├── auth.routes.js             # Route definitions and rate limiters
│   ├── auth.validation.js         # Input validation and sanitization
│   ├── revokedToken.model.js      # Revoked (logged-out) tokens, auto-deleted by a TTL index
│   └── user.model.js              # User schema with password hashing
├── config/
│   └── db.js                      # MongoDB connection
├── public/                        # Public frontend files
│   ├── css/style.css
│   ├── js/
│   │   ├── auth-utils.js          # Shared helpers
│   │   ├── dashboard.js
│   │   ├── login.js
│   │   └── register.js
│   ├── index.html                 # Redirects to the login page
│   ├── login.html
│   └── register.html
├── views/
│   └── dashboard.html             # Protected page (served only after the login check)
├── postman/
│   └── AuthAPI.postman_collection.json
├── screenshots/
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── README.md
```

`views/dashboard.html` is deliberately outside `public/`. Files in `public/` are served to everyone, while the dashboard is only sent by a route that checks the login first.

---

## Prerequisites

- [Node.js](https://nodejs.org) v18 or higher
- A MongoDB database: [MongoDB Atlas](https://www.mongodb.com/atlas) (free cluster) or a local MongoDB
- [Postman](https://www.postman.com/downloads) (optional, for API testing)

---

## Setup and Run

### 1. Clone and install

```bash
git clone https://github.com/pragatiAgrawalTech8/week2_Authentication-System.git
cd auth-system
npm install
```

### 2. Create the `.env` file

Copy `.env.example` to `.env` and fill in the values:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/auth_db?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_string
JWT_EXPIRES_IN=1h
```

| Variable | Description |
|----------|-------------|
| `PORT` | Port for the server (default 5000) |
| `MONGO_URI` | MongoDB connection string. Keep `auth_db` as the database name. The database is created automatically on the first registration. |
| `JWT_SECRET` | Secret used to sign tokens. Must be at least 32 characters, otherwise the server refuses to start. |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1h` or `30m` |

Generate a strong secret with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

> Never commit `.env`. It is listed in `.gitignore`.

### 3. Start the server

```bash
npm run dev      # development (auto-restart with nodemon)
# or
npm start
```

You should see:

```
Server running on http://localhost:5000
MongoDB connected
```

### 4. Open the app

Open **`http://localhost:5000`** in the browser.

> Always use this address. The frontend and the API must share one origin for the HttpOnly cookie to work. Do not open the pages with VS Code Live Server (port 5500) or by double-clicking the files.

| Page | URL | Access |
|------|-----|--------|
| Register | `/register.html` | Public |
| Login | `/login.html` | Public |
| Dashboard | `/dashboard` | **Protected** (redirects to login if not signed in) |

---

## Authentication Flow

```
REGISTER   form -> validate -> bcrypt hash -> save user -> 201

LOGIN      form -> validate -> find user -> bcrypt.compare
                -> create JWT (sub, jti, exp) -> Set-Cookie: token (HttpOnly) -> 200

PROTECTED  request + cookie -> verify signature and expiry
                -> check the revoke list -> check the user still exists
                -> allow, or answer 401 / redirect to login

LOGOUT     read token -> save its jti in the revoke list
                -> clear the cookie -> 200
```

---

## API Documentation

**Base URL:** `http://localhost:5000/api`

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | No | Server and database status |
| POST | `/auth/register` | No | Create an account |
| POST | `/auth/login` | No | Log in and receive the session cookie |
| GET | `/auth/me` | **Yes** | Current user and session expiry |
| POST | `/auth/logout` | No | End the session and revoke the token |

### POST `/auth/register`

**Request**

```json
{
  "username": "pragati_01",
  "email": "pragati@example.com",
  "password": "Secure123"
}
```

**201 Created**

```json
{
  "message": "Registration successful",
  "user": { "id": "6b23...", "username": "pragati_01", "email": "pragati@example.com" }
}
```

**400 Bad Request** (one message per invalid field)

```json
{
  "message": "Validation failed",
  "errors": {
    "email": "Please enter a valid email address.",
    "password": "Password must contain an uppercase letter."
  }
}
```

**409 Conflict** (email or username already used)

```json
{
  "message": "Registration failed",
  "errors": { "email": "An account with this email already exists." }
}
```

### POST `/auth/login`

**Request**

```json
{ "email": "pragati@example.com", "password": "Secure123" }
```

**200 OK** and a `Set-Cookie` header:

```
Set-Cookie: token=<jwt>; Max-Age=3600; Path=/; HttpOnly; SameSite=Strict
```

```json
{
  "message": "Login successful",
  "user": { "id": "6b23...", "username": "pragati_01", "email": "pragati@example.com" }
}
```

The token is only in the cookie, never in the response body.

**401 Unauthorized** (same message for a wrong password and for an unknown email)

```json
{ "message": "Invalid email or password." }
```

**400 Bad Request** when a field is missing or is not a string (for example a NoSQL injection attempt).

### GET `/auth/me` (protected)

**200 OK**

```json
{
  "user": {
    "id": "6b23...",
    "username": "pragati_01",
    "email": "pragati@example.com",
    "createdAt": "2026-12-20T09:00:00.000Z"
  },
  "session": { "expiresAt": "2026-12-20T10:00:00.000Z" }
}
```

**401 Unauthorized**

| Message | Cause |
|---------|-------|
| `Not authenticated. Please log in.` | No cookie |
| `Invalid token. Please log in again.` | Tampered or malformed token |
| `Session expired. Please log in again.` | Token lifetime is over |
| `Session has ended. Please log in again.` | Token was revoked by logout |
| `Account no longer exists.` | The user was deleted |

### POST `/auth/logout`

**200 OK**

```json
{ "message": "Logged out successfully" }
```

Logout always succeeds, even with an invalid or missing token (such a token cannot be used anyway). If the revoke step fails on the server, an error is returned instead of a false success.

### Other status codes

| Status | When |
|--------|------|
| 400 | Broken JSON body (`Invalid JSON in request body`) |
| 404 | Unknown route (`Route not found`) |
| 413 | Request body larger than 10 KB |
| 429 | Too many attempts (rate limit) |
| 500 | Unexpected server error (`Internal server error`, details only in the server log) |

---

## Validation Rules

Validation runs in the browser (instant feedback) and again on the server (the real protection).

| Field | Rule |
|-------|------|
| Username | 3 to 20 characters: letters, numbers, underscores. Stored in lowercase. |
| Email | Valid email format, up to 254 characters. Stored in lowercase. |
| Password | 8 to 64 characters, at least one lowercase letter, one uppercase letter, and one number |

Login checks only that both fields are present strings. Password rules are not revealed on login.

---

## Database

**Database:** `auth_db`

**`users` collection**

| Field | Type | Notes |
|-------|------|-------|
| `_id` | ObjectId | Automatic |
| `username` | String | Unique, lowercase |
| `email` | String | Unique, lowercase |
| `password` | String | bcrypt hash, `select: false` (never returned by queries unless requested) |
| `createdAt`, `updatedAt` | Date | Automatic |

**`revokedtokens` collection**

| Field | Type | Notes |
|-------|------|-------|
| `jti` | String | Unique id of a logged-out token |
| `expiresAt` | Date | A TTL index deletes the record automatically once the token would have expired |

---

## Security Notes

| Area | What is done |
|------|--------------|
| **Password storage** | bcrypt with cost factor 12 and a unique salt per password. Plain passwords are never stored or logged. The hash is excluded from queries by default (`select: false`) and never sent in a response. |
| **Hashing location** | A Mongoose `pre('save')` hook hashes the password, so it cannot be forgotten in a controller. |
| **Token storage** | JWT in an **HttpOnly** cookie, so JavaScript cannot read it. This protects the token from theft through XSS. The frontend never touches the token. |
| **CSRF** | `SameSite=Strict` cookie, and logout uses `POST`. |
| **HTTPS** | The cookie gets the `Secure` flag when `NODE_ENV=production`. |
| **JWT handling** | Signed with HS256 and verified with a fixed algorithm list (blocks `alg: none` tricks). Tokens carry only `sub`, `jti`, `iat`, `exp`. |
| **Real logout** | The token's `jti` goes into a revoke list that is checked on every protected request. A copied token stops working after logout. |
| **Protected routes** | The `protect` middleware (API) and `protectPage` middleware (pages) check: token present, signature and expiry valid, token not revoked, user still exists. Protected responses use `Cache-Control: no-store`. |
| **User enumeration** | Login returns one generic message for a wrong email and a wrong password. A dummy bcrypt comparison keeps the response time similar. |
| **NoSQL injection** | Every input must be a string (`typeof` check), so objects such as `{"$gt": ""}` are rejected. |
| **Mass assignment** | Only the expected fields are read from the request body. Extra fields such as `role` are ignored. |
| **Duplicate accounts** | Enforced by unique indexes, which is safe even when two requests arrive at the same time. |
| **Brute force** | Login: 10 failed attempts per 15 minutes per IP. Register: 20 requests per 15 minutes per IP. |
| **HTTP headers** | `helmet` adds security headers, including a Content Security Policy (so all JavaScript lives in separate files). |
| **Request size** | JSON bodies are limited to 10 KB. |
| **XSS** | Server data is written to the page with `textContent`, never `innerHTML`. |
| **Secrets** | `JWT_SECRET` and database credentials live in `.env` (not in Git). The server will not start with a missing or short secret. |
| **Error leakage** | Unexpected errors are logged on the server only. The client gets a generic message. |

### Known limitations

- The rate limiter keeps counters in memory, so they reset when the server restarts and are not shared between several server instances (a shared store such as Redis would be needed in that case).
- No email verification, password reset, or account lockout.
- There is no refresh token: after the token expires (1 hour by default) the user logs in again.
- Behind a reverse proxy, `app.set('trust proxy', ...)` must be configured so rate limiting sees the real client IP.
- For deployment: set `NODE_ENV=production` and serve the site over HTTPS.

---

## API Testing with Postman

Import `postman/AuthAPI.postman_collection.json` (Postman > Import).

1. Start the backend.
2. Delete any old `localhost` cookie (Cookies > localhost > Delete), so "Me (before login)" starts clean.
3. Right-click the collection > **Run collection** > **Run**.

The collection has 26 requests with automatic tests:

- **Main flow:** health check, me (401), register (201), duplicate email/username (409), login with an HttpOnly cookie (200), me (200), logout (200), me (401), and reuse of the **old token after logout (401, revoked)**
- **Validation and error cases:** empty body, weak passwords, invalid username/email, NoSQL injection, broken JSON, wrong password, unknown email (same message), tampered token, logout without login, unknown route

> One full run uses 8 register requests and 5 failed logins. Because of the rate limits, run it at most twice in a row. If you get `429`, restart the server (type `rs` in the nodemon terminal).

---

## Manual Test Checklist

| # | Test | Expected result |
|---|------|-----------------|
| 1 | Open `/dashboard` while logged out | Redirect to the login page |
| 2 | Open `/dashboard.html` | `Route not found` (the file is not public) |
| 3 | Register with empty fields | Errors under every field |
| 4 | Type a password | Checklist items turn green |
| 5 | Confirm password that does not match | "Passwords do not match." |
| 6 | Register with valid data | Redirect to login with a success message |
| 7 | Register again with the same email | "An account with this email already exists." |
| 8 | Log in with a wrong password | "Invalid email or password." |
| 9 | Log in with an unknown email | The same message |
| 10 | Log in correctly | Dashboard with your details |
| 11 | DevTools > Application > Cookies | `token` has **HttpOnly** |
| 12 | Console: `document.cookie` | The token is not visible |
| 13 | Open `/login.html` while logged in | Redirect to the dashboard |
| 14 | Click Log Out | Login page with "You have been logged out." |
| 15 | Press the Back button | The dashboard is not shown |
| 16 | Reuse an old token after logout (Postman) | `401 Session has ended` |
| 17 | Set `JWT_EXPIRES_IN=30s`, log in, wait | Automatic redirect with "session has expired" |
| 18 | 11 wrong passwords in a row | `429 Too many login attempts` |
| 19 | Atlas > `auth_db.users` | `password` starts with `$2a$12$` (a hash) |

---

## Screenshots

| Area | Screenshot |
|------|------------|
| Register form with validation errors | `screenshots/auth-login-failed-message.png` |
| Register page with the password checklist | `screenshots/login-redirect-to-dashboard.png.png` |
| Login with a wrong password | `screenshots/auth-login-failed-message.png` |
| Dashboard after login | `screenshots/protected-dashboard-success.png` |
| Logged-out message | `screenshots/logout-success-session-revoked.png` |
| Mobile view | `screenshots/mobileView.png` |

| Me before login (401) and after login (200) | `screenshots/login-api-success-200.png` |
| Me after logout (401) | `screenshots/auth-logout-api-success-200.png` |
| Revoked token rejected (401) | `screenshots/postman/06-revoked-token-rejected-401.png` |

| Hashed password in the database | `screenshots/database/mongodb-auth-users-collection.png` |
| Revoked token record | `screenshots/database/15-atlas-revoked-token.png` |
| Postman collection run (all tests passed) | `screenshots/auth-me-api-success-200.png` |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `EADDRINUSE ... :5000` | Another server (for example the Task 2 backend) is using the port. Stop it, or set another `PORT` in `.env`. |
| `JWT_SECRET is missing or too short` | Add a random string of 32+ characters to `.env`. |
| `MongoDB connection failed: bad auth` | The password in `MONGO_URI` is wrong. |
| `ENOTFOUND ... mongodb.net` | DNS or network problem. Disconnect any VPN, try another network, or switch to Google DNS (8.8.8.8). |
| Timeout when connecting | Add your IP in Atlas > Network Access. |
| Form shows `405 Method Not Allowed` | The page was opened with Live Server. Use `http://localhost:5000`. |
| Logged in, but sent back to the login page | The cookie is not stored. Use `http://localhost:5000` (not `127.0.0.1:5500`) and check Cookies in DevTools. |
| `Cannot use import statement outside a module` | `package.json` needs `"type": "module"`. |
| `429 Too many ...` | Rate limit reached. Wait 15 minutes or restart the server. |

---

## Author

**Your Name**
Full Stack Development Intern, WeIntern Pvt Ltd
GitHub: [pragatiAgrawalTech8](https://github.com/pragatiAgrawalTech8/week2_Authentication-System)