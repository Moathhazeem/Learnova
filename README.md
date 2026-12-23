# Learnova — E-Learning Platform (MERN MVP)

Full-stack e-learning platform built with **React 19 + Vite**, **React Router**, **Axios**, **Node.js / Express 5**, **MongoDB / Mongoose 9**, **JWT**, and **bcryptjs**.

## Features

- **Unified Home (`/`)**: Authenticated learning dashboard (Continue Learning, progress, categories, AI recommendations) & unauthenticated landing page (hero + popular courses).
- **Public Pages**: `/explore`, `/courses/:courseId`, `/instructors/:instructorId`, `/Teacher`, `/about`, `/contact` (saves to MongoDB), `/faq` (8 categories, merged with MongoDB FAQs).
- **Authentication & Recovery**: `/login`, `/register`, `/forgot-password`, Check Email, 6-digit OTP verification, Create New Password (SHA-256 hashed OTPs, 10-min expiry, single-use, brute-force lockout, rate limiting), optional Google/Facebook OAuth.
- **Student Experience**: `/my-learning` (enrollment stats, streak, calendar, tabs), `/saved-courses` (MongoDB wishlist + filters), `/learn/:courseId/:lessonId` (video player with speed/fullscreen/autoplay, unavailable-video state, reading, resources, assignment uploads, private notes CRUD, Q&A).
- **Instructor Portal (`role: instructor`)**:
  - `/teacher/dashboard` — MongoDB-derived analytics, year/course filters, 5 charts & top courses table.
  - `/teacher/courses` — create/edit/delete/publish/unpublish courses + full Curriculum Builder.
  - `/teacher/students` — student activity, lecture completion, active/inactive filters, direct messaging.
  - `/teacher/assignments` — assignment CRUD, submission review, authorized file download, grading & feedback.
  - `/teacher/messages` — shared REST messaging with 10s polling, read/unread & role filters.
- **Cart & Demo Checkout (`/checkout`)**: MongoDB `Cart`, coupon validation (`LEARN10`, `LEARNOVA20`, `WELCOME5`), subtotal/discount/tax/total, payment adapter (demo mode, no card storage), `Order` creation, duplicate-safe enrollment, purchase history.
- **Communication Center (`/communication`)**: Notifications tab (preferences-aware, search, filter, mark read/all read, delete) + shared Messages tab.
- **Account Settings (`/settings/*`)**: Unified tabbed layout for **Profile**, **Security** (change password + demo 6-digit phone verification), **Preferences** (EN/AR RTL/LTR, Light/Dark/System theme, autoplay, timezone), **Privacy** (visibility, JSON data export, confirmed account deletion), **Notification**, and **Payment** (order history).

## Installation & Configuration

### 1. Install Dependencies
```bash
npm install
cd server && npm install
```

### 2. Configure Environment Variables
- Copy `.env.example` to `.env` (frontend).
- Copy `server/.env.example` to `server/.env` (backend) and set `MONGO_URI` and `JWT_SECRET`.

### 3. Seed MongoDB (Development, Idempotent)
```bash
cd server
npm run seed
```

### Development Demo Accounts (seeded)
| Role | Email | Default Password (override via env) |
|------|-------|-------------------------------------|
| Student | `student@learnova.dev` | `SEED_STUDENT_PASSWORD` (`Student@123`) |
| Instructor | `instructor@learnova.dev` | `SEED_INSTRUCTOR_PASSWORD` (`Instructor@123`) |

### 4. Start Backend & Frontend
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev
```

## Production Build
```bash
npm run build
```

## Main Workflow Testing Checklist
1. Register or sign in as Student (`student@learnova.dev`) → verify `/` dashboard loads enrolled courses.
2. Open `/explore`, filter by category/level/price/duration, click a course → `/courses/:courseId`.
3. Add a review & nested reply, save to wishlist (`/saved-courses`), add to cart → `/checkout` with coupon `LEARN10`.
4. Complete demo checkout → verify `Order` in `/settings/payment` and enrollment in `/my-learning`.
5. Open `/learn/:courseId/:lessonId` → mark lesson complete, create/edit/delete a private note, post a Q&A question, submit an assignment file.
6. Sign in as Instructor (`instructor@learnova.dev`) → verify `/teacher/dashboard`, `/teacher/courses`, `/teacher/students`, `/teacher/assignments` (grade submission + download file), and `/teacher/messages`.
7. Verify a Student visiting `/teacher/dashboard` receives the **Access Denied** guard screen.
8. Test `/forgot-password` → dev OTP logged in backend console → verify → reset password → verify old OTP cannot be reused.
9. Test `/settings/profile`, `/settings/preferences` (Arabic RTL / Dark mode), `/settings/privacy` (JSON export), and `/settings/notifications`.

## Security Notes
- Never commit `.env` files or real credentials.
- Checkout runs in **demo mode**; no card numbers or CVVs are accepted or stored.
- In production, replace in-memory rate-limiting with Redis, move assignment uploads out of static `/uploads`, and configure `N8N_RESET_WEBHOOK_URL` or SMTP for OTP emails.
