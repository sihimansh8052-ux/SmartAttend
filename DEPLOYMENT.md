# SmartAttend Deployment

Target stack:

- Frontend: Vercel
- Backend API and Socket.IO: Render web service
- AI face service: Render Python web service
- SQL database: Render PostgreSQL, Neon PostgreSQL, or Supabase PostgreSQL

## Current Important Note

The existing runtime code still uses Mongoose models. `smart-attend/backend/sql/schema.sql`
contains the PostgreSQL schema for the SQL migration, and `render.yaml` provisions a
PostgreSQL database for deployment. A full runtime migration requires replacing the
Mongoose data layer with a PostgreSQL ORM/query layer before treating `DATABASE_URL` as
the active production database.

Do not deploy the backend with only `DATABASE_URL` and no SQL data-layer migration, or it
will still expect MongoDB through the current Mongoose models.

## Vercel Frontend

1. Import the GitHub repo in Vercel.
2. Set Root Directory: `smart-attend/frontend`
3. Build Command: `npm run build`
4. Output Directory: `dist`
5. Environment variables:

```text
VITE_API_URL=https://YOUR_RENDER_BACKEND_URL/api
VITE_SOCKET_URL=https://YOUR_RENDER_BACKEND_URL
```

## Render Backend

Use `render.yaml` from the repository root as the blueprint.

Required backend environment variables:

```text
NODE_ENV=production
PORT=10000
CLIENT_URL=https://YOUR_VERCEL_FRONTEND_URL
JWT_SECRET=<generated secret>
QR_SIGNING_SECRET=<generated secret>
AI_SERVICE_URL=https://YOUR_RENDER_AI_SERVICE_URL
```

Until the PostgreSQL data layer is fully migrated, also provide:

```text
MONGODB_URI=<production mongodb uri>
USE_MEMORY_DB=false
```

## Render AI Service

The AI service root is `smart-attend/ai-service`.

Build command:

```bash
pip install -r requirements.txt
```

Start command:

```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

## SQL Schema

The PostgreSQL schema is in:

```text
smart-attend/backend/sql/schema.sql
```

Apply it to Neon/Supabase/Render PostgreSQL before switching the backend runtime to SQL.
