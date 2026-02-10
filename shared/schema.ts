import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export * from "./models/chat";

export const shortUrls = pgTable("short_urls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shortCode: text("short_code").notNull().unique(),
  originalUrl: text("original_url").notNull(),
  clicks: integer("clicks").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertShortUrlSchema = createInsertSchema(shortUrls).omit({
  id: true,
  clicks: true,
  createdAt: true,
});

export type InsertShortUrl = z.infer<typeof insertShortUrlSchema>;
export type ShortUrl = typeof shortUrls.$inferSelect;

export const apiEndpoints = [
  {
    category: "YouTube",
    icon: "youtube",
    endpoints: [
      {
        method: "GET",
        path: "/api/youtube/search",
        description: "Search YouTube videos",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "lofi hip hop" },
      },
      {
        method: "GET",
        path: "/api/youtube/audio",
        description: "Get YouTube audio download links (MP3)",
        params: [{ name: "url", type: "string", required: true, description: "YouTube video URL" }],
        example: { url: "https://youtube.com/watch?v=dQw4w9WgXcQ" },
      },
      {
        method: "GET",
        path: "/api/youtube/video",
        description: "Get YouTube video download links (MP4)",
        params: [
          { name: "url", type: "string", required: true, description: "YouTube video URL" },
          { name: "quality", type: "string", required: false, description: "Video quality (360, 480, 720, 1080)" },
        ],
        example: { url: "https://youtube.com/watch?v=dQw4w9WgXcQ", quality: "720" },
      },
      {
        method: "GET",
        path: "/api/youtube/stream",
        description: "Stream/download YouTube audio or video directly (proxied)",
        params: [
          { name: "v", type: "string", required: true, description: "YouTube video ID" },
          { name: "type", type: "string", required: false, description: "Type: audio or video (default: audio)" },
          { name: "quality", type: "string", required: false, description: "Video quality (360, 480, 720)" },
        ],
        example: { v: "dQw4w9WgXcQ", type: "audio" },
      },
    ],
  },
  {
    category: "Social Media",
    icon: "share2",
    endpoints: [
      {
        method: "GET",
        path: "/api/instagram/download",
        description: "Download Instagram video, reels, or image",
        params: [{ name: "url", type: "string", required: true, description: "Instagram post URL" }],
        example: { url: "https://www.instagram.com/p/example" },
      },
      {
        method: "GET",
        path: "/api/facebook/download",
        description: "Download Facebook video",
        params: [{ name: "url", type: "string", required: true, description: "Facebook video URL" }],
        example: { url: "https://www.facebook.com/watch?v=example" },
      },
      {
        method: "GET",
        path: "/api/twitter/download",
        description: "Download X (Twitter) video",
        params: [{ name: "url", type: "string", required: true, description: "Twitter/X post URL" }],
        example: { url: "https://x.com/user/status/example" },
      },
      {
        method: "GET",
        path: "/api/tiktok/download",
        description: "Download TikTok video",
        params: [
          { name: "url", type: "string", required: true, description: "TikTok video URL" },
          { name: "watermark", type: "boolean", required: false, description: "Include watermark (default: false)" },
        ],
        example: { url: "https://www.tiktok.com/@user/video/example" },
      },
      {
        method: "GET",
        path: "/api/capcut/download",
        description: "Download CapCut template or video",
        params: [{ name: "url", type: "string", required: true, description: "CapCut URL" }],
        example: { url: "https://www.capcut.com/template/example" },
      },
      {
        method: "GET",
        path: "/api/pinterest/download",
        description: "Download Pinterest images and videos",
        params: [{ name: "url", type: "string", required: true, description: "Pinterest pin URL" }],
        example: { url: "https://www.pinterest.com/pin/example" },
      },
      {
        method: "GET",
        path: "/api/threads/download",
        description: "Download Threads media",
        params: [{ name: "url", type: "string", required: true, description: "Threads post URL" }],
        example: { url: "https://www.threads.net/@user/post/example" },
      },
      {
        method: "GET",
        path: "/api/spotify/info",
        description: "Get Spotify track information",
        params: [{ name: "url", type: "string", required: true, description: "Spotify track URL" }],
        example: { url: "https://open.spotify.com/track/example" },
      },
      {
        method: "GET",
        path: "/api/soundcloud/info",
        description: "Get SoundCloud track information",
        params: [{ name: "url", type: "string", required: true, description: "SoundCloud track URL" }],
        example: { url: "https://soundcloud.com/artist/track" },
      },
    ],
  },
  {
    category: "Utilities",
    icon: "wrench",
    endpoints: [
      {
        method: "GET",
        path: "/api/tools/url-metadata",
        description: "Get URL metadata preview (title, description, thumbnail)",
        params: [{ name: "url", type: "string", required: true, description: "URL to analyze" }],
        example: { url: "https://github.com" },
      },
      {
        method: "POST",
        path: "/api/tools/image-to-base64",
        description: "Convert image URL to base64 string",
        params: [{ name: "url", type: "string", required: true, description: "Image URL" }],
        example: { url: "https://picsum.photos/200" },
      },
      {
        method: "GET",
        path: "/api/tools/file-size",
        description: "Check file size from URL",
        params: [{ name: "url", type: "string", required: true, description: "File URL" }],
        example: { url: "https://picsum.photos/200" },
      },
      {
        method: "POST",
        path: "/api/tools/short-url",
        description: "Generate a short URL",
        params: [{ name: "url", type: "string", required: true, description: "URL to shorten" }],
        example: { url: "https://github.com/example/very-long-url-path" },
      },
    ],
  },
  {
    category: "Generators",
    icon: "sparkles",
    endpoints: [
      {
        method: "GET",
        path: "/api/tools/qrcode",
        description: "Generate QR code from text or URL",
        params: [
          { name: "text", type: "string", required: true, description: "Text or URL to encode" },
          { name: "size", type: "number", required: false, description: "QR code size in pixels (default: 300)" },
          { name: "format", type: "string", required: false, description: "Output format: png or svg (default: png)" },
        ],
        example: { text: "https://silva-api.com" },
      },
      {
        method: "GET",
        path: "/api/tools/password",
        description: "Generate a secure random password",
        params: [
          { name: "length", type: "number", required: false, description: "Password length 4-128 (default: 16)" },
          { name: "uppercase", type: "boolean", required: false, description: "Include uppercase (default: true)" },
          { name: "lowercase", type: "boolean", required: false, description: "Include lowercase (default: true)" },
          { name: "numbers", type: "boolean", required: false, description: "Include numbers (default: true)" },
          { name: "symbols", type: "boolean", required: false, description: "Include symbols (default: true)" },
        ],
        example: { length: "20" },
      },
      {
        method: "GET",
        path: "/api/tools/uuid",
        description: "Generate UUID v4 identifiers",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/tools/hash",
        description: "Generate hash of text (MD5, SHA1, SHA256, SHA512, SHA3)",
        params: [
          { name: "text", type: "string", required: true, description: "Text to hash" },
          { name: "algorithm", type: "string", required: false, description: "Algorithm: md5, sha1, sha256, sha512, sha3, all (default: all)" },
        ],
        example: { text: "Hello World" },
      },
      {
        method: "GET",
        path: "/api/tools/lorem",
        description: "Generate lorem ipsum placeholder text",
        params: [
          { name: "paragraphs", type: "number", required: false, description: "Number of paragraphs (default: 3)" },
          { name: "type", type: "string", required: false, description: "Type: paragraphs, sentences, words (default: paragraphs)" },
        ],
        example: { paragraphs: "2" },
      },
    ],
  },
  {
    category: "Converters",
    icon: "repeat",
    endpoints: [
      {
        method: "POST",
        path: "/api/tools/markdown",
        description: "Convert Markdown to HTML",
        params: [{ name: "markdown", type: "string", required: true, description: "Markdown text to convert" }],
        example: { markdown: "# Hello World\n**Bold text** and *italic*" },
      },
      {
        method: "GET",
        path: "/api/tools/timestamp",
        description: "Convert and analyze timestamps",
        params: [
          { name: "timestamp", type: "string", required: false, description: "Unix timestamp or date string (default: now)" },
          { name: "format", type: "string", required: false, description: "Output format (default: all)" },
        ],
        example: { timestamp: "1700000000" },
      },
      {
        method: "GET",
        path: "/api/tools/color",
        description: "Analyze colors or generate random palettes",
        params: [
          { name: "hex", type: "string", required: false, description: "Hex color to analyze (e.g. FF5733)" },
          { name: "count", type: "number", required: false, description: "Number of random colors (default: 5)" },
        ],
        example: { hex: "FF5733" },
      },
      {
        method: "GET",
        path: "/api/tools/encode",
        description: "Encode text (base64, URL, hex, binary, HTML)",
        params: [
          { name: "text", type: "string", required: true, description: "Text to encode" },
          { name: "type", type: "string", required: false, description: "Encoding: base64, url, hex, binary, html, all (default: base64)" },
        ],
        example: { text: "Hello World", type: "all" },
      },
      {
        method: "GET",
        path: "/api/tools/decode",
        description: "Decode text (base64, URL, hex)",
        params: [
          { name: "text", type: "string", required: true, description: "Text to decode" },
          { name: "type", type: "string", required: false, description: "Decoding: base64, url, hex (default: base64)" },
        ],
        example: { text: "SGVsbG8gV29ybGQ=", type: "base64" },
      },
    ],
  },
  {
    category: "Fun & Info",
    icon: "smile",
    endpoints: [
      {
        method: "GET",
        path: "/api/fun/quote",
        description: "Get a random inspirational quote",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/joke",
        description: "Get a random programming joke",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/fact",
        description: "Get a random interesting fact",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/advice",
        description: "Get random life advice",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/trivia",
        description: "Get a random trivia question with multiple choice",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/meme",
        description: "Get a random meme image",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/dogfact",
        description: "Get a random dog fact",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/catfact",
        description: "Get a random cat fact",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/pickup",
        description: "Get a random pickup line",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/8ball",
        description: "Magic 8-Ball fortune telling",
        params: [{ name: "question", type: "string", required: true, description: "Your yes/no question" }],
        example: { question: "Will I be successful?" },
      },
      {
        method: "GET",
        path: "/api/fun/truth",
        description: "Get a random truth question (Truth or Dare)",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/dare",
        description: "Get a random dare challenge (Truth or Dare)",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/riddle",
        description: "Get a random riddle with answer",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/fun/would-you-rather",
        description: "Get a random Would You Rather question",
        params: [],
        example: {},
      },
    ],
  },
  {
    category: "Search",
    icon: "search",
    endpoints: [
      {
        method: "GET",
        path: "/api/search/wikipedia",
        description: "Search Wikipedia articles",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "artificial intelligence" },
      },
      {
        method: "GET",
        path: "/api/search/dictionary",
        description: "Look up word definitions and synonyms",
        params: [{ name: "word", type: "string", required: true, description: "Word to look up" }],
        example: { word: "programming" },
      },
      {
        method: "GET",
        path: "/api/search/github",
        description: "Search GitHub repositories",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "react" },
      },
      {
        method: "GET",
        path: "/api/search/npm",
        description: "Search NPM packages",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "express" },
      },
      {
        method: "GET",
        path: "/api/search/news",
        description: "Search latest news headlines",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "technology" },
      },
    ],
  },
  {
    category: "Network",
    icon: "globe",
    endpoints: [
      {
        method: "GET",
        path: "/api/tools/ip",
        description: "Get IP geolocation data",
        params: [{ name: "ip", type: "string", required: false, description: "IP address to look up (default: your IP)" }],
        example: { ip: "8.8.8.8" },
      },
      {
        method: "GET",
        path: "/api/tools/useragent",
        description: "Parse your user agent string",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/tools/headers",
        description: "View your HTTP request headers",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/tools/dns",
        description: "DNS lookup for a domain",
        params: [{ name: "domain", type: "string", required: true, description: "Domain to lookup" }],
        example: { domain: "google.com" },
      },
      {
        method: "GET",
        path: "/api/tools/whois",
        description: "WHOIS domain information",
        params: [{ name: "domain", type: "string", required: true, description: "Domain to lookup" }],
        example: { domain: "example.com" },
      },
      {
        method: "GET",
        path: "/api/tools/ping",
        description: "Check if a URL is reachable and measure response time",
        params: [{ name: "url", type: "string", required: true, description: "URL to ping" }],
        example: { url: "https://google.com" },
      },
      {
        method: "GET",
        path: "/api/tools/ssl",
        description: "Get SSL certificate information for a domain",
        params: [{ name: "domain", type: "string", required: true, description: "Domain to check" }],
        example: { domain: "github.com" },
      },
    ],
  },
  {
    category: "Weather",
    icon: "cloud",
    endpoints: [
      {
        method: "GET",
        path: "/api/weather",
        description: "Get current weather for a city",
        params: [{ name: "city", type: "string", required: true, description: "City name" }],
        example: { city: "London" },
      },
      {
        method: "GET",
        path: "/api/weather/forecast",
        description: "Get weather forecast for upcoming days",
        params: [
          { name: "city", type: "string", required: true, description: "City name" },
          { name: "days", type: "number", required: false, description: "Number of days (default: 3)" },
        ],
        example: { city: "New York", days: "3" },
      },
    ],
  },
  {
    category: "Anime & Manga",
    icon: "tv",
    endpoints: [
      {
        method: "GET",
        path: "/api/anime/search",
        description: "Search anime titles",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "naruto" },
      },
      {
        method: "GET",
        path: "/api/anime/character",
        description: "Search anime characters",
        params: [{ name: "q", type: "string", required: true, description: "Character name" }],
        example: { q: "goku" },
      },
      {
        method: "GET",
        path: "/api/anime/waifu",
        description: "Get random anime waifu image",
        params: [{ name: "category", type: "string", required: false, description: "Category: waifu, neko, shinobu, megumin, cuddle, hug, kiss, pat, smile, wave, dance (default: waifu)" }],
        example: { category: "neko" },
      },
      {
        method: "GET",
        path: "/api/manga/search",
        description: "Search manga titles",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "one piece" },
      },
    ],
  },
  {
    category: "Finance",
    icon: "dollar-sign",
    endpoints: [
      {
        method: "GET",
        path: "/api/crypto/price",
        description: "Get cryptocurrency prices",
        params: [
          { name: "coin", type: "string", required: true, description: "Coin ID (e.g. bitcoin, ethereum)" },
          { name: "currency", type: "string", required: false, description: "Currency (default: usd)" },
        ],
        example: { coin: "bitcoin", currency: "usd" },
      },
      {
        method: "GET",
        path: "/api/crypto/search",
        description: "Search cryptocurrencies",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "bitcoin" },
      },
      {
        method: "GET",
        path: "/api/exchange-rate",
        description: "Get currency exchange rates",
        params: [
          { name: "from", type: "string", required: true, description: "Source currency code (e.g. USD)" },
          { name: "to", type: "string", required: true, description: "Target currency code (e.g. EUR)" },
          { name: "amount", type: "number", required: false, description: "Amount to convert (default: 1)" },
        ],
        example: { from: "USD", to: "EUR", amount: "100" },
      },
    ],
  },
  {
    category: "Religion",
    icon: "book-open",
    endpoints: [
      {
        method: "GET",
        path: "/api/quran",
        description: "Get Quran verses with translation",
        params: [
          { name: "surah", type: "number", required: true, description: "Surah number (1-114)" },
          { name: "ayah", type: "number", required: false, description: "Specific ayah number" },
        ],
        example: { surah: "1" },
      },
      {
        method: "GET",
        path: "/api/bible",
        description: "Get Bible verses",
        params: [{ name: "verse", type: "string", required: true, description: "Bible reference (e.g. John 3:16)" }],
        example: { verse: "John 3:16" },
      },
    ],
  },
  {
    category: "Validation",
    icon: "check-circle",
    endpoints: [
      {
        method: "GET",
        path: "/api/validate/email",
        description: "Validate an email address",
        params: [{ name: "email", type: "string", required: true, description: "Email address to validate" }],
        example: { email: "user@example.com" },
      },
      {
        method: "GET",
        path: "/api/validate/phone",
        description: "Validate a phone number",
        params: [{ name: "phone", type: "string", required: true, description: "Phone number to validate" }],
        example: { phone: "+1234567890" },
      },
      {
        method: "GET",
        path: "/api/validate/url",
        description: "Validate and check a URL",
        params: [{ name: "url", type: "string", required: true, description: "URL to validate" }],
        example: { url: "https://google.com" },
      },
      {
        method: "GET",
        path: "/api/validate/creditcard",
        description: "Validate credit card number (Luhn algorithm)",
        params: [{ name: "number", type: "string", required: true, description: "Credit card number" }],
        example: { number: "4111111111111111" },
      },
    ],
  },
  {
    category: "Image Effects",
    icon: "image",
    endpoints: [
      {
        method: "GET",
        path: "/api/photooxy",
        description: "PhotoOxy text effects (metallic, neon, fire, etc.)",
        params: [
          { name: "text", type: "string", required: true, description: "Text for the effect" },
          { name: "style", type: "string", required: false, description: "Style: metallic, shadow, neon, fire, ice, gold, carbon, gradient" },
        ],
        example: { text: "Silva API", style: "neon" },
      },
      {
        method: "GET",
        path: "/api/textpro",
        description: "TextPro.me text effects (3D, glitch, thunder, etc.)",
        params: [
          { name: "text", type: "string", required: true, description: "Text for the effect" },
          { name: "effect", type: "string", required: false, description: "Effect: neon, 3d, glitch, thunder, matrix, lava, ice, galaxy, toxic" },
        ],
        example: { text: "Hello World", effect: "glitch" },
      },
      {
        method: "GET",
        path: "/api/ephoto360",
        description: "Ephoto360 text/photo effects",
        params: [
          { name: "text", type: "string", required: true, description: "Text for the effect" },
          { name: "effect", type: "string", required: false, description: "Effect: neon-light, galaxy, fire, metallic, smoke, water, graffiti, sketch" },
        ],
        example: { text: "Cool Text", effect: "galaxy" },
      },
    ],
  },
  {
    category: "Music",
    icon: "music",
    endpoints: [
      {
        method: "GET",
        path: "/api/lyrics",
        description: "Search song lyrics",
        params: [
          { name: "title", type: "string", required: true, description: "Song title" },
          { name: "artist", type: "string", required: false, description: "Artist name (improves accuracy)" },
        ],
        example: { title: "Bohemian Rhapsody", artist: "Queen" },
      },
    ],
  },
  {
    category: "Education",
    icon: "graduation-cap",
    endpoints: [
      {
        method: "GET",
        path: "/api/country",
        description: "Get detailed country information",
        params: [{ name: "name", type: "string", required: true, description: "Country name" }],
        example: { name: "Japan" },
      },
      {
        method: "GET",
        path: "/api/math",
        description: "Evaluate a math expression safely",
        params: [{ name: "expression", type: "string", required: true, description: "Math expression (e.g. 2+2, sqrt(16))" }],
        example: { expression: "sqrt(144) + 10" },
      },
      {
        method: "GET",
        path: "/api/periodic-table",
        description: "Get periodic table element information",
        params: [{ name: "element", type: "string", required: true, description: "Element name, symbol, or atomic number" }],
        example: { element: "hydrogen" },
      },
      {
        method: "GET",
        path: "/api/numberfact",
        description: "Get interesting facts about numbers",
        params: [{ name: "number", type: "string", required: true, description: "A number" }],
        example: { number: "42" },
      },
    ],
  },
  {
    category: "Text Tools",
    icon: "type",
    endpoints: [
      {
        method: "GET",
        path: "/api/tools/text-count",
        description: "Count words, characters, sentences, paragraphs",
        params: [{ name: "text", type: "string", required: true, description: "Text to analyze" }],
        example: { text: "Hello world. This is a test." },
      },
      {
        method: "GET",
        path: "/api/tools/text-case",
        description: "Convert text case (upper, lower, title, camel, snake, kebab)",
        params: [
          { name: "text", type: "string", required: true, description: "Text to convert" },
          { name: "to", type: "string", required: true, description: "Target case: upper, lower, title, sentence, camel, snake, kebab, pascal" },
        ],
        example: { text: "hello world example", to: "camel" },
      },
      {
        method: "GET",
        path: "/api/tools/text-reverse",
        description: "Reverse text string",
        params: [{ name: "text", type: "string", required: true, description: "Text to reverse" }],
        example: { text: "Hello World" },
      },
      {
        method: "GET",
        path: "/api/tools/text-slug",
        description: "Convert text to URL-friendly slug",
        params: [{ name: "text", type: "string", required: true, description: "Text to slugify" }],
        example: { text: "Hello World! This is a Test" },
      },
    ],
  },
  {
    category: "Backup",
    icon: "database",
    endpoints: [
      {
        method: "POST",
        path: "/api/backup/create",
        description: "Create a database backup to GitHub",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/backup/restore",
        description: "Restore database from GitHub backup",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/backup/info",
        description: "Get backup repository info",
        params: [],
        example: {},
      },
    ],
  },
  {
    category: "AI",
    icon: "brain",
    endpoints: [
      {
        method: "POST",
        path: "/api/ai/chat",
        description: "AI-powered chat completion",
        params: [
          { name: "prompt", type: "string", required: true, description: "Your message or question" },
          { name: "system", type: "string", required: false, description: "System instruction for the AI" },
          { name: "max_tokens", type: "number", required: false, description: "Max response tokens (default: 1024)" },
        ],
        example: { prompt: "What is the meaning of life?" },
      },
      {
        method: "POST",
        path: "/api/ai/summarize",
        description: "AI text summarization",
        params: [
          { name: "text", type: "string", required: true, description: "Text to summarize" },
          { name: "max_length", type: "number", required: false, description: "Approximate summary word count" },
        ],
        example: { text: "Artificial intelligence is the simulation of human intelligence processes by machines..." },
      },
      {
        method: "POST",
        path: "/api/ai/translate",
        description: "AI-powered language translation",
        params: [
          { name: "text", type: "string", required: true, description: "Text to translate" },
          { name: "target_language", type: "string", required: true, description: "Target language (e.g. Spanish, French)" },
        ],
        example: { text: "Hello, how are you?", target_language: "Spanish" },
      },
      {
        method: "POST",
        path: "/api/ai/code-explain",
        description: "AI code explanation in plain English",
        params: [
          { name: "code", type: "string", required: true, description: "Code snippet to explain" },
          { name: "language", type: "string", required: false, description: "Programming language (optional)" },
        ],
        example: { code: "const sum = (a, b) => a + b;", language: "javascript" },
      },
      {
        method: "POST",
        path: "/api/ai/image",
        description: "AI image generation from text prompt",
        params: [
          { name: "prompt", type: "string", required: true, description: "Image description prompt" },
          { name: "size", type: "string", required: false, description: "Image size: 1024x1024, 512x512, 256x256" },
        ],
        example: { prompt: "A futuristic city at sunset" },
      },
    ],
  },
  {
    category: "News",
    icon: "newspaper",
    endpoints: [
      {
        method: "GET",
        path: "/api/news/trending",
        description: "Get trending news headlines worldwide",
        params: [
          { name: "country", type: "string", required: false, description: "Country code (US, GB, IN, etc.)" },
          { name: "lang", type: "string", required: false, description: "Language code (en, es, fr, etc.)" },
        ],
        example: { country: "US" },
      },
      {
        method: "GET",
        path: "/api/news/category",
        description: "Get news by category (world, business, tech, sports, etc.)",
        params: [
          { name: "category", type: "string", required: false, description: "Category: world, nation, business, technology, entertainment, sports, science, health" },
          { name: "country", type: "string", required: false, description: "Country code" },
        ],
        example: { category: "technology" },
      },
      {
        method: "GET",
        path: "/api/news/headlines",
        description: "Get top headlines for a country",
        params: [
          { name: "country", type: "string", required: false, description: "Country code (US, GB, IN, etc.)" },
          { name: "lang", type: "string", required: false, description: "Language code" },
        ],
        example: { country: "US" },
      },
      {
        method: "GET",
        path: "/api/news/topic",
        description: "Get news articles about a specific topic",
        params: [
          { name: "topic", type: "string", required: true, description: "Topic to search for" },
          { name: "country", type: "string", required: false, description: "Country code" },
        ],
        example: { topic: "artificial intelligence" },
      },
      {
        method: "GET",
        path: "/api/search/news",
        description: "Search news articles by keyword",
        params: [{ name: "q", type: "string", required: true, description: "Search query" }],
        example: { q: "climate change" },
      },
    ],
  },
  {
    category: "Sports",
    icon: "trophy",
    endpoints: [
      {
        method: "GET",
        path: "/api/sports/football/leagues",
        description: "Get list of football/soccer leagues worldwide",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/sports/football/team",
        description: "Search for a football team by name",
        params: [{ name: "name", type: "string", required: true, description: "Team name to search" }],
        example: { name: "Arsenal" },
      },
      {
        method: "GET",
        path: "/api/sports/football/player",
        description: "Search for a football player by name",
        params: [{ name: "name", type: "string", required: true, description: "Player name to search" }],
        example: { name: "Messi" },
      },
      {
        method: "GET",
        path: "/api/sports/events",
        description: "Get sports events/matches by league and season",
        params: [
          { name: "league", type: "string", required: true, description: "League ID from /api/sports/football/leagues" },
          { name: "season", type: "string", required: false, description: "Season year (e.g., 2024-2025)" },
        ],
        example: { league: "4328", season: "2024-2025" },
      },
      {
        method: "GET",
        path: "/api/sports/news",
        description: "Get latest sports news",
        params: [{ name: "sport", type: "string", required: false, description: "Sport name (football, basketball, cricket, tennis, etc.)" }],
        example: { sport: "football" },
      },
      {
        method: "GET",
        path: "/api/sports/lookup",
        description: "Look up leagues by sport type",
        params: [{ name: "sport", type: "string", required: false, description: "Sport type (Soccer, Basketball, Ice Hockey, etc.)" }],
        example: { sport: "Basketball" },
      },
    ],
  },
  {
    category: "Movies & TV",
    icon: "clapperboard",
    endpoints: [
      {
        method: "GET",
        path: "/api/movies/search",
        description: "Search for movies by title",
        params: [{ name: "q", type: "string", required: true, description: "Movie title to search" }],
        example: { q: "Inception" },
      },
      {
        method: "GET",
        path: "/api/movies/details",
        description: "Get detailed movie information",
        params: [
          { name: "id", type: "string", required: false, description: "IMDb ID (e.g., tt1375666)" },
          { name: "title", type: "string", required: false, description: "Movie title (alternative to id)" },
        ],
        example: { title: "Inception" },
      },
      {
        method: "GET",
        path: "/api/movies/random",
        description: "Get a random movie recommendation",
        params: [{ name: "genre", type: "string", required: false, description: "Genre filter (action, comedy, drama, horror, etc.)" }],
        example: { genre: "action" },
      },
      {
        method: "GET",
        path: "/api/movies/trending",
        description: "Get trending movie news and box office updates",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/tvshows/search",
        description: "Search for TV shows by title",
        params: [{ name: "q", type: "string", required: true, description: "TV show title to search" }],
        example: { q: "Breaking Bad" },
      },
      {
        method: "GET",
        path: "/api/tvshows/details",
        description: "Get detailed TV show information",
        params: [
          { name: "id", type: "string", required: false, description: "IMDb ID" },
          { name: "title", type: "string", required: false, description: "TV show title" },
        ],
        example: { title: "Breaking Bad" },
      },
      {
        method: "GET",
        path: "/api/celebrity/search",
        description: "Search for actors and celebrities",
        params: [{ name: "name", type: "string", required: true, description: "Celebrity name" }],
        example: { name: "Tom Hanks" },
      },
    ],
  },
  {
    category: "System",
    icon: "server",
    endpoints: [
      {
        method: "GET",
        path: "/api/status",
        description: "Get server status and uptime",
        params: [],
        example: {},
      },
      {
        method: "GET",
        path: "/api/about",
        description: "Get API information and version",
        params: [],
        example: {},
      },
    ],
  },
] as const;

export type ApiEndpoint = {
  method: string;
  path: string;
  description: string;
  params: readonly { name: string; type: string; required: boolean; description: string }[];
  example: Record<string, string | boolean>;
};

export type ApiCategory = {
  category: string;
  icon: string;
  endpoints: ApiEndpoint[];
};
