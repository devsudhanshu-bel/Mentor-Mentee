# Mentor-Mentee Backend - VPS Handover

Branch: vps-backend-latest
Snapshot date: 2026-12-08

## Technology
- Node.js
- Express
- PostgreSQL
- Prisma
- Redis
- Docker

## Local development
1. Install Node.js 22.
2. Run npm ci.
3. Copy .env.example to .env.
4. Configure isolated development databases and Redis.
5. Run npm run prisma:generate:all.
6. Prepare and validate the development database schema.
7. Run npm run dev.

## Important changes
- VPS private file storage
- Group mentoring meetings
- Persistent meeting timers
- Meeting heartbeat and pause handling
- Semester-aware student management
- PDF student import
- Authentication and role-based access control

## Security
The handover includes an authentication correction for
admin mentor-detail endpoints. This correction was prepared
separately from the running production backend.

## Known limitations
Fresh database migration compatibility requires validation.
The production database must not be used for local testing.
The seed script must be reviewed before execution.

Production credentials, database dumps, uploaded documents
and institutional records are intentionally excluded.
