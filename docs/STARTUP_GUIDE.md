# Verseweaver Startup Guide

Complete step-by-step guide to get Verseweaver running for a demo.

## Prerequisites

- Node.js 18+ installed
- Docker Desktop installed and running
- API keys ready (see below)

## Quick Start

### 1. Database Setup (Docker PostgreSQL)

Start the PostgreSQL database:

```bash
docker-compose up -d
```

Verify it's running:

```bash
docker ps | grep verseweaver-db
```

You should see the `verseweaver-db` container running.

### 2. Environment Configuration

Create your `.env` file. You can copy from the template:

```bash
cp env.template .env
```

Or create `.env` manually and add the following variables. Edit `.env` and replace all placeholder values with your actual API keys:

**Required:**
- `ANTHROPIC_API_KEY` - Get from https://console.anthropic.com/
- `NEXTAUTH_SECRET` - Generate with: `openssl rand -base64 32` (or use any random string)

**Optional but recommended:**
- `GROK_API_KEY` - Get from https://x.ai/
- `GEMINI_API_KEY` - Get from https://makersuite.google.com/app/apikey
- `MEM0_API_KEY` - Get from https://mem0.ai/
- `SC_API_KEY` - Get from https://starcitizen-api.com/

**Note:** The app will work with just `ANTHROPIC_API_KEY`, but works best with all providers configured.

### 3. Install Dependencies

```bash
npm install
```

### 4. Database Initialization

```bash
# Push schema to database
npx prisma db push

# Generate Prisma client
npx prisma generate
```

### 5. Start Development Server

```bash
npm run dev
```

The app will be available at: **http://localhost:3000**

### 6. Verify Setup

1. Open http://localhost:3000 in browser
2. You should see the landing page
3. Navigate to `/dashboard` - should load (may be empty if no characters)
4. Navigate to `/create` - should show character creation interface

## Demo Flow for Your Friend

### Suggested Demo Sequence:

1. **Landing Page** (`/`)
   - Show the hero section and "How It Works"
   - Explain the concept: voice-first AI storytelling for Star Citizen

2. **Character Creation** (`/create`)
   - Click "Create Your Character" button
   - Show the conversational AI interface
   - Demonstrate voice input (if microphone available)
   - Show text input fallback
   - Go through a few questions
   - Show the character summary screen
   - Create the character

3. **Dashboard** (`/dashboard`)
   - Show the character card
   - Explain story management
   - Click "New Story" to create a story

4. **Play Interface** (`/play/[storyId]`)
   - Show the two-column layout (messages + corrections sidebar)
   - Send a message to the GM
   - Show streaming response
   - Demonstrate voice input
   - Show status bar (location, ship, mission)
   - Show export functionality

5. **Corrections System**
   - Open corrections sidebar
   - Show how to correct AI mistakes
   - Explain that corrections have highest priority

6. **Export Feature**
   - Click export button
   - Show different format options
   - Export a story in one format

## Troubleshooting

### Database Connection Issues

- Verify Docker container is running: `docker ps`
- Check DATABASE_URL matches docker-compose.yml settings
- Test connection: `docker exec verseweaver-db psql -U postgres -d verseweaver -c "SELECT 1;"`

### Environment Variables Not Loading

- Ensure `.env` file is in project root (same level as `package.json`)
- Restart dev server after changing `.env`
- Check for typos in variable names
- No spaces around `=` in `.env` file

### Prisma Errors

- Run `npx prisma generate` if you see PrismaClient errors
- Run `npx prisma db push` if schema changes were made
- Ensure database is running before running Prisma commands

### API Key Issues

- Minimum required: `ANTHROPIC_API_KEY` (for GM to work)
- Other keys are optional but enhance experience
- Check API key format (no extra spaces, correct prefixes)
- Verify API keys are valid and have credits/quota

### Port Already in Use

If port 5432 is already in use:
- Change the port in `docker-compose.yml` (e.g., `"5433:5432"`)
- Update `DATABASE_URL` in `.env` to match the new port

## Quick Start Commands Summary

```bash
# 1. Start database
docker-compose up -d

# 2. Install dependencies (if not done)
npm install

# 3. Setup database
npx prisma db push
npx prisma generate

# 4. Start app
npm run dev
```

## Stopping the Application

To stop the development server: Press `Ctrl+C` in the terminal

To stop the database:

```bash
docker-compose down
```

To stop and remove all data (fresh start):

```bash
docker-compose down -v
```

## Notes

- The app works with just `ANTHROPIC_API_KEY` but works best with all providers configured
- Mem0 is recommended for persistent memory features
- Star Citizen API key enhances lore accuracy
- Voice input requires browser microphone permissions
- All data persists in PostgreSQL database
- Database data persists in Docker volume even after stopping container

