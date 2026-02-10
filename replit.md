# Silva API - Media Utilities & Social Media Downloader

## Overview

Silva API is a comprehensive REST API with 108+ endpoints across 23 categories. It provides public endpoints (no authentication or API keys required) for: YouTube search/download (with stream proxy for reliable downloads), social media downloading (Instagram, Facebook, Twitter/X, TikTok, CapCut, Pinterest, Threads, Spotify, SoundCloud), AI-powered tools (chat, summarize, translate, code-explain, image generation via Replit AI Integrations), news (trending, categories, headlines, topics), sports (football leagues, teams, players, events, sports news), movies & TV shows (search, details, random, trending, TV shows, celebrity search), weather & forecasts, anime/manga search & waifu images, crypto prices & currency exchange, Quran & Bible verses, email/phone/URL/credit card validation, image text effects (PhotoOxy, TextPro, Ephoto360), song lyrics, country info, math evaluation, periodic table, number facts, generators (QR, password, UUID, hash, lorem), converters (markdown, timestamp, color, encode/decode), fun (memes, jokes, riddles, 8ball, truth/dare, pickup lines, would-you-rather, dog/cat facts), search (Wikipedia, dictionary, GitHub repos, NPM packages, news), network tools (IP, DNS, WHOIS, ping, SSL, user agent, headers), text tools (count, case conversion, reverse, slugify), GitHub-backed database backup/restore, and system utilities. The project has a full-stack architecture with an Express backend serving both the API and a React frontend documentation/landing page with interactive API playground.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Overall Structure
The project follows a monorepo pattern with three main directories:
- **`client/`** — React frontend (SPA)
- **`server/`** — Express backend (API + static file serving)
- **`shared/`** — Shared types and schema definitions used by both client and server

### Frontend
- **Framework:** React with TypeScript
- **Routing:** Wouter (lightweight client-side router)
- **State Management:** TanStack React Query for server state
- **UI Components:** shadcn/ui (new-york style) built on Radix UI primitives
- **Styling:** Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Animations:** Framer Motion
- **Build Tool:** Vite with React plugin
- **Path Aliases:** `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Backend
- **Framework:** Express.js on Node.js
- **Language:** TypeScript, run with `tsx` in development
- **API Pattern:** RESTful endpoints under `/api/` prefix
- **Rate Limiting:** `express-rate-limit` (60 requests per minute per client)
- **Response Format:** All API responses follow `{ status: boolean, creator: "Silva Tech", result/error: any }`
- **Web Scraping:** Cheerio for HTML parsing, Axios for HTTP requests
- **YouTube Integration:** `youtube-sr` library for YouTube search, `@distube/ytdl-core` for downloads
- **URL Shortening:** Custom implementation using nanoid for short codes, stored in PostgreSQL
- **GitHub Backup:** `@octokit/rest` via Replit GitHub integration for database backup/restore to private repo
- **Generators:** `qrcode` for QR codes, `crypto` for passwords/UUIDs/hashes, `crypto-js` for hash algorithms
- **Converters:** `marked` for markdown-to-HTML conversion

### Build System
- **Development:** `tsx server/index.ts` with Vite dev server middleware for HMR
- **Production Build:** Custom `script/build.ts` that builds the client with Vite and bundles the server with esbuild
- **Output:** Production build outputs to `dist/` (server as `index.cjs`, client as `dist/public/`)

### Database
- **Database:** PostgreSQL (required via `DATABASE_URL` environment variable)
- **ORM:** Drizzle ORM with `drizzle-zod` for schema validation
- **Schema Location:** `shared/schema.ts`
- **Migrations:** Drizzle Kit with `db:push` command for schema sync
- **Current Tables:**
  - `short_urls` — stores shortened URLs with fields: `id` (UUID), `short_code` (unique text), `original_url` (text), `clicks` (integer counter), `created_at` (timestamp)
- **Connection:** Uses `pg` (node-postgres) connection pool
- **Backup:** GitHub-based backup stores all database data as JSON in a private repo (`silva-api-backup`)

### API Endpoint Categories (23 categories, 108+ endpoints)
The API endpoints are defined both in server routes and as metadata in `shared/schema.ts` for the frontend docs page:
1. **YouTube** (4) — Search, audio download, video download, stream proxy
2. **Social Media** (9) — Instagram, Facebook, Twitter/X, TikTok, CapCut, Pinterest, Threads, Spotify, SoundCloud
3. **Utilities** (4) — URL metadata preview, image-to-base64, file size checker, URL shortener
4. **Generators** (5) — QR code, password, UUID, hash (MD5/SHA1/SHA256/SHA512/SHA3), lorem ipsum
5. **Converters** (5) — Markdown-to-HTML, timestamp converter, color analyzer, encoder, decoder
6. **Fun & Info** (14) — Quotes, jokes, facts, advice, trivia, memes, dog/cat facts, pickup lines, 8ball, truth/dare, riddles, would-you-rather
7. **Search** (5) — Wikipedia, dictionary, GitHub repos, NPM packages, news
8. **Network** (7) — IP geolocation, user agent, headers, DNS, WHOIS, ping, SSL
9. **Weather** (2) — Current weather, forecast
10. **Anime & Manga** (4) — Anime search, character search, waifu images, manga search
11. **Finance** (3) — Crypto prices, crypto search, currency exchange rates
12. **Religion** (2) — Quran verses, Bible verses
13. **Validation** (4) — Email, phone, URL, credit card (Luhn algorithm)
14. **Image Effects** (3) — PhotoOxy, TextPro, Ephoto360 text effects
15. **Music** (1) — Song lyrics search
16. **Education** (4) — Country info, math solver, periodic table, number facts
17. **Text Tools** (4) — Word count, case conversion, text reverse, slugify
18. **AI** (5) — Chat, summarize, translate, code-explain, image generation
19. **News** (5) — Trending, by category, headlines, by topic, news search
20. **Sports** (6) — Football leagues, team search, player search, events, sports news, league lookup
21. **Movies & TV** (7) — Movie search, movie details, random movie, trending movies, TV show search, TV show details, celebrity search
22. **Backup** (3) — Create backup, restore from backup, get backup info
23. **System** (2) — Server status, API info

### Key Design Decisions
- **No Authentication:** All endpoints are public by design — no API keys or login required
- **Shared Schema:** The `shared/` directory allows type safety across client and server, with endpoint metadata also shared so the frontend docs page stays in sync with the API
- **Rate Limiting:** Applied globally to all `/api` routes to prevent abuse
- **SPA with API:** The Express server serves both the API and the built React SPA, with a catch-all route falling through to `index.html` for client-side routing
- **GitHub Backup:** Database backup uses Replit's GitHub integration (Octokit) to store data in a private repo, preserving data across deployments

### Key Files
- `server/routes.ts` — All API endpoint handlers
- `server/github-backup.ts` — GitHub backup/restore module using Octokit
- `server/storage.ts` — Database storage interface and implementation
- `shared/schema.ts` — Database schema + API endpoint metadata for frontend
- `client/src/pages/home.tsx` — Frontend documentation/landing page

## External Dependencies

### Required Services
- **PostgreSQL Database:** Required. Connection string via `DATABASE_URL` environment variable. Used for URL shortener storage.
- **GitHub Integration:** Optional. Used for database backup/restore via Replit's GitHub connection.

### External APIs Used (no keys required)
- **adviceslip.com** — Random advice (with local fallback)
- **opentdb.com** — Trivia questions
- **en.wikipedia.org** — Wikipedia article summaries
- **dictionaryapi.dev** — Dictionary definitions
- **ip-api.com** — IP geolocation data
- **wttr.in** — Weather data and forecasts
- **api.jikan.moe** — Anime/manga data (MyAnimeList)
- **waifu.pics** — Anime waifu images
- **api.coingecko.com** — Cryptocurrency prices and search
- **open.er-api.com** — Currency exchange rates
- **api.alquran.cloud** — Quran verses with translations
- **bible-api.com** — Bible verses
- **meme-api.com** — Random memes from Reddit
- **lyrics.ovh** — Song lyrics
- **restcountries.com** — Country information
- **numbersapi.com** — Number facts
- **api.github.com** — GitHub repository search
- **registry.npmjs.org** — NPM package search
- **news.google.com** — Google News RSS feed (trending, categories, headlines, topics)
- **thesportsdb.com** — Sports data (football leagues, teams, players, events)
- **omdbapi.com** — Movie and TV show data (search, details, ratings)
- **v2.sg.media-imdb.com** — IMDb suggestion/search data (celebrities, movie fallback)

### Key NPM Packages
- **Server:** express, drizzle-orm, pg, express-rate-limit, axios, cheerio, youtube-sr, @distube/ytdl-core, nanoid, @octokit/rest, qrcode, marked, crypto-js
- **Client:** react, wouter, @tanstack/react-query, framer-motion, tailwindcss, shadcn/ui (Radix UI), lucide-react, react-icons
- **Shared:** drizzle-zod, zod

### Replit-Specific Plugins
- `@replit/vite-plugin-runtime-error-modal` — Runtime error overlay in development
- `@replit/vite-plugin-cartographer` — Dev tooling (non-production only)
- `@replit/vite-plugin-dev-banner` — Dev banner (non-production only)
