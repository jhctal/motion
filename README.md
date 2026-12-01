# Motion

A full-stack gym tracking application built with React, Node.js, Express, and MongoDB.

## Prerequisites

- Node.js v26 (see `.tool-versions`)
- pnpm v12 (`npm i -g pnpm` or via mise/asdf)
- MongoDB instance (local or Atlas)

## Setup

1. Copy the environment template and rename it:
   ```bash
   cp example.env .env.development
   ```
2. Open `.env.development` and enter your MongoDB URI and any other required values.
3. Ensure `.env*` is in your `.gitignore`.

## Install Dependencies

This is a pnpm workspace (root = backend, `frontend/` = workspace package), so one install covers both:

```bash
pnpm install
```

## Database

```bash
# Seed the database with sample data (deletes all users, exercises and templates first)
pnpm data:import

# Update exercises and templates to match backend/data, keeping users and their logs
pnpm data:sync

# Clear the database
pnpm data:destroy
```

## Running the App

```bash
# Run both frontend and backend concurrently (development)
pnpm develop

# Run backend only
pnpm server

# Run frontend only
pnpm client
```

The backend runs on `http://localhost:8000` and the frontend on `http://localhost:5173` by default.
