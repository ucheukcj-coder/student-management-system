# Student Management System

A responsive student administration dashboard built with HTML, CSS, vanilla JavaScript, Express, and MongoDB Atlas via Mongoose.

## Features

- Dashboard with total enrollment, active students, new registrations this month, and department summaries.
- Student registration and editing with server-side and browser-side validation.
- Student directory with search, department/course/status/year filters, sorting, and server-side pagination.
- Student deletion with a confirmation prompt.
- Responsive layouts, keyboard-accessible controls, and Font Awesome icons.
- API request size limits, strict field allowlists, safe search expressions, security headers, and database credentials supplied through environment variables.

## Requirements

- Node.js 18 or newer
- MongoDB Atlas cluster (or a local MongoDB instance for development)

## Setup

1. Install packages:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set `MONGODB_URI` to your MongoDB connection string. Never commit `.env` or share database credentials.
3. In Atlas, create a database user and allow the development machine's IP address in Network Access. Use a least-privilege database user.
4. Start the development server:

   ```sh
   npm run dev
   ```

   Or use `npm start` for a normal start. Open `http://localhost:3000`.

The web server remains available if MongoDB is temporarily unreachable, but student API requests return HTTP 503 until the database connects. After correcting Atlas access or credentials, restart the server. `.env.example` is only a template and is not a usable connection string.
Use the Express URL for the working app; a static Live Server preview can display the frontend but does not provide or proxy the `/api` endpoints.

## Student fields

Each record contains a unique student ID, name, email, phone, department, course, year of study (1–8), and enrollment status (`Active`, `On Leave`, or `Graduated`). Email addresses and student IDs must be unique.

## API

All endpoints are same-origin under `/api/students`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/students/stats` | Dashboard totals, department counts, and recent students |
| `GET` | `/api/students` | Search/filter/sort/paginate student records |
| `POST` | `/api/students` | Register a student |
| `PUT` | `/api/students/:id` | Update a student |
| `DELETE` | `/api/students/:id` | Delete a student |

List query parameters include `search`, `department`, `course`, `status`, `year`, `page`, `limit` (maximum 100), `sortBy`, and `sortOrder`. Responses include `students` and pagination metadata. Invalid student payloads return HTTP 400 with field errors; duplicate IDs or emails return HTTP 409.

## Security and deployment notes

This internship demonstration is a single-origin, single-admin interface and does not include user authentication or authorization. Do not expose it publicly or use it for real student data without adding an authentication/authorization layer, HTTPS, production-grade rate limiting, audit logging, backups, and appropriate privacy controls. Keep the Atlas URI in a secret manager or protected environment variable in production.

## Tests

Run the input-validation tests with:

```sh
npm test
```
"# student-management-system" 
