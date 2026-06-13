# Prashant Opticals

A premium MERN stack application for reserving eyewear and booking appointments.

## Getting Started

### Prerequisites

- Node.js installed
- MongoDB installed and running locally

### 1. Setup Backend

```bash
cd backend
npm install
```

### 2. Setup Frontend

```bash
cd frontend
npm install
```

### 3. Seed Database (Optional but Recommended)

To populate the store with sample products:

```bash
node backend/seeder.js
```

### 4. Run the Application

**Backend Server** (Runs on http://localhost:5000)

```bash
# From root directory
npm run dev
# OR from backend directory
cd backend && npm run dev
```

**Frontend** (Runs on http://localhost:5173)

```bash
cd frontend
npm run dev
```

## Features

- **Store**: Browse products with filters (Category, Type, Price).
- **Product Details**: View details and customize lens power.
- **Reservations**: Reserve items for in-store pickup.
- **Appointments**: Book eye doctor appointments.
- **Authentication**: Google Login (Simulated) and Profile Management.
