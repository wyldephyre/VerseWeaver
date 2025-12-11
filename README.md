# VERSEWEAVER

AI-powered collaborative storytelling companion for Star Citizen.

## Quick Start

```bash
# 1. Start PostgreSQL database (Docker)
docker-compose up -d

# 2. Install dependencies
npm install

# 3. Set up environment
# Create .env file in project root (see Environment Variables below)
# Or copy from .env.example if it exists

# 4. Set up database
npx prisma db push
npx prisma generate

# 5. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

**For detailed setup instructions, see [docs/STARTUP_GUIDE.md](docs/STARTUP_GUIDE.md)**

## Environment Variables

Create a `.env` file in the project root with the following variables:

**Required:**
- `DATABASE_URL` - PostgreSQL connection string (default: `postgresql://postgres:verseweaver_dev_password@localhost:5432/verseweaver`)
- `ANTHROPIC_API_KEY` - Claude API key from Anthropic
- `NEXTAUTH_SECRET` - Generate with `openssl rand -base64 32`
- `NEXTAUTH_URL` - Base URL (default: `http://localhost:3000`)

**Optional but recommended:**
- `GROK_API_KEY` - Grok/xAI API key
- `GEMINI_API_KEY` - Google Gemini API key
- `MEM0_API_KEY` - Mem0 memory service API key
- `SC_API_KEY` - Star Citizen API key from starcitizen-api.com
- `ELEVENLABS_API_KEY` - For premium TTS
- `OLLAMA_BASE_URL` - Local LLM URL (default: `http://localhost:11434`)
- `OLLAMA_MODEL` - Local LLM model (default: `mistral:7b`)
- `USE_LOCAL_LLM` - Enable local LLM (default: `false`)

**Note:** The app works with just `ANTHROPIC_API_KEY`, but works best with all providers configured.

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Database:** PostgreSQL + Prisma
- **AI:** Claude API (Anthropic)
- **Styling:** Tailwind CSS + shadcn/ui
- **Voice:** Web Speech API

## Project Structure

```
verseweaver/
├── prisma/           # Database schema
├── src/
│   ├── app/          # Next.js pages and API routes
│   ├── components/   # React components
│   ├── lib/          # Core logic
│   │   ├── ai/       # Claude integration, GM logic
│   │   ├── sc/       # Star Citizen API client
│   │   ├── voice/    # Voice recognition
│   │   └── export/   # Story export formats
│   ├── hooks/        # React hooks
│   └── types/        # TypeScript types
└── data/lore/        # Pre-populated SC lore
```

## Development Status

### Phase 1A: Database & Auth ✅ COMPLETE
- ✅ PostgreSQL database setup with Prisma ORM
- ✅ Complete authentication system (register, login, logout, session management)
- ✅ Password hashing and validation utilities
- ✅ Session-based auth with database persistence
- ✅ API routes for all auth operations
- ✅ Database connection and testing endpoints

### MVP Priorities
1. ✅ Database schema
2. ✅ AI Game Master core
3. ✅ Basic play interface
4. ✅ Authentication (Phase 1A)
5. 🔲 Character creation flow (Phase 1B - Next)
6. 🔲 Story persistence UI (Phase 1C)
7. 🔲 Export functionality (Phase 2)

### Phase 2
- Voice input refinement
- TTS output
- Mobile responsive
- SC API integration

## API Routes

### Authentication (Phase 1A - Complete)
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login with session
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - End session
- `GET /api/auth/test` - Database connection test

### Game Master (Implemented)
- `POST /api/gm/message` - Send message to GM, get response

### Coming Soon
- `POST /api/characters` - Create character (Phase 1B)
- `POST /api/stories` - Start new story (Phase 1C)
- `POST /api/sessions` - Start session (Phase 1C)
- `GET /api/export/:storyId/:format` - Export story (Phase 2)

## Contributing

This is a WyldePhyre Media Group project. See CONTRIBUTING.md for guidelines.

## Legal

This is a fan project. Not affiliated with Cloud Imperium Games or Roberts Space Industries.
Star Citizen® is a registered trademark of Cloud Imperium Rights LLC.

---

*For the forgotten 99%, we rise.* 🔥
