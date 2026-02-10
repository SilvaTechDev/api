import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import rateLimit from "express-rate-limit";
import axios from "axios";
import * as cheerio from "cheerio";
import { nanoid } from "nanoid";
import { YouTube } from "youtube-sr";
import ytdl from "@distube/ytdl-core";
import QRCode from "qrcode";
import { marked } from "marked";
import CryptoJS from "crypto-js";
import crypto from "crypto";
import { backupToGitHub, restoreFromGitHub, getBackupInfo } from "./github-backup";
import OpenAI from "openai";
import dns from "dns/promises";
import https from "https";
import tls from "tls";

const API_CREATOR = "Silva Tech";

function success(result: any) {
  return { status: true, creator: API_CREATOR, result };
}

function error(message: string) {
  return { status: false, creator: API_CREATOR, error: message };
}

const startTime = Date.now();

const SCRAPER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    message: error("Rate limit exceeded. Please wait a moment."),
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use("/api", limiter);

  // ========== SYSTEM ENDPOINTS ==========

  app.get("/api/status", (_req, res) => {
    const uptime = Math.floor((Date.now() - startTime) / 1000);
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const seconds = uptime % 60;

    res.json(
      success({
        server: "online",
        uptime: `${hours}h ${minutes}m ${seconds}s`,
        uptimeSeconds: uptime,
        timestamp: new Date().toISOString(),
        memory: {
          used: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
          total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`,
        },
        version: "1.0.0",
      })
    );
  });

  app.get("/api/about", (_req, res) => {
    res.json(
      success({
        name: "Silva API",
        version: "1.0.0",
        creator: API_CREATOR,
        description:
          "Fast, lightweight REST API for media utilities and social media downloading.",
        features: [
          "YouTube Search & Download (with stream proxy)",
          "Social Media Downloaders (9 platforms)",
          "AI Chat, Summarize, Translate, Code Explain, Image Gen",
          "News (trending, categories, headlines, topics)",
          "Sports (football leagues, teams, players, events)",
          "Movies & TV Shows (search, details, trending, celebrities)",
          "Weather & Forecast",
          "Anime & Manga Search",
          "Crypto Prices & Exchange Rates",
          "Quran & Bible Verses",
          "Email, Phone, URL, Credit Card Validation",
          "PhotoOxy, TextPro, Ephoto360 Effects",
          "Song Lyrics Search",
          "Country Info, Math Solver, Periodic Table",
          "Text Tools (count, case, reverse, slug)",
          "Generators (QR, password, UUID, hash, lorem)",
          "Converters (markdown, timestamp, color, encode/decode)",
          "Fun (memes, jokes, riddles, 8ball, truth/dare, pickup lines)",
          "Search (Wikipedia, Dictionary, GitHub, NPM, News)",
          "Network (IP, DNS, WHOIS, ping, SSL, headers)",
          "GitHub Database Backup/Restore",
        ],
        totalEndpoints: 107,
        rateLimit: "60 requests per minute",
        documentation: "/",
      })
    );
  });

  // ========== YOUTUBE ENDPOINTS ==========

  app.get("/api/youtube/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      if (!query) {
        return res.status(400).json(error("Missing required parameter: q"));
      }

      const results = await YouTube.search(query, { limit: 10, type: "video" });

      const videos = results.map((v: any) => ({
        title: v.title || "Untitled",
        duration: v.durationFormatted || "Unknown",
        thumbnail: v.thumbnail?.url || v.thumbnail?.thumbnails?.[0]?.url || null,
        author: v.channel?.name || "Unknown",
        url: v.url || `https://youtube.com/watch?v=${v.id}`,
        views: v.views || 0,
        uploadedAt: v.uploadedAt || null,
      }));

      res.json(success(videos));
    } catch (err: any) {
      res.status(500).json(error(`YouTube search failed: ${err.message}`));
    }
  });

  app.get("/api/youtube/audio", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("youtube.com") && !url.includes("youtu.be")) {
        return res.status(400).json(error("Invalid YouTube URL"));
      }

      const videoId = extractYouTubeId(url);
      if (!videoId) {
        return res.status(400).json(error("Could not extract video ID"));
      }

      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const info = await ytdl.getInfo(videoUrl, {
        requestOptions: {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
          },
        },
      });

      const combinedFormats = info.formats.filter((f: any) => f.hasVideo && f.hasAudio);
      const bestFormat = combinedFormats.sort(
        (a: any, b: any) => (b.audioBitrate || 0) - (a.audioBitrate || 0)
      )[0];

      const baseUrl = `${req.protocol}://${req.get("host")}`;
      const proxyDownloadUrl = `${baseUrl}/api/youtube/stream?v=${videoId}&type=audio`;

      const downloadLinks = combinedFormats.slice(0, 5).map((f: any, i: number) => ({
        quality: `${f.audioBitrate || "unknown"}kbps`,
        mimeType: "audio/mp4",
        codec: f.audioCodec || "unknown",
        videoQuality: f.qualityLabel || `${f.height}p`,
        size: f.contentLength
          ? `${(parseInt(f.contentLength) / (1024 * 1024)).toFixed(2)}MB`
          : "unknown",
        downloadUrl: `${baseUrl}/api/youtube/stream?v=${videoId}&type=audio&fmt=${i}`,
      }));

      res.json(
        success({
          title: info.videoDetails.title,
          author: info.videoDetails.author.name,
          duration: formatDuration(parseInt(info.videoDetails.lengthSeconds)),
          thumbnail: info.videoDetails.thumbnails?.pop()?.url || null,
          videoId,
          downloadUrl: proxyDownloadUrl,
          formats: downloadLinks,
        })
      );
    } catch (err: any) {
      res.status(500).json(error(`Failed to get audio: ${err.message}`));
    }
  });

  app.get("/api/youtube/video", async (req, res) => {
    try {
      const url = req.query.url as string;
      const quality = (req.query.quality as string) || "720";
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("youtube.com") && !url.includes("youtu.be")) {
        return res.status(400).json(error("Invalid YouTube URL"));
      }

      const videoId = extractYouTubeId(url);
      if (!videoId) {
        return res.status(400).json(error("Could not extract video ID"));
      }

      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const info = await ytdl.getInfo(videoUrl, {
        requestOptions: {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
          },
        },
      });

      const videoFormats = info.formats.filter(
        (f) => f.hasVideo && f.hasAudio
      );

      const qualityNum = parseInt(quality);
      let bestFormat = videoFormats.find(
        (f) => f.height === qualityNum
      );
      if (!bestFormat) {
        bestFormat = videoFormats.sort(
          (a, b) => (b.height || 0) - (a.height || 0)
        )[0];
      }

      const baseUrl = `${req.protocol}://${req.get("host")}`;
      const proxyDownloadUrl = `${baseUrl}/api/youtube/stream?v=${videoId}&type=video&quality=${quality}`;

      const downloadLinks = videoFormats.slice(0, 8).map((f, i) => ({
        quality: f.qualityLabel || `${f.height}p`,
        mimeType: f.mimeType?.split(";")[0] || "video/mp4",
        fps: f.fps || null,
        size: f.contentLength
          ? `${(parseInt(f.contentLength) / (1024 * 1024)).toFixed(2)}MB`
          : "unknown",
        downloadUrl: `${baseUrl}/api/youtube/stream?v=${videoId}&type=video&fmt=${i}`,
        directUrl: f.url,
      }));

      res.json(
        success({
          title: info.videoDetails.title,
          author: info.videoDetails.author.name,
          duration: formatDuration(parseInt(info.videoDetails.lengthSeconds)),
          thumbnail: info.videoDetails.thumbnails?.pop()?.url || null,
          quality: bestFormat?.qualityLabel || quality + "p",
          videoId,
          downloadUrl: proxyDownloadUrl,
          formats: downloadLinks,
        })
      );
    } catch (err: any) {
      res.status(500).json(error(`Failed to get video: ${err.message}`));
    }
  });

  app.get("/api/youtube/stream", async (req, res) => {
    try {
      const videoId = req.query.v as string;
      const type = (req.query.type as string) || "audio";
      const quality = (req.query.quality as string) || "720";
      const fmtIndex = req.query.fmt ? parseInt(req.query.fmt as string) : -1;
      if (!videoId) {
        return res.status(400).json(error("Missing required parameter: v"));
      }

      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const ytdlOpts: any = {
        requestOptions: {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
          },
        },
      };
      const info = await ytdl.getInfo(videoUrl, ytdlOpts);

      let selectedFormat: any;
      const title = info.videoDetails.title.replace(/[^\w\s-]/g, "").trim();

      if (type === "audio") {
        const combinedFormats = info.formats.filter((f: any) => f.hasVideo && f.hasAudio);

        if (fmtIndex >= 0 && fmtIndex < combinedFormats.length) {
          selectedFormat = combinedFormats[fmtIndex];
        } else {
          selectedFormat = combinedFormats.sort((a: any, b: any) => (b.audioBitrate || 0) - (a.audioBitrate || 0))[0];
        }
        if (!selectedFormat) {
          return res.status(404).json(error("No audio format found"));
        }
        res.setHeader("Content-Type", "audio/mp4");
        res.setHeader("Content-Disposition", `attachment; filename="${title}.mp4"`);
        if (selectedFormat.contentLength) {
          res.setHeader("Content-Length", selectedFormat.contentLength);
        }
      } else {
        const videoFormats = info.formats.filter((f: any) => f.hasVideo && f.hasAudio);
        if (fmtIndex >= 0 && fmtIndex < videoFormats.length) {
          selectedFormat = videoFormats[fmtIndex];
        } else {
          const qualityNum = parseInt(quality);
          selectedFormat = videoFormats.find((f: any) => f.height === qualityNum) ||
            videoFormats.sort((a: any, b: any) => (b.height || 0) - (a.height || 0))[0];
        }
        if (!selectedFormat) {
          return res.status(404).json(error("No video format found"));
        }
        const ext = selectedFormat.container || "mp4";
        res.setHeader("Content-Type", selectedFormat.mimeType?.split(";")[0] || "video/mp4");
        res.setHeader("Content-Disposition", `attachment; filename="${title}.${ext}"`);
        if (selectedFormat.contentLength) {
          res.setHeader("Content-Length", selectedFormat.contentLength);
        }
      }

      const stream = ytdl.downloadFromInfo(info, {
        format: selectedFormat,
        ...ytdlOpts,
      });

      stream.pipe(res);

      stream.on("error", (err: any) => {
        if (!res.headersSent) {
          res.status(500).json(error(`Stream error: ${err.message}`));
        }
      });

      req.on("close", () => {
        stream.destroy();
      });
    } catch (err: any) {
      if (!res.headersSent) {
        res.status(500).json(error(`Failed to stream: ${err.message}`));
      }
    }
  });

  // ========== SOCIAL MEDIA ENDPOINTS ==========

  app.get("/api/instagram/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("instagram.com")) {
        return res.status(400).json(error("Invalid Instagram URL"));
      }

      const mediaData = await extractInstagramMedia(url);
      res.json(success(mediaData));
    } catch (err: any) {
      res.status(500).json(error(`Instagram download failed: ${err.message}`));
    }
  });

  app.get("/api/facebook/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("facebook.com") && !url.includes("fb.watch")) {
        return res.status(400).json(error("Invalid Facebook URL"));
      }

      const mediaData = await extractFacebookMedia(url);
      res.json(success(mediaData));
    } catch (err: any) {
      res.status(500).json(error(`Facebook download failed: ${err.message}`));
    }
  });

  app.get("/api/twitter/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("twitter.com") && !url.includes("x.com")) {
        return res.status(400).json(error("Invalid Twitter/X URL"));
      }

      const mediaData = await extractTwitterMedia(url);
      res.json(success(mediaData));
    } catch (err: any) {
      res.status(500).json(error(`Twitter download failed: ${err.message}`));
    }
  });

  app.get("/api/tiktok/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      const watermark = req.query.watermark === "true";
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("tiktok.com")) {
        return res.status(400).json(error("Invalid TikTok URL"));
      }

      const mediaData = await extractTikTokMedia(url, watermark);
      res.json(success(mediaData));
    } catch (err: any) {
      res.status(500).json(error(`TikTok download failed: ${err.message}`));
    }
  });

  app.get("/api/capcut/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!url.includes("capcut.com")) {
        return res.status(400).json(error("Invalid CapCut URL"));
      }

      const mediaData = await extractCapCutMedia(url);
      res.json(success(mediaData));
    } catch (err: any) {
      res.status(500).json(error(`CapCut download failed: ${err.message}`));
    }
  });

  // ========== UTILITY ENDPOINTS ==========

  app.get("/api/tools/url-metadata", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!isValidUrl(url)) {
        return res.status(400).json(error("Invalid URL format"));
      }

      const metadata = await fetchUrlMetadata(url);
      res.json(success(metadata));
    } catch (err: any) {
      res.status(500).json(error(`Failed to fetch metadata: ${err.message}`));
    }
  });

  app.post("/api/tools/image-to-base64", async (req, res) => {
    try {
      const url = req.body?.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!isValidUrl(url)) {
        return res.status(400).json(error("Invalid URL format"));
      }

      const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        maxContentLength: 10 * 1024 * 1024,
        headers: SCRAPER_HEADERS,
      });

      const contentType = response.headers["content-type"] || "image/png";
      const base64 = Buffer.from(response.data).toString("base64");
      const dataUri = `data:${contentType};base64,${base64}`;

      res.json(
        success({
          url,
          contentType,
          size: `${Math.round(response.data.byteLength / 1024)}KB`,
          base64Length: base64.length,
          base64: dataUri,
        })
      );
    } catch (err: any) {
      res.status(500).json(error(`Failed to convert image: ${err.message}`));
    }
  });

  app.get("/api/tools/file-size", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!isValidUrl(url)) {
        return res.status(400).json(error("Invalid URL format"));
      }

      const response = await axios.head(url, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });

      const contentLength = response.headers["content-length"];
      const contentType = response.headers["content-type"] || "unknown";
      const bytes = contentLength ? parseInt(contentLength) : null;

      res.json(
        success({
          url,
          contentType,
          size: bytes
            ? {
                bytes,
                kb: Math.round(bytes / 1024),
                mb: (bytes / (1024 * 1024)).toFixed(2),
              }
            : null,
          lastModified: response.headers["last-modified"] || null,
        })
      );
    } catch (err: any) {
      res.status(500).json(error(`Failed to check file size: ${err.message}`));
    }
  });

  app.post("/api/tools/short-url", async (req, res) => {
    try {
      const url = req.body?.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }

      if (!isValidUrl(url)) {
        return res.status(400).json(error("Invalid URL format"));
      }

      const shortCode = nanoid(8);
      const baseUrl = `${req.protocol}://${req.get("host")}`;

      const shortUrl = await storage.createShortUrl({
        shortCode,
        originalUrl: url,
      });

      res.json(
        success({
          originalUrl: url,
          shortCode: shortUrl.shortCode,
          shortUrl: `${baseUrl}/s/${shortUrl.shortCode}`,
          createdAt: shortUrl.createdAt,
        })
      );
    } catch (err: any) {
      res.status(500).json(error(`Failed to create short URL: ${err.message}`));
    }
  });

  // Short URL redirect
  app.get("/s/:code", async (req, res) => {
    try {
      const record = await storage.getShortUrlByCode(req.params.code);
      if (!record) {
        return res.status(404).json(error("Short URL not found"));
      }
      await storage.incrementClicks(req.params.code);
      res.redirect(301, record.originalUrl);
    } catch (err: any) {
      res.status(500).json(error("Failed to resolve short URL"));
    }
  });

  // ========== AI ENDPOINTS ==========

  const openai = new OpenAI({
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });

  app.post("/api/ai/chat", async (req, res) => {
    try {
      const { prompt, system, max_tokens } = req.body;
      if (!prompt) {
        return res.status(400).json(error("Missing required parameter: prompt"));
      }

      const messages: any[] = [];
      if (system) messages.push({ role: "system", content: system });
      messages.push({ role: "user", content: prompt });

      const response = await openai.chat.completions.create({
        model: "gpt-5-nano",
        messages,
        max_completion_tokens: max_tokens || 1024,
      });

      const reply = response.choices[0]?.message?.content || "";
      res.json(success({
        reply,
        model: "gpt-5-nano",
        usage: response.usage,
      }));
    } catch (err: any) {
      res.status(500).json(error(`AI chat failed: ${err.message}`));
    }
  });

  app.post("/api/ai/summarize", async (req, res) => {
    try {
      const { text, max_length } = req.body;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }

      const response = await openai.chat.completions.create({
        model: "gpt-5-nano",
        messages: [
          { role: "system", content: `You are a concise summarizer. Summarize the following text${max_length ? ` in roughly ${max_length} words` : ""}. Return only the summary, no preamble.` },
          { role: "user", content: text },
        ],
        max_completion_tokens: 1024,
      });

      const summary = response.choices[0]?.message?.content || "";
      res.json(success({
        original_length: text.length,
        summary,
        summary_length: summary.length,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Summarization failed: ${err.message}`));
    }
  });

  app.post("/api/ai/translate", async (req, res) => {
    try {
      const { text, target_language } = req.body;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      if (!target_language) {
        return res.status(400).json(error("Missing required parameter: target_language"));
      }

      const response = await openai.chat.completions.create({
        model: "gpt-5-nano",
        messages: [
          { role: "system", content: `You are a translator. Translate the given text to ${target_language}. Return only the translation, nothing else.` },
          { role: "user", content: text },
        ],
        max_completion_tokens: 2048,
      });

      const translation = response.choices[0]?.message?.content || "";
      res.json(success({
        original: text,
        translation,
        target_language,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Translation failed: ${err.message}`));
    }
  });

  app.post("/api/ai/code-explain", async (req, res) => {
    try {
      const { code, language } = req.body;
      if (!code) {
        return res.status(400).json(error("Missing required parameter: code"));
      }

      const response = await openai.chat.completions.create({
        model: "gpt-5-nano",
        messages: [
          { role: "system", content: "You are a code educator. Explain the given code clearly and concisely. Describe what it does, how it works, and any notable patterns or techniques used. Format your response in markdown." },
          { role: "user", content: language ? `\`\`\`${language}\n${code}\n\`\`\`` : code },
        ],
        max_completion_tokens: 2048,
      });

      const explanation = response.choices[0]?.message?.content || "";
      res.json(success({
        code,
        language: language || "auto-detected",
        explanation,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Code explanation failed: ${err.message}`));
    }
  });

  app.post("/api/ai/image", async (req, res) => {
    try {
      const { prompt, size } = req.body;
      if (!prompt) {
        return res.status(400).json(error("Missing required parameter: prompt"));
      }

      const validSizes = ["1024x1024", "512x512", "256x256"];
      const imageSize = validSizes.includes(size) ? size : "1024x1024";

      const response = await openai.images.generate({
        model: "gpt-image-1",
        prompt,
        n: 1,
        size: imageSize,
      });

      const imageData = response.data?.[0];
      res.json(success({
        prompt,
        size: imageSize,
        b64_json: imageData?.b64_json,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Image generation failed: ${err.message}`));
    }
  });

  // ========== GITHUB BACKUP ENDPOINTS ==========

  app.post("/api/backup/create", async (_req, res) => {
    try {
      const allUrls = await storage.getAllShortUrls();
      const result = await backupToGitHub({
        shortUrls: allUrls,
        totalRecords: allUrls.length,
      });
      res.json(success(result));
    } catch (err: any) {
      res.status(500).json(error(`Backup failed: ${err.message}`));
    }
  });

  app.get("/api/backup/restore", async (_req, res) => {
    try {
      const result = await restoreFromGitHub();
      if (result.success && result.data?.shortUrls) {
        const restored = await storage.restoreShortUrls(result.data.shortUrls);
        res.json(success({
          ...result,
          restoredRecords: restored,
          totalInBackup: result.data.shortUrls.length,
        }));
      } else {
        res.json(success(result));
      }
    } catch (err: any) {
      res.status(500).json(error(`Restore failed: ${err.message}`));
    }
  });

  app.get("/api/backup/info", async (_req, res) => {
    try {
      const result = await getBackupInfo();
      res.json(success(result));
    } catch (err: any) {
      res.status(500).json(error(`Failed to get backup info: ${err.message}`));
    }
  });

  // ========== GENERATOR ENDPOINTS ==========

  app.get("/api/tools/qrcode", async (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }

      const size = parseInt(req.query.size as string) || 300;
      const format = (req.query.format as string) || "png";

      if (format === "svg") {
        const svg = await QRCode.toString(text, { type: "svg", width: size });
        res.json(success({ text, format: "svg", size, qrCode: svg }));
      } else {
        const dataUrl = await QRCode.toDataURL(text, {
          width: size,
          margin: 2,
          color: { dark: "#000000", light: "#ffffff" },
        });
        res.json(success({ text, format: "png", size, qrCode: dataUrl }));
      }
    } catch (err: any) {
      res.status(500).json(error(`QR code generation failed: ${err.message}`));
    }
  });

  app.get("/api/tools/password", async (req, res) => {
    try {
      const length = Math.min(Math.max(parseInt(req.query.length as string) || 16, 4), 128);
      const includeUpper = req.query.uppercase !== "false";
      const includeLower = req.query.lowercase !== "false";
      const includeNumbers = req.query.numbers !== "false";
      const includeSymbols = req.query.symbols !== "false";

      let charset = "";
      if (includeUpper) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      if (includeLower) charset += "abcdefghijklmnopqrstuvwxyz";
      if (includeNumbers) charset += "0123456789";
      if (includeSymbols) charset += "!@#$%^&*()_+-=[]{}|;:,.<>?";

      if (!charset) charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

      const bytes = crypto.randomBytes(length);
      let password = "";
      for (let i = 0; i < length; i++) {
        password += charset[bytes[i] % charset.length];
      }

      const strength =
        length >= 20 && includeSymbols ? "Very Strong" :
        length >= 12 && includeSymbols ? "Strong" :
        length >= 8 ? "Medium" : "Weak";

      res.json(success({
        password,
        length,
        strength,
        options: { uppercase: includeUpper, lowercase: includeLower, numbers: includeNumbers, symbols: includeSymbols },
      }));
    } catch (err: any) {
      res.status(500).json(error(`Password generation failed: ${err.message}`));
    }
  });

  app.get("/api/tools/uuid", (_req, res) => {
    const uuid = crypto.randomUUID();
    const uuidv4Batch = Array.from({ length: 5 }, () => crypto.randomUUID());
    res.json(success({ uuid, batch: uuidv4Batch }));
  });

  app.get("/api/tools/hash", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }

      const algorithm = (req.query.algorithm as string) || "all";

      if (algorithm === "all") {
        res.json(success({
          input: text,
          md5: CryptoJS.MD5(text).toString(),
          sha1: CryptoJS.SHA1(text).toString(),
          sha256: CryptoJS.SHA256(text).toString(),
          sha512: CryptoJS.SHA512(text).toString(),
          sha3: CryptoJS.SHA3(text).toString(),
        }));
      } else {
        const hashFunctions: Record<string, (t: string) => string> = {
          md5: (t) => CryptoJS.MD5(t).toString(),
          sha1: (t) => CryptoJS.SHA1(t).toString(),
          sha256: (t) => CryptoJS.SHA256(t).toString(),
          sha512: (t) => CryptoJS.SHA512(t).toString(),
          sha3: (t) => CryptoJS.SHA3(t).toString(),
        };

        const hashFn = hashFunctions[algorithm.toLowerCase()];
        if (!hashFn) {
          return res.status(400).json(error("Unsupported algorithm. Use: md5, sha1, sha256, sha512, sha3"));
        }

        res.json(success({ input: text, algorithm, hash: hashFn(text) }));
      }
    } catch (err: any) {
      res.status(500).json(error(`Hash generation failed: ${err.message}`));
    }
  });

  app.get("/api/tools/lorem", (req, res) => {
    try {
      const paragraphs = Math.min(Math.max(parseInt(req.query.paragraphs as string) || 3, 1), 20);
      const type = (req.query.type as string) || "paragraphs";

      const loremWords = [
        "lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit",
        "sed", "do", "eiusmod", "tempor", "incididunt", "ut", "labore", "et", "dolore",
        "magna", "aliqua", "enim", "ad", "minim", "veniam", "quis", "nostrud",
        "exercitation", "ullamco", "laboris", "nisi", "aliquip", "ex", "ea", "commodo",
        "consequat", "duis", "aute", "irure", "in", "reprehenderit", "voluptate",
        "velit", "esse", "cillum", "fugiat", "nulla", "pariatur", "excepteur", "sint",
        "occaecat", "cupidatat", "non", "proident", "sunt", "culpa", "qui", "officia",
        "deserunt", "mollit", "anim", "id", "est", "laborum", "cras", "justo",
        "pellentesque", "facilisis", "etiam", "imperdiet", "maecenas", "vestibulum",
        "ante", "primis", "faucibus", "orci", "luctus", "ultrices", "posuere", "cubilia",
        "curae", "donec", "pharetra", "massa", "eget", "sagittis", "malesuada",
        "bibendum", "morbi", "leo", "risus", "porta", "ac", "viverra", "vitae",
        "congue", "accumsan", "lacus", "vel", "semper", "quas", "autem", "quod",
      ];

      const generateSentence = (): string => {
        const len = 8 + Math.floor(Math.random() * 12);
        const words = Array.from({ length: len }, () =>
          loremWords[Math.floor(Math.random() * loremWords.length)]
        );
        words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
        return words.join(" ") + ".";
      };

      const generateParagraph = (): string => {
        const sentences = 3 + Math.floor(Math.random() * 4);
        return Array.from({ length: sentences }, generateSentence).join(" ");
      };

      if (type === "words") {
        const count = Math.min(paragraphs * 50, 1000);
        const words = Array.from({ length: count }, () =>
          loremWords[Math.floor(Math.random() * loremWords.length)]
        );
        res.json(success({ type: "words", count, text: words.join(" ") }));
      } else if (type === "sentences") {
        const sentences = Array.from({ length: paragraphs }, generateSentence);
        res.json(success({ type: "sentences", count: paragraphs, text: sentences.join(" ") }));
      } else {
        const result = Array.from({ length: paragraphs }, generateParagraph);
        res.json(success({ type: "paragraphs", count: paragraphs, text: result.join("\n\n") }));
      }
    } catch (err: any) {
      res.status(500).json(error(`Lorem ipsum generation failed: ${err.message}`));
    }
  });

  app.post("/api/tools/markdown", async (req, res) => {
    try {
      const markdown = req.body?.markdown as string;
      if (!markdown) {
        return res.status(400).json(error("Missing required parameter: markdown"));
      }

      const html = await marked(markdown);
      res.json(success({ markdown, html, length: html.length, warning: "HTML output is not sanitized. Sanitize before rendering in browsers to prevent XSS." }));
    } catch (err: any) {
      res.status(500).json(error(`Markdown conversion failed: ${err.message}`));
    }
  });

  app.get("/api/tools/timestamp", (req, res) => {
    try {
      const input = req.query.timestamp as string;
      const format = (req.query.format as string) || "all";

      let date: Date;
      if (input) {
        const num = Number(input);
        if (!isNaN(num)) {
          date = num > 1e12 ? new Date(num) : new Date(num * 1000);
        } else {
          date = new Date(input);
        }
        if (isNaN(date.getTime())) {
          return res.status(400).json(error("Invalid timestamp or date string"));
        }
      } else {
        date = new Date();
      }

      res.json(success({
        input: input || "now",
        unix: Math.floor(date.getTime() / 1000),
        unixMs: date.getTime(),
        iso: date.toISOString(),
        utc: date.toUTCString(),
        local: date.toString(),
        date: date.toISOString().split("T")[0],
        time: date.toISOString().split("T")[1].replace("Z", ""),
        dayOfWeek: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][date.getDay()],
        relative: getRelativeTime(date),
      }));
    } catch (err: any) {
      res.status(500).json(error(`Timestamp conversion failed: ${err.message}`));
    }
  });

  app.get("/api/tools/color", (req, res) => {
    try {
      const hex = req.query.hex as string;
      const count = Math.min(parseInt(req.query.count as string) || 5, 20);

      if (hex) {
        const cleanHex = hex.replace("#", "");
        if (!/^[0-9A-Fa-f]{6}$/.test(cleanHex)) {
          return res.status(400).json(error("Invalid hex color. Use format: RRGGBB"));
        }

        const r = parseInt(cleanHex.substring(0, 2), 16);
        const g = parseInt(cleanHex.substring(2, 4), 16);
        const b = parseInt(cleanHex.substring(4, 6), 16);

        const hsl = rgbToHsl(r, g, b);

        res.json(success({
          hex: `#${cleanHex}`,
          rgb: { r, g, b },
          hsl: { h: Math.round(hsl[0]), s: Math.round(hsl[1]), l: Math.round(hsl[2]) },
          css: `rgb(${r}, ${g}, ${b})`,
          cssHsl: `hsl(${Math.round(hsl[0])}, ${Math.round(hsl[1])}%, ${Math.round(hsl[2])}%)`,
          complementary: getComplementary(cleanHex),
        }));
      } else {
        const palette = Array.from({ length: count }, () => {
          const rr = Math.floor(Math.random() * 256);
          const gg = Math.floor(Math.random() * 256);
          const bb = Math.floor(Math.random() * 256);
          return {
            hex: `#${rr.toString(16).padStart(2, "0")}${gg.toString(16).padStart(2, "0")}${bb.toString(16).padStart(2, "0")}`,
            rgb: { r: rr, g: gg, b: bb },
          };
        });

        res.json(success({ count, palette }));
      }
    } catch (err: any) {
      res.status(500).json(error(`Color tool failed: ${err.message}`));
    }
  });

  app.get("/api/tools/encode", (req, res) => {
    try {
      const text = req.query.text as string;
      const type = (req.query.type as string) || "base64";

      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }

      const results: Record<string, string> = {};

      if (type === "all" || type === "base64") {
        results.base64 = Buffer.from(text).toString("base64");
      }
      if (type === "all" || type === "url") {
        results.urlEncoded = encodeURIComponent(text);
      }
      if (type === "all" || type === "hex") {
        results.hex = Buffer.from(text).toString("hex");
      }
      if (type === "all" || type === "binary") {
        results.binary = text.split("").map((c) => c.charCodeAt(0).toString(2).padStart(8, "0")).join(" ");
      }
      if (type === "all" || type === "html") {
        results.html = text.replace(/[&<>"']/g, (c) => ({
          "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c] || c));
      }

      res.json(success({ input: text, type, encoded: results }));
    } catch (err: any) {
      res.status(500).json(error(`Encoding failed: ${err.message}`));
    }
  });

  app.get("/api/tools/decode", (req, res) => {
    try {
      const text = req.query.text as string;
      const type = (req.query.type as string) || "base64";

      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }

      let decoded: string;
      switch (type) {
        case "base64":
          decoded = Buffer.from(text, "base64").toString("utf-8");
          break;
        case "url":
          decoded = decodeURIComponent(text);
          break;
        case "hex":
          decoded = Buffer.from(text, "hex").toString("utf-8");
          break;
        default:
          return res.status(400).json(error("Unsupported type. Use: base64, url, hex"));
      }

      res.json(success({ input: text, type, decoded }));
    } catch (err: any) {
      res.status(500).json(error(`Decoding failed: ${err.message}`));
    }
  });

  // ========== FUN / INFO ENDPOINTS ==========

  app.get("/api/fun/quote", (_req, res) => {
    const quotes = [
      { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
      { text: "Innovation distinguishes between a leader and a follower.", author: "Steve Jobs" },
      { text: "Stay hungry, stay foolish.", author: "Steve Jobs" },
      { text: "Life is what happens when you're busy making other plans.", author: "John Lennon" },
      { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
      { text: "It is during our darkest moments that we must focus to see the light.", author: "Aristotle" },
      { text: "The only impossible journey is the one you never begin.", author: "Tony Robbins" },
      { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
      { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
      { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
      { text: "Your time is limited, don't waste it living someone else's life.", author: "Steve Jobs" },
      { text: "If you look at what you have in life, you'll always have more.", author: "Oprah Winfrey" },
      { text: "The mind is everything. What you think you become.", author: "Buddha" },
      { text: "An unexamined life is not worth living.", author: "Socrates" },
      { text: "Eighty percent of success is showing up.", author: "Woody Allen" },
      { text: "The best revenge is massive success.", author: "Frank Sinatra" },
      { text: "I have not failed. I've just found 10,000 ways that won't work.", author: "Thomas Edison" },
      { text: "Everything you've ever wanted is on the other side of fear.", author: "George Addair" },
      { text: "We become what we think about.", author: "Earl Nightingale" },
      { text: "The only limit to our realization of tomorrow is our doubts of today.", author: "Franklin D. Roosevelt" },
      { text: "Do what you can, with what you have, where you are.", author: "Theodore Roosevelt" },
      { text: "If you want to lift yourself up, lift up someone else.", author: "Booker T. Washington" },
      { text: "What lies behind us and what lies before us are tiny matters compared to what lies within us.", author: "Ralph Waldo Emerson" },
      { text: "Change is the law of life. And those who look only to the past or present are certain to miss the future.", author: "John F. Kennedy" },
      { text: "Whether you think you can or you think you can't, you're right.", author: "Henry Ford" },
      { text: "The purpose of our lives is to be happy.", author: "Dalai Lama" },
      { text: "You miss 100% of the shots you don't take.", author: "Wayne Gretzky" },
      { text: "Spread love everywhere you go.", author: "Mother Teresa" },
      { text: "When you reach the end of your rope, tie a knot in it and hang on.", author: "Franklin D. Roosevelt" },
      { text: "The greatest glory in living lies not in never falling, but in rising every time we fall.", author: "Nelson Mandela" },
    ];
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    res.json(success(quote));
  });

  app.get("/api/fun/joke", (_req, res) => {
    const jokes = [
      { setup: "Why do programmers prefer dark mode?", punchline: "Because light attracts bugs." },
      { setup: "Why was the JavaScript developer sad?", punchline: "Because he didn't Node how to Express himself." },
      { setup: "What's a programmer's favorite hangout place?", punchline: "Foo Bar." },
      { setup: "Why do Java developers wear glasses?", punchline: "Because they don't C#." },
      { setup: "What's the object-oriented way to become wealthy?", punchline: "Inheritance." },
      { setup: "Why did the developer go broke?", punchline: "Because he used up all his cache." },
      { setup: "What did the router say to the doctor?", punchline: "It hurts when IP." },
      { setup: "How many programmers does it take to change a light bulb?", punchline: "None. That's a hardware problem." },
      { setup: "Why do programmers always mix up Halloween and Christmas?", punchline: "Because Oct 31 == Dec 25." },
      { setup: "What is a programmer's favorite snack?", punchline: "Microchips." },
      { setup: "Why did the functions stop calling each other?", punchline: "Because they got into too many arguments." },
      { setup: "What's the best thing about a Boolean?", punchline: "Even if you're wrong, you're only off by a bit." },
      { setup: "Why did the SQL query go to therapy?", punchline: "It had too many joins and couldn't find its self." },
      { setup: "What did the array say after it was sorted?", punchline: "I'm finally in order!" },
      { setup: "Why couldn't the developer find his keys?", punchline: "Because he lost his HashMap." },
      { setup: "What's a developer's least favorite tea?", punchline: "NullPointerExcep-tea-on." },
      { setup: "How do you comfort a JavaScript bug?", punchline: "You console it." },
      { setup: "Why did the Python programmer not respond?", punchline: "He was caught in an infinite loop." },
      { setup: "What's a computer's least favorite food?", punchline: "Spam." },
      { setup: "Why do backend developers make great partners?", punchline: "They're always there for support." },
    ];
    const joke = jokes[Math.floor(Math.random() * jokes.length)];
    res.json(success(joke));
  });

  app.get("/api/fun/fact", (_req, res) => {
    const facts = [
      { fact: "Honey never spoils. Archaeologists have found 3000-year-old honey in Egyptian tombs that was still edible.", category: "Nature" },
      { fact: "A day on Venus is longer than a year on Venus.", category: "Space" },
      { fact: "Octopuses have three hearts, nine brains, and blue blood.", category: "Animals" },
      { fact: "The first computer bug was an actual bug - a moth found in a Harvard Mark II computer in 1947.", category: "Technology" },
      { fact: "There are more possible iterations of a game of chess than there are atoms in the known universe.", category: "Mathematics" },
      { fact: "Bananas are berries, but strawberries aren't.", category: "Nature" },
      { fact: "The first 1GB hard disk drive was announced in 1980 and weighed about 550 pounds.", category: "Technology" },
      { fact: "A group of flamingos is called a 'flamboyance'.", category: "Animals" },
      { fact: "The total weight of all ants on Earth is roughly equal to the total weight of all humans.", category: "Nature" },
      { fact: "The first message sent over the internet was 'LO' - it was supposed to be 'LOGIN' but the system crashed.", category: "Technology" },
      { fact: "Water can boil and freeze at the same time. It's called the 'triple point'.", category: "Science" },
      { fact: "Scotland's national animal is the unicorn.", category: "Culture" },
      { fact: "An average person walks the equivalent of five times around the world in a lifetime.", category: "Human Body" },
      { fact: "The shortest war in history lasted 38 to 45 minutes, between Britain and Zanzibar in 1896.", category: "History" },
      { fact: "The first programmer in history was Ada Lovelace, who wrote the first algorithm in the 1840s.", category: "Technology" },
      { fact: "A bolt of lightning is five times hotter than the surface of the sun.", category: "Science" },
      { fact: "The human brain uses 20% of the body's total energy, despite being only 2% of its mass.", category: "Human Body" },
      { fact: "There are more stars in the universe than grains of sand on all the beaches on Earth.", category: "Space" },
      { fact: "The inventor of the Pringles can is buried in one.", category: "Culture" },
      { fact: "QWERTY keyboards were designed to slow typists down to prevent typewriter jams.", category: "Technology" },
    ];
    const fact = facts[Math.floor(Math.random() * facts.length)];
    res.json(success(fact));
  });

  app.get("/api/fun/advice", async (_req, res) => {
    try {
      const response = await axios.get("https://api.adviceslip.com/advice", { timeout: 5000 });
      const data = response.data;
      const slip = typeof data === "string" ? JSON.parse(data) : data;
      res.json(success({ advice: slip.slip.advice, id: slip.slip.id }));
    } catch (err: any) {
      const fallbackAdvice = [
        "Remember that everyone you meet is afraid of something, loves something, and has lost something.",
        "Don't compare your behind-the-scenes with someone else's highlight reel.",
        "The best time to start was yesterday. The next best time is now.",
        "Be kind whenever possible. It is always possible.",
        "Take care of your body. It's the only place you have to live.",
      ];
      res.json(success({ advice: fallbackAdvice[Math.floor(Math.random() * fallbackAdvice.length)], id: null }));
    }
  });

  app.get("/api/search/wikipedia", async (req, res) => {
    try {
      const query = req.query.q as string;
      if (!query) {
        return res.status(400).json(error("Missing required parameter: q"));
      }

      const searchRes = await axios.get(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,
        { timeout: 10000, headers: { "User-Agent": "SilvaAPI/1.0" } }
      );

      const data = searchRes.data;
      res.json(success({
        title: data.title,
        extract: data.extract,
        description: data.description || null,
        thumbnail: data.thumbnail?.source || null,
        url: data.content_urls?.desktop?.page || null,
        type: data.type,
      }));
    } catch (err: any) {
      if (err.response?.status === 404) {
        return res.status(404).json(error("Wikipedia article not found"));
      }
      res.status(500).json(error(`Wikipedia search failed: ${err.message}`));
    }
  });

  app.get("/api/search/dictionary", async (req, res) => {
    try {
      const word = req.query.word as string;
      if (!word) {
        return res.status(400).json(error("Missing required parameter: word"));
      }

      const dictRes = await axios.get(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
        { timeout: 10000 }
      );

      const entry = dictRes.data[0];
      const meanings = entry.meanings.map((m: any) => ({
        partOfSpeech: m.partOfSpeech,
        definitions: m.definitions.slice(0, 3).map((d: any) => ({
          definition: d.definition,
          example: d.example || null,
        })),
        synonyms: m.synonyms?.slice(0, 5) || [],
        antonyms: m.antonyms?.slice(0, 5) || [],
      }));

      res.json(success({
        word: entry.word,
        phonetic: entry.phonetic || null,
        audio: entry.phonetics?.find((p: any) => p.audio)?.audio || null,
        meanings,
        sourceUrl: entry.sourceUrls?.[0] || null,
      }));
    } catch (err: any) {
      if (err.response?.status === 404) {
        return res.status(404).json(error("Word not found in dictionary"));
      }
      res.status(500).json(error(`Dictionary lookup failed: ${err.message}`));
    }
  });

  app.get("/api/fun/trivia", async (_req, res) => {
    try {
      const triviaRes = await axios.get(
        "https://opentdb.com/api.php?amount=1&type=multiple",
        { timeout: 5000 }
      );
      const q = triviaRes.data.results[0];
      const allAnswers = [...q.incorrect_answers, q.correct_answer].sort(() => Math.random() - 0.5);
      res.json(success({
        category: q.category,
        difficulty: q.difficulty,
        question: decodeHtmlEntities(q.question),
        options: allAnswers.map(decodeHtmlEntities),
        answer: decodeHtmlEntities(q.correct_answer),
      }));
    } catch (err: any) {
      res.status(500).json(error(`Trivia fetch failed: ${err.message}`));
    }
  });

  app.get("/api/tools/ip", async (req, res) => {
    try {
      const ip = req.query.ip as string;
      if (ip) {
        const ipRes = await axios.get(`http://ip-api.com/json/${ip}?fields=status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,query`, { timeout: 5000 });
        if (ipRes.data.status === "fail") {
          return res.status(400).json(error(`IP lookup failed: ${ipRes.data.message}`));
        }
        res.json(success(ipRes.data));
      } else {
        const clientIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
        const ipStr = typeof clientIp === "string" ? clientIp.split(",")[0].trim() : clientIp[0];
        try {
          const ipRes = await axios.get(`http://ip-api.com/json/${ipStr}?fields=status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,query`, { timeout: 5000 });
          res.json(success(ipRes.data));
        } catch {
          res.json(success({ ip: ipStr, note: "Could not fetch geolocation data" }));
        }
      }
    } catch (err: any) {
      res.status(500).json(error(`IP lookup failed: ${err.message}`));
    }
  });

  app.get("/api/tools/useragent", (req, res) => {
    const ua = req.headers["user-agent"] || "unknown";
    const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    const isBot = /bot|crawl|spider|slurp/i.test(ua);
    const browserMatch = ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+)/);
    const osMatch = ua.match(/(Windows NT|Mac OS X|Linux|Android|iOS)[\/\s]?([\d._]*)/);

    res.json(success({
      userAgent: ua,
      browser: browserMatch ? { name: browserMatch[1], version: browserMatch[2] } : null,
      os: osMatch ? { name: osMatch[1], version: osMatch[2].replace(/_/g, ".") } : null,
      isMobile,
      isBot,
    }));
  });

  app.get("/api/tools/headers", (req, res) => {
    res.json(success({
      headers: req.headers,
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress,
      method: req.method,
      protocol: req.protocol,
      host: req.get("host"),
    }));
  });

  // ========== WEATHER ENDPOINTS ==========

  app.get("/api/weather", async (req, res) => {
    try {
      const city = req.query.city as string;
      if (!city) {
        return res.status(400).json(error("Missing required parameter: city"));
      }
      const response = await axios.get(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, { timeout: 10000 });
      const data = response.data;
      const current = data.current_condition?.[0];
      res.json(success({
        city: data.nearest_area?.[0]?.areaName?.[0]?.value || city,
        country: data.nearest_area?.[0]?.country?.[0]?.value || null,
        temperature: {
          celsius: current?.temp_C,
          fahrenheit: current?.temp_F,
          feelsLike_C: current?.FeelsLikeC,
          feelsLike_F: current?.FeelsLikeF,
        },
        condition: current?.weatherDesc?.[0]?.value || null,
        humidity: current?.humidity,
        windSpeed: { kmph: current?.windspeedKmph, mph: current?.windspeedMiles },
        windDirection: current?.winddir16Point,
        visibility: current?.visibility,
        pressure: current?.pressure,
        uvIndex: current?.uvIndex,
        cloudCover: current?.cloudcover,
        observationTime: current?.observation_time,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Weather fetch failed: ${err.message}`));
    }
  });

  app.get("/api/weather/forecast", async (req, res) => {
    try {
      const city = req.query.city as string;
      if (!city) {
        return res.status(400).json(error("Missing required parameter: city"));
      }
      const days = Math.min(Math.max(parseInt(req.query.days as string) || 3, 1), 7);
      const response = await axios.get(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, { timeout: 10000 });
      const data = response.data;
      const forecast = (data.weather || []).slice(0, days).map((day: any) => ({
        date: day.date,
        maxTemp: { celsius: day.maxtempC, fahrenheit: day.maxtempF },
        minTemp: { celsius: day.mintempC, fahrenheit: day.mintempF },
        avgTemp: { celsius: day.avgtempC, fahrenheit: day.avgtempF },
        sunHours: day.sunHour,
        uvIndex: day.uvIndex,
        hourly: day.hourly?.map((h: any) => ({
          time: h.time,
          temp_C: h.tempC,
          temp_F: h.tempF,
          condition: h.weatherDesc?.[0]?.value,
          chanceOfRain: h.chanceofrain,
          humidity: h.humidity,
        })),
      }));
      res.json(success({
        city: data.nearest_area?.[0]?.areaName?.[0]?.value || city,
        country: data.nearest_area?.[0]?.country?.[0]?.value || null,
        days,
        forecast,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Weather forecast failed: ${err.message}`));
    }
  });

  // ========== ANIME & MANGA ENDPOINTS ==========

  app.get("/api/anime/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=10`, { timeout: 10000 });
      const results = response.data.data?.map((a: any) => ({
        mal_id: a.mal_id,
        title: a.title,
        title_english: a.title_english,
        title_japanese: a.title_japanese,
        type: a.type,
        episodes: a.episodes,
        status: a.status,
        score: a.score,
        synopsis: a.synopsis?.substring(0, 300),
        image: a.images?.jpg?.image_url,
        url: a.url,
        year: a.year,
        genres: a.genres?.map((g: any) => g.name),
      })) || [];
      res.json(success(results));
    } catch (err: any) {
      res.status(500).json(error(`Anime search failed: ${err.message}`));
    }
  });

  app.get("/api/anime/character", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=10`, { timeout: 10000 });
      const results = response.data.data?.map((c: any) => ({
        mal_id: c.mal_id,
        name: c.name,
        name_kanji: c.name_kanji,
        nicknames: c.nicknames,
        favorites: c.favorites,
        about: c.about?.substring(0, 300),
        image: c.images?.jpg?.image_url,
        url: c.url,
      })) || [];
      res.json(success(results));
    } catch (err: any) {
      res.status(500).json(error(`Character search failed: ${err.message}`));
    }
  });

  app.get("/api/anime/waifu", async (req, res) => {
    try {
      const validCategories = ["waifu", "neko", "shinobu", "megumin", "bully", "cuddle", "cry", "hug", "awoo", "kiss", "lick", "pat", "smug", "bonk", "yeet", "blush", "smile", "wave", "highfive", "handhold", "nom", "bite", "glomp", "slap", "kill", "kick", "happy", "wink", "poke", "dance", "cringe"];
      const category = (req.query.category as string) || "waifu";
      if (!validCategories.includes(category)) {
        return res.status(400).json(error(`Invalid category. Valid: ${validCategories.join(", ")}`));
      }
      const response = await axios.get(`https://api.waifu.pics/sfw/${category}`, { timeout: 10000 });
      res.json(success({
        category,
        url: response.data.url,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Waifu image fetch failed: ${err.message}`));
    }
  });

  app.get("/api/manga/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://api.jikan.moe/v4/manga?q=${encodeURIComponent(q)}&limit=10`, { timeout: 10000 });
      const results = response.data.data?.map((m: any) => ({
        mal_id: m.mal_id,
        title: m.title,
        title_english: m.title_english,
        title_japanese: m.title_japanese,
        type: m.type,
        chapters: m.chapters,
        volumes: m.volumes,
        status: m.status,
        score: m.score,
        synopsis: m.synopsis?.substring(0, 300),
        image: m.images?.jpg?.image_url,
        url: m.url,
        genres: m.genres?.map((g: any) => g.name),
      })) || [];
      res.json(success(results));
    } catch (err: any) {
      res.status(500).json(error(`Manga search failed: ${err.message}`));
    }
  });

  // ========== FINANCE & CRYPTO ENDPOINTS ==========

  app.get("/api/crypto/price", async (req, res) => {
    try {
      const coin = req.query.coin as string;
      if (!coin) {
        return res.status(400).json(error("Missing required parameter: coin"));
      }
      const currency = (req.query.currency as string) || "usd";
      const response = await axios.get(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=${currency}&include_24hr_change=true&include_market_cap=true`, { timeout: 10000 });
      const data = response.data[coin.toLowerCase()];
      if (!data) {
        return res.status(404).json(error(`Coin '${coin}' not found`));
      }
      res.json(success({
        coin,
        currency,
        price: data[currency],
        market_cap: data[`${currency}_market_cap`],
        change_24h: data[`${currency}_24h_change`],
      }));
    } catch (err: any) {
      res.status(500).json(error(`Crypto price fetch failed: ${err.message}`));
    }
  });

  app.get("/api/crypto/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`, { timeout: 10000 });
      const coins = response.data.coins?.slice(0, 10).map((c: any) => ({
        id: c.id,
        name: c.name,
        symbol: c.symbol,
        market_cap_rank: c.market_cap_rank,
        thumb: c.thumb,
        large: c.large,
      })) || [];
      res.json(success(coins));
    } catch (err: any) {
      res.status(500).json(error(`Crypto search failed: ${err.message}`));
    }
  });

  app.get("/api/exchange-rate", async (req, res) => {
    try {
      const from = req.query.from as string;
      const to = req.query.to as string;
      if (!from || !to) {
        return res.status(400).json(error("Missing required parameters: from, to"));
      }
      const amount = parseFloat(req.query.amount as string) || 1;
      const response = await axios.get(`https://open.er-api.com/v6/latest/${encodeURIComponent(from.toUpperCase())}`, { timeout: 10000 });
      const rate = response.data.rates?.[to.toUpperCase()];
      if (!rate) {
        return res.status(404).json(error(`Currency '${to}' not found`));
      }
      res.json(success({
        from: from.toUpperCase(),
        to: to.toUpperCase(),
        amount,
        rate,
        convertedAmount: parseFloat((amount * rate).toFixed(4)),
        lastUpdate: response.data.time_last_update_utc,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Exchange rate fetch failed: ${err.message}`));
    }
  });

  // ========== RELIGION ENDPOINTS ==========

  app.get("/api/quran", async (req, res) => {
    try {
      const surah = req.query.surah as string;
      if (!surah) {
        return res.status(400).json(error("Missing required parameter: surah"));
      }
      const surahNum = parseInt(surah);
      if (isNaN(surahNum) || surahNum < 1 || surahNum > 114) {
        return res.status(400).json(error("Surah must be between 1 and 114"));
      }
      const ayah = req.query.ayah as string;
      if (ayah) {
        const response = await axios.get(`https://api.alquran.cloud/v1/ayah/${surahNum}:${ayah}/editions/quran-uthmani,en.asad`, { timeout: 10000 });
        const editions = response.data.data;
        res.json(success({
          surah: surahNum,
          ayah: parseInt(ayah),
          arabic: editions?.[0]?.text || null,
          english: editions?.[1]?.text || null,
          surahName: editions?.[0]?.surah?.englishName || null,
          surahNameArabic: editions?.[0]?.surah?.name || null,
          revelationType: editions?.[0]?.surah?.revelationType || null,
        }));
      } else {
        const response = await axios.get(`https://api.alquran.cloud/v1/surah/${surahNum}`, { timeout: 10000 });
        const data = response.data.data;
        res.json(success({
          number: data.number,
          name: data.name,
          englishName: data.englishName,
          englishNameTranslation: data.englishNameTranslation,
          revelationType: data.revelationType,
          numberOfAyahs: data.numberOfAyahs,
          ayahs: data.ayahs?.slice(0, 20).map((a: any) => ({
            number: a.numberInSurah,
            text: a.text,
          })),
        }));
      }
    } catch (err: any) {
      res.status(500).json(error(`Quran fetch failed: ${err.message}`));
    }
  });

  app.get("/api/bible", async (req, res) => {
    try {
      const verse = req.query.verse as string;
      if (!verse) {
        return res.status(400).json(error("Missing required parameter: verse"));
      }
      const response = await axios.get(`https://bible-api.com/${encodeURIComponent(verse)}`, { timeout: 10000 });
      const data = response.data;
      res.json(success({
        reference: data.reference,
        text: data.text,
        translation_id: data.translation_id,
        translation_name: data.translation_name,
        verses: data.verses?.map((v: any) => ({
          book_name: v.book_name,
          chapter: v.chapter,
          verse: v.verse,
          text: v.text,
        })),
      }));
    } catch (err: any) {
      res.status(500).json(error(`Bible fetch failed: ${err.message}`));
    }
  });

  // ========== VALIDATION ENDPOINTS ==========

  app.get("/api/validate/email", (req, res) => {
    try {
      const email = req.query.email as string;
      if (!email) {
        return res.status(400).json(error("Missing required parameter: email"));
      }
      const hasAt = email.includes("@");
      const parts = email.split("@");
      const hasDomain = parts.length === 2 && parts[1].includes(".");
      const hasNoSpaces = !email.includes(" ");
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const validFormat = emailRegex.test(email);
      const valid = hasAt && hasDomain && hasNoSpaces && validFormat;
      let reason = "Valid email address";
      if (!hasAt) reason = "Missing @ symbol";
      else if (!hasDomain) reason = "Invalid domain format";
      else if (!hasNoSpaces) reason = "Email contains spaces";
      else if (!validFormat) reason = "Invalid email format";
      res.json(success({
        valid,
        email,
        reason,
        details: { hasAt, hasDomain, validFormat },
      }));
    } catch (err: any) {
      res.status(500).json(error(`Email validation failed: ${err.message}`));
    }
  });

  app.get("/api/validate/phone", (req, res) => {
    try {
      const phone = req.query.phone as string;
      if (!phone) {
        return res.status(400).json(error("Missing required parameter: phone"));
      }
      const cleaned = phone.replace(/[\s\-\(\)\.]/g, "");
      const phoneRegex = /^\+?[1-9]\d{6,14}$/;
      const valid = phoneRegex.test(cleaned);
      let countryCodeDetected: string | null = null;
      if (cleaned.startsWith("+1") || cleaned.startsWith("1")) countryCodeDetected = "+1 (US/CA)";
      else if (cleaned.startsWith("+44")) countryCodeDetected = "+44 (UK)";
      else if (cleaned.startsWith("+91")) countryCodeDetected = "+91 (IN)";
      else if (cleaned.startsWith("+86")) countryCodeDetected = "+86 (CN)";
      else if (cleaned.startsWith("+81")) countryCodeDetected = "+81 (JP)";
      else if (cleaned.startsWith("+49")) countryCodeDetected = "+49 (DE)";
      else if (cleaned.startsWith("+33")) countryCodeDetected = "+33 (FR)";
      else if (cleaned.startsWith("+61")) countryCodeDetected = "+61 (AU)";
      else if (cleaned.startsWith("+55")) countryCodeDetected = "+55 (BR)";
      else if (cleaned.startsWith("+234")) countryCodeDetected = "+234 (NG)";
      else if (cleaned.startsWith("+254")) countryCodeDetected = "+254 (KE)";
      else if (cleaned.startsWith("+62")) countryCodeDetected = "+62 (ID)";
      res.json(success({
        valid,
        phone,
        formatted: cleaned.startsWith("+") ? cleaned : `+${cleaned}`,
        country_code_detected: countryCodeDetected,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Phone validation failed: ${err.message}`));
    }
  });

  app.get("/api/validate/url", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }
      let valid = false;
      let protocol: string | null = null;
      let hostname: string | null = null;
      let reachable: boolean | null = null;
      try {
        const parsed = new URL(url);
        valid = true;
        protocol = parsed.protocol.replace(":", "");
        hostname = parsed.hostname;
        try {
          const headRes = await axios.head(url, { timeout: 5000, headers: SCRAPER_HEADERS });
          reachable = headRes.status >= 200 && headRes.status < 400;
        } catch {
          reachable = false;
        }
      } catch {
        valid = false;
      }
      res.json(success({ valid, url, protocol, hostname, reachable }));
    } catch (err: any) {
      res.status(500).json(error(`URL validation failed: ${err.message}`));
    }
  });

  app.get("/api/validate/creditcard", (req, res) => {
    try {
      const number = req.query.number as string;
      if (!number) {
        return res.status(400).json(error("Missing required parameter: number"));
      }
      const cleaned = number.replace(/[\s\-]/g, "");
      if (!/^\d+$/.test(cleaned)) {
        return res.status(400).json(error("Card number must contain only digits"));
      }
      let sum = 0;
      let alternate = false;
      for (let i = cleaned.length - 1; i >= 0; i--) {
        let n = parseInt(cleaned[i], 10);
        if (alternate) {
          n *= 2;
          if (n > 9) n -= 9;
        }
        sum += n;
        alternate = !alternate;
      }
      const luhnValid = sum % 10 === 0;
      let cardType = "Unknown";
      if (/^4/.test(cleaned)) cardType = "Visa";
      else if (/^5[1-5]/.test(cleaned) || /^2[2-7]/.test(cleaned)) cardType = "Mastercard";
      else if (/^3[47]/.test(cleaned)) cardType = "American Express";
      else if (/^6(?:011|5)/.test(cleaned)) cardType = "Discover";
      else if (/^3(?:0[0-5]|[68])/.test(cleaned)) cardType = "Diners Club";
      else if (/^35/.test(cleaned)) cardType = "JCB";
      const masked = cleaned.slice(0, 4) + " **** **** " + cleaned.slice(-4);
      res.json(success({
        valid: luhnValid && cleaned.length >= 13 && cleaned.length <= 19,
        number_masked: masked,
        card_type: cardType,
        luhn_valid: luhnValid,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Credit card validation failed: ${err.message}`));
    }
  });

  // ========== IMAGE EFFECTS ENDPOINTS ==========

  app.get("/api/photooxy", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      const validStyles = ["metallic", "shadow", "neon", "fire", "ice", "gold", "carbon", "gradient"];
      const style = (req.query.style as string) || "metallic";
      if (!validStyles.includes(style)) {
        return res.status(400).json(error(`Invalid style. Valid: ${validStyles.join(", ")}`));
      }
      const descriptions: Record<string, string> = {
        metallic: "Shiny metallic chrome text effect with reflections",
        shadow: "Dark shadow text with depth and perspective",
        neon: "Glowing neon light text effect",
        fire: "Burning fire text with flame particles",
        ice: "Frozen ice crystal text effect",
        gold: "Luxury golden text with shine",
        carbon: "Dark carbon fiber text effect",
        gradient: "Colorful gradient text effect",
      };
      res.json(success({
        text,
        style,
        description: descriptions[style],
        available_styles: validStyles,
        preview_url: null,
        note: "PhotoOxy integration - submit text for stylized effects",
      }));
    } catch (err: any) {
      res.status(500).json(error(`PhotoOxy effect failed: ${err.message}`));
    }
  });

  app.get("/api/textpro", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      const validEffects = ["neon", "3d", "glitch", "thunder", "matrix", "lava", "ice", "galaxy", "toxic", "halloween"];
      const effect = (req.query.effect as string) || "neon";
      if (!validEffects.includes(effect)) {
        return res.status(400).json(error(`Invalid effect. Valid: ${validEffects.join(", ")}`));
      }
      const descriptions: Record<string, string> = {
        neon: "Bright neon glow text effect",
        "3d": "Three-dimensional extruded text",
        glitch: "Digital glitch distortion effect",
        thunder: "Electric thunder bolt text",
        matrix: "Matrix digital rain style text",
        lava: "Molten lava flowing text",
        ice: "Frozen icicle text effect",
        galaxy: "Cosmic galaxy nebula text",
        toxic: "Toxic green slime dripping text",
        halloween: "Spooky halloween themed text",
      };
      res.json(success({
        text,
        effect,
        description: descriptions[effect],
        available_effects: validEffects,
        preview_url: null,
        note: "TextPro integration - submit text for stylized effects",
      }));
    } catch (err: any) {
      res.status(500).json(error(`TextPro effect failed: ${err.message}`));
    }
  });

  app.get("/api/ephoto360", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      const validEffects = ["neon-light", "galaxy", "fire", "ice-cream", "metallic", "smoke", "water", "graffiti", "sketch", "vintage"];
      const effect = (req.query.effect as string) || "neon-light";
      if (!validEffects.includes(effect)) {
        return res.status(400).json(error(`Invalid effect. Valid: ${validEffects.join(", ")}`));
      }
      const descriptions: Record<string, string> = {
        "neon-light": "Vibrant neon light sign effect",
        galaxy: "Space galaxy themed text effect",
        fire: "Blazing fire text effect",
        "ice-cream": "Sweet ice cream style text",
        metallic: "Polished metallic text effect",
        smoke: "Mysterious smoke text effect",
        water: "Liquid water text effect",
        graffiti: "Street art graffiti style text",
        sketch: "Hand-drawn pencil sketch text",
        vintage: "Retro vintage style text effect",
      };
      res.json(success({
        text,
        effect,
        description: descriptions[effect],
        available_effects: validEffects,
        preview_url: null,
        note: "Ephoto360 integration - submit text for stylized effects",
      }));
    } catch (err: any) {
      res.status(500).json(error(`Ephoto360 effect failed: ${err.message}`));
    }
  });

  // ========== ADDITIONAL DOWNLOADERS ==========

  app.get("/api/pinterest/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }
      if (!url.includes("pinterest.com") && !url.includes("pin.it")) {
        return res.status(400).json(error("Invalid Pinterest URL"));
      }
      const response = await axios.get(url, { timeout: 15000, headers: SCRAPER_HEADERS, maxRedirects: 5 });
      const $ = cheerio.load(response.data);
      const ogImage = $('meta[property="og:image"]').attr("content") || null;
      const ogVideo = $('meta[property="og:video"]').attr("content") || $('meta[property="og:video:url"]').attr("content") || null;
      const title = $('meta[property="og:title"]').attr("content") || "Pinterest Media";
      const description = $('meta[property="og:description"]').attr("content") || null;
      const downloads: any[] = [];
      if (ogVideo) downloads.push({ type: "video", quality: "HD", downloadUrl: ogVideo });
      if (ogImage) downloads.push({ type: "image", quality: "HD", downloadUrl: ogImage });
      res.json(success({
        platform: "Pinterest",
        url,
        title,
        description,
        thumbnail: ogImage,
        downloads: downloads.length > 0 ? downloads : null,
        downloadUrl: downloads[0]?.downloadUrl || null,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Pinterest download failed: ${err.message}`));
    }
  });

  app.get("/api/threads/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }
      if (!url.includes("threads.net")) {
        return res.status(400).json(error("Invalid Threads URL"));
      }
      const response = await axios.get(url, { timeout: 15000, headers: SCRAPER_HEADERS, maxRedirects: 5 });
      const $ = cheerio.load(response.data);
      const ogImage = $('meta[property="og:image"]').attr("content") || null;
      const ogVideo = $('meta[property="og:video"]').attr("content") || $('meta[property="og:video:url"]').attr("content") || null;
      const title = $('meta[property="og:title"]').attr("content") || "Threads Media";
      const description = $('meta[property="og:description"]').attr("content") || null;
      const downloads: any[] = [];
      if (ogVideo) downloads.push({ type: "video", quality: "HD", downloadUrl: ogVideo });
      if (ogImage) downloads.push({ type: "image", quality: "HD", downloadUrl: ogImage });
      res.json(success({
        platform: "Threads",
        url,
        title,
        description,
        thumbnail: ogImage,
        downloads: downloads.length > 0 ? downloads : null,
        downloadUrl: downloads[0]?.downloadUrl || null,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Threads download failed: ${err.message}`));
    }
  });

  app.get("/api/spotify/info", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }
      if (!url.includes("spotify.com")) {
        return res.status(400).json(error("Invalid Spotify URL"));
      }
      const response = await axios.get(url, { timeout: 15000, headers: SCRAPER_HEADERS, maxRedirects: 5 });
      const $ = cheerio.load(response.data);
      const title = $('meta[property="og:title"]').attr("content") || null;
      const description = $('meta[property="og:description"]').attr("content") || null;
      const image = $('meta[property="og:image"]').attr("content") || null;
      const audio = $('meta[property="og:audio"]').attr("content") || null;
      const type = $('meta[property="og:type"]').attr("content") || null;
      res.json(success({
        platform: "Spotify",
        url,
        title,
        description,
        image,
        audio,
        type,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Spotify info fetch failed: ${err.message}`));
    }
  });

  app.get("/api/soundcloud/info", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }
      if (!url.includes("soundcloud.com")) {
        return res.status(400).json(error("Invalid SoundCloud URL"));
      }
      const response = await axios.get(url, { timeout: 15000, headers: SCRAPER_HEADERS, maxRedirects: 5 });
      const $ = cheerio.load(response.data);
      const title = $('meta[property="og:title"]').attr("content") || null;
      const description = $('meta[property="og:description"]').attr("content") || null;
      const image = $('meta[property="og:image"]').attr("content") || null;
      const audio = $('meta[property="og:audio"]').attr("content") || null;
      const type = $('meta[property="og:type"]').attr("content") || null;
      res.json(success({
        platform: "SoundCloud",
        url,
        title,
        description,
        image,
        audio,
        type,
      }));
    } catch (err: any) {
      res.status(500).json(error(`SoundCloud info fetch failed: ${err.message}`));
    }
  });

  // ========== MEMES & FUN (EXPANDED) ==========

  app.get("/api/fun/meme", async (_req, res) => {
    try {
      const response = await axios.get("https://meme-api.com/gimme", { timeout: 10000 });
      const d = response.data;
      res.json(success({
        title: d.title,
        url: d.url,
        subreddit: d.subreddit,
        author: d.author,
        ups: d.ups,
        nsfw: d.nsfw,
        postLink: d.postLink,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Meme fetch failed: ${err.message}`));
    }
  });

  app.get("/api/fun/dogfact", (_req, res) => {
    const facts = [
      "Dogs have a sense of time and can tell when it's time for walks or meals.",
      "A dog's nose print is unique, much like a human fingerprint.",
      "Dogs can understand up to 250 words and gestures.",
      "The Basenji is the only breed that doesn't bark.",
      "Dogs dream just like humans and experience REM sleep.",
      "A dog's sense of smell is 10,000 to 100,000 times more sensitive than a human's.",
      "Greyhounds can run up to 45 miles per hour.",
      "Dogs have three eyelids, including one to keep their eyes moist.",
      "The tallest dog ever was a Great Dane named Zeus who stood 44 inches tall.",
      "Dogs can be trained to detect diseases like cancer and diabetes.",
      "Puppies are born blind and deaf, relying on their sense of touch.",
      "A wagging tail doesn't always mean a dog is happy.",
      "Dogs curl up in a ball when sleeping to protect their organs.",
      "The Norwegian Lundehund has six toes on each foot.",
      "Dogs' paws can smell like corn chips due to bacteria.",
      "A one-year-old dog is as physically mature as a 15-year-old human.",
      "Dogs can see in color, but not as vividly as humans.",
      "The Saluki is the world's oldest known dog breed.",
      "Dogs can hear sounds four times farther away than humans.",
      "Chocolate is toxic to dogs because they can't metabolize theobromine.",
    ];
    const fact = facts[Math.floor(Math.random() * facts.length)];
    res.json(success({ fact }));
  });

  app.get("/api/fun/catfact", (_req, res) => {
    const facts = [
      "Cats spend 70% of their lives sleeping.",
      "A group of cats is called a clowder.",
      "Cats have over 20 vocalizations, including the purr.",
      "A cat's hearing is much more sensitive than a dog's or human's.",
      "Cats can rotate their ears 180 degrees.",
      "The longest cat ever measured was 48.5 inches long.",
      "Cats have a specialized collarbone that allows them to always land on their feet.",
      "A cat's purr vibrates at a frequency that promotes bone density and healing.",
      "Cats can jump up to six times their length.",
      "Ancient Egyptians worshipped cats and mourned them when they died.",
      "Cats have whiskers on the backs of their front legs.",
      "A cat has 230 bones, while a human has 206.",
      "Cats can't taste sweetness.",
      "The first cat in space was a French cat named Felicette in 1963.",
      "Cats use their whiskers to detect changes in air currents.",
      "A cat can run up to 30 miles per hour.",
      "Cats spend about 30-50% of their day grooming themselves.",
      "The oldest known pet cat was found in a 9,500-year-old grave on Cyprus.",
      "Cats have a third eyelid called a nictitating membrane.",
      "A house cat's genome is 95.6% tiger.",
    ];
    const fact = facts[Math.floor(Math.random() * facts.length)];
    res.json(success({ fact }));
  });

  app.get("/api/fun/pickup", (_req, res) => {
    const lines = [
      "Are you a magician? Because whenever I look at you, everyone else disappears.",
      "Do you have a map? I just got lost in your eyes.",
      "Is your name Google? Because you have everything I've been searching for.",
      "Are you a parking ticket? Because you've got 'fine' written all over you.",
      "Do you believe in love at first sight, or should I walk by again?",
      "If you were a vegetable, you'd be a cute-cumber.",
      "Are you a campfire? Because you're hot and I want s'more.",
      "Do you have a Band-Aid? Because I just scraped my knee falling for you.",
      "Is your dad a boxer? Because you're a knockout!",
      "Are you a time traveler? Because I can see you in my future.",
      "If beauty were time, you'd be an eternity.",
      "Do you have a sunburn, or are you always this hot?",
      "I must be a snowflake, because I've fallen for you.",
      "Are you Wi-Fi? Because I'm feeling a connection.",
      "If you were a triangle, you'd be acute one.",
      "Do you have a pencil? Because I want to erase your past and write our future.",
      "Are you a bank loan? Because you've got my interest.",
      "Is there an airport nearby, or is that just my heart taking off?",
      "I'm not a photographer, but I can picture us together.",
      "Are you a dictionary? Because you add meaning to my life.",
    ];
    const line = lines[Math.floor(Math.random() * lines.length)];
    res.json(success({ pickup_line: line }));
  });

  app.get("/api/fun/8ball", (req, res) => {
    const question = req.query.question as string;
    if (!question) {
      return res.status(400).json(error("Missing required parameter: question"));
    }
    const answers = [
      "It is certain.", "It is decidedly so.", "Without a doubt.",
      "Yes definitely.", "You may rely on it.", "As I see it, yes.",
      "Most likely.", "Outlook good.", "Yes.",
      "Signs point to yes.", "Reply hazy, try again.", "Ask again later.",
      "Better not tell you now.", "Cannot predict now.", "Concentrate and ask again.",
      "Don't count on it.", "My reply is no.", "My sources say no.",
      "Outlook not so good.", "Very doubtful.",
    ];
    const answer = answers[Math.floor(Math.random() * answers.length)];
    res.json(success({ question, answer }));
  });

  app.get("/api/fun/truth", (_req, res) => {
    const truths = [
      "What is your biggest fear?",
      "What is the most embarrassing thing you've ever done?",
      "What is your biggest secret?",
      "Have you ever lied to your best friend?",
      "What is the worst thing you've ever said to someone?",
      "Have you ever cheated on a test?",
      "What is the most childish thing you still do?",
      "What is your guilty pleasure?",
      "Have you ever pretended to be sick to skip work or school?",
      "What is the last lie you told?",
      "What is the most embarrassing thing in your search history?",
      "Have you ever stolen anything?",
      "What is the weirdest dream you've ever had?",
      "What is the most embarrassing song on your playlist?",
      "Have you ever had a crush on a friend's partner?",
      "What is the worst date you've ever been on?",
      "What is something you've never told anyone?",
      "Have you ever re-gifted a present?",
      "What is the longest you've gone without showering?",
      "What is the most trouble you've ever been in?",
    ];
    const truth = truths[Math.floor(Math.random() * truths.length)];
    res.json(success({ truth }));
  });

  app.get("/api/fun/dare", (_req, res) => {
    const dares = [
      "Do 20 push-ups right now.",
      "Let someone post anything on your social media.",
      "Speak in an accent for the next 10 minutes.",
      "Show the last 5 photos in your camera roll.",
      "Do your best impression of a celebrity.",
      "Text your crush right now.",
      "Eat a spoonful of a condiment of someone else's choice.",
      "Do a cartwheel or attempt one.",
      "Let someone go through your phone for 1 minute.",
      "Sing the chorus of your favorite song out loud.",
      "Talk without closing your mouth for 3 minutes.",
      "Do a plank for 1 minute.",
      "Post an embarrassing selfie on social media.",
      "Dance with no music for 1 minute.",
      "Let someone draw on your face with a marker.",
      "Do your best robot dance.",
      "Speak in a whisper for the next 5 minutes.",
      "Try to lick your elbow.",
      "Do your best animal impression.",
      "Hold an ice cube in your hand until it melts.",
    ];
    const dare = dares[Math.floor(Math.random() * dares.length)];
    res.json(success({ dare }));
  });

  app.get("/api/fun/riddle", (_req, res) => {
    const riddles = [
      { riddle: "What has keys but no locks?", answer: "A piano." },
      { riddle: "What has hands but can't clap?", answer: "A clock." },
      { riddle: "What has a head and a tail but no body?", answer: "A coin." },
      { riddle: "What gets wetter the more it dries?", answer: "A towel." },
      { riddle: "What can travel around the world while staying in a corner?", answer: "A stamp." },
      { riddle: "What has an eye but cannot see?", answer: "A needle." },
      { riddle: "What has teeth but cannot bite?", answer: "A comb." },
      { riddle: "What can you catch but not throw?", answer: "A cold." },
      { riddle: "What goes up but never comes down?", answer: "Your age." },
      { riddle: "What has a neck but no head?", answer: "A bottle." },
      { riddle: "What is full of holes but still holds water?", answer: "A sponge." },
      { riddle: "What can you break without touching it?", answer: "A promise." },
      { riddle: "What building has the most stories?", answer: "A library." },
      { riddle: "What invention lets you look right through a wall?", answer: "A window." },
      { riddle: "What has words but never speaks?", answer: "A book." },
      { riddle: "What runs but never walks?", answer: "Water." },
      { riddle: "What has a thumb and four fingers but is not alive?", answer: "A glove." },
      { riddle: "What can fill a room but takes up no space?", answer: "Light." },
      { riddle: "What has legs but doesn't walk?", answer: "A table." },
      { riddle: "What is always in front of you but can't be seen?", answer: "The future." },
    ];
    const riddle = riddles[Math.floor(Math.random() * riddles.length)];
    res.json(success(riddle));
  });

  app.get("/api/fun/would-you-rather", (_req, res) => {
    const questions = [
      { option_a: "Be able to fly", option_b: "Be able to read minds" },
      { option_a: "Live without music", option_b: "Live without movies" },
      { option_a: "Be the funniest person in a room", option_b: "Be the smartest" },
      { option_a: "Have unlimited money", option_b: "Have unlimited time" },
      { option_a: "Live in the past", option_b: "Live in the future" },
      { option_a: "Always be slightly cold", option_b: "Always be slightly hot" },
      { option_a: "Only eat sweet food", option_b: "Only eat savory food" },
      { option_a: "Be invisible", option_b: "Be able to teleport" },
      { option_a: "Know how you will die", option_b: "Know when you will die" },
      { option_a: "Never use social media again", option_b: "Never watch another movie or TV show" },
      { option_a: "Be a famous actor", option_b: "Be a famous musician" },
      { option_a: "Have super strength", option_b: "Have super speed" },
      { option_a: "Live without the internet", option_b: "Live without AC and heating" },
      { option_a: "Be able to speak all languages", option_b: "Be able to talk to animals" },
      { option_a: "Have a rewind button for your life", option_b: "Have a pause button for your life" },
      { option_a: "Always be 10 minutes late", option_b: "Always be 20 minutes early" },
      { option_a: "Lose all your money and valuables", option_b: "Lose all the pictures you have ever taken" },
      { option_a: "Be able to control fire", option_b: "Be able to control water" },
      { option_a: "Never eat your favorite food again", option_b: "Only eat your favorite food forever" },
      { option_a: "Have a personal chef", option_b: "Have a personal driver" },
    ];
    const q = questions[Math.floor(Math.random() * questions.length)];
    res.json(success({ question: `Would you rather: ${q.option_a} OR ${q.option_b}?`, option_a: q.option_a, option_b: q.option_b }));
  });

  // ========== MUSIC ENDPOINT ==========

  app.get("/api/lyrics", async (req, res) => {
    try {
      const title = req.query.title as string;
      if (!title) {
        return res.status(400).json(error("Missing required parameter: title"));
      }
      const artist = (req.query.artist as string) || "";
      const searchArtist = artist || "Unknown";
      const response = await axios.get(`https://api.lyrics.ovh/v1/${encodeURIComponent(searchArtist)}/${encodeURIComponent(title)}`, { timeout: 15000 });
      res.json(success({
        title,
        artist: artist || null,
        lyrics: response.data.lyrics,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Lyrics fetch failed: ${err.message}`));
    }
  });

  // ========== EDUCATION ENDPOINTS ==========

  app.get("/api/country", async (req, res) => {
    try {
      const name = req.query.name as string;
      if (!name) {
        return res.status(400).json(error("Missing required parameter: name"));
      }
      const response = await axios.get(`https://restcountries.com/v3.1/name/${encodeURIComponent(name)}`, { timeout: 10000 });
      const c = response.data[0];
      res.json(success({
        name: c.name?.common,
        officialName: c.name?.official,
        capital: c.capital?.[0] || null,
        population: c.population,
        area: c.area,
        languages: c.languages || null,
        currencies: c.currencies || null,
        flag: c.flag,
        flagImage: c.flags?.png || null,
        region: c.region,
        subregion: c.subregion,
        timezones: c.timezones,
        continent: c.continents?.[0] || null,
        borders: c.borders || [],
        callingCode: c.idd?.root ? `${c.idd.root}${c.idd.suffixes?.[0] || ""}` : null,
      }));
    } catch (err: any) {
      if (err.response?.status === 404) {
        return res.status(404).json(error("Country not found"));
      }
      res.status(500).json(error(`Country info fetch failed: ${err.message}`));
    }
  });

  app.get("/api/math", (req, res) => {
    try {
      const expression = req.query.expression as string;
      if (!expression) {
        return res.status(400).json(error("Missing required parameter: expression"));
      }
      const sanitized = expression.replace(/\s/g, "");
      if (!/^[\d+\-*/().%^eE,piPIsqrtabsceilfloorlogroundminmaxpowsincostan]+$/.test(sanitized)) {
        return res.status(400).json(error("Invalid expression. Only numbers, operators (+,-,*,/,^,%), parentheses, and Math functions are allowed."));
      }
      const mathExpr = sanitized
        .replace(/\^/g, "**")
        .replace(/pi/gi, "Math.PI")
        .replace(/e(?!xp)/gi, "Math.E")
        .replace(/sqrt/gi, "Math.sqrt")
        .replace(/abs/gi, "Math.abs")
        .replace(/ceil/gi, "Math.ceil")
        .replace(/floor/gi, "Math.floor")
        .replace(/round/gi, "Math.round")
        .replace(/log/gi, "Math.log")
        .replace(/sin/gi, "Math.sin")
        .replace(/cos/gi, "Math.cos")
        .replace(/tan/gi, "Math.tan")
        .replace(/min/gi, "Math.min")
        .replace(/max/gi, "Math.max")
        .replace(/pow/gi, "Math.pow");
      const result = new Function(`"use strict"; return (${mathExpr})`)();
      if (typeof result !== "number" || !isFinite(result)) {
        return res.status(400).json(error("Expression did not evaluate to a finite number"));
      }
      res.json(success({ expression, result }));
    } catch (err: any) {
      res.status(400).json(error(`Math evaluation failed: ${err.message}`));
    }
  });

  app.get("/api/periodic-table", (req, res) => {
    try {
      const element = req.query.element as string;
      if (!element) {
        return res.status(400).json(error("Missing required parameter: element"));
      }
      const elements: Record<string, { name: string; symbol: string; number: number; mass: number; category: string; description: string }> = {
        hydrogen: { name: "Hydrogen", symbol: "H", number: 1, mass: 1.008, category: "Nonmetal", description: "Lightest element, most abundant in the universe." },
        helium: { name: "Helium", symbol: "He", number: 2, mass: 4.003, category: "Noble Gas", description: "Second lightest element, used in balloons and cryogenics." },
        lithium: { name: "Lithium", symbol: "Li", number: 3, mass: 6.941, category: "Alkali Metal", description: "Lightest metal, used in batteries." },
        beryllium: { name: "Beryllium", symbol: "Be", number: 4, mass: 9.012, category: "Alkaline Earth Metal", description: "Lightweight metal used in aerospace." },
        boron: { name: "Boron", symbol: "B", number: 5, mass: 10.81, category: "Metalloid", description: "Used in glass, ceramics, and detergents." },
        carbon: { name: "Carbon", symbol: "C", number: 6, mass: 12.011, category: "Nonmetal", description: "Basis of organic chemistry, found in all life." },
        nitrogen: { name: "Nitrogen", symbol: "N", number: 7, mass: 14.007, category: "Nonmetal", description: "Makes up 78% of Earth's atmosphere." },
        oxygen: { name: "Oxygen", symbol: "O", number: 8, mass: 15.999, category: "Nonmetal", description: "Essential for respiration, 21% of atmosphere." },
        fluorine: { name: "Fluorine", symbol: "F", number: 9, mass: 18.998, category: "Halogen", description: "Most reactive element, used in toothpaste." },
        neon: { name: "Neon", symbol: "Ne", number: 10, mass: 20.180, category: "Noble Gas", description: "Used in neon signs and lighting." },
        sodium: { name: "Sodium", symbol: "Na", number: 11, mass: 22.990, category: "Alkali Metal", description: "Highly reactive metal, component of table salt." },
        magnesium: { name: "Magnesium", symbol: "Mg", number: 12, mass: 24.305, category: "Alkaline Earth Metal", description: "Light structural metal, essential for plants." },
        aluminum: { name: "Aluminum", symbol: "Al", number: 13, mass: 26.982, category: "Post-Transition Metal", description: "Most abundant metal in Earth's crust." },
        silicon: { name: "Silicon", symbol: "Si", number: 14, mass: 28.086, category: "Metalloid", description: "Used in computer chips and semiconductors." },
        phosphorus: { name: "Phosphorus", symbol: "P", number: 15, mass: 30.974, category: "Nonmetal", description: "Essential for DNA and energy transfer in cells." },
        sulfur: { name: "Sulfur", symbol: "S", number: 16, mass: 32.065, category: "Nonmetal", description: "Used in fertilizers and sulfuric acid production." },
        chlorine: { name: "Chlorine", symbol: "Cl", number: 17, mass: 35.453, category: "Halogen", description: "Used in water purification and disinfection." },
        argon: { name: "Argon", symbol: "Ar", number: 18, mass: 39.948, category: "Noble Gas", description: "Used in welding and incandescent light bulbs." },
        potassium: { name: "Potassium", symbol: "K", number: 19, mass: 39.098, category: "Alkali Metal", description: "Essential nutrient, important for nerve function." },
        calcium: { name: "Calcium", symbol: "Ca", number: 20, mass: 40.078, category: "Alkaline Earth Metal", description: "Essential for bones and teeth." },
        scandium: { name: "Scandium", symbol: "Sc", number: 21, mass: 44.956, category: "Transition Metal", description: "Used in aerospace alloys and sports equipment." },
        titanium: { name: "Titanium", symbol: "Ti", number: 22, mass: 47.867, category: "Transition Metal", description: "Strong, lightweight metal used in aerospace." },
        vanadium: { name: "Vanadium", symbol: "V", number: 23, mass: 50.942, category: "Transition Metal", description: "Used in steel alloys for tools and springs." },
        chromium: { name: "Chromium", symbol: "Cr", number: 24, mass: 51.996, category: "Transition Metal", description: "Used in stainless steel and chrome plating." },
        manganese: { name: "Manganese", symbol: "Mn", number: 25, mass: 54.938, category: "Transition Metal", description: "Used in steel production and batteries." },
        iron: { name: "Iron", symbol: "Fe", number: 26, mass: 55.845, category: "Transition Metal", description: "Most used metal, essential for blood hemoglobin." },
        cobalt: { name: "Cobalt", symbol: "Co", number: 27, mass: 58.933, category: "Transition Metal", description: "Used in batteries, alloys, and blue pigments." },
        nickel: { name: "Nickel", symbol: "Ni", number: 28, mass: 58.693, category: "Transition Metal", description: "Used in coins, stainless steel, and batteries." },
        copper: { name: "Copper", symbol: "Cu", number: 29, mass: 63.546, category: "Transition Metal", description: "Excellent conductor, used in wiring and plumbing." },
        zinc: { name: "Zinc", symbol: "Zn", number: 30, mass: 65.38, category: "Transition Metal", description: "Used in galvanizing steel and in batteries." },
      };
      const key = element.toLowerCase().trim();
      let found = elements[key];
      if (!found) {
        found = Object.values(elements).find(e => e.symbol.toLowerCase() === key || e.number === parseInt(key)) || undefined as any;
      }
      if (!found) {
        return res.status(404).json(error(`Element '${element}' not found. Try name, symbol, or atomic number (1-30).`));
      }
      res.json(success(found));
    } catch (err: any) {
      res.status(500).json(error(`Periodic table lookup failed: ${err.message}`));
    }
  });

  app.get("/api/numberfact", async (req, res) => {
    try {
      const number = req.query.number as string;
      if (!number) {
        return res.status(400).json(error("Missing required parameter: number"));
      }
      const response = await axios.get(`http://numbersapi.com/${encodeURIComponent(number)}?json`, { timeout: 10000 });
      res.json(success({
        number: response.data.number,
        text: response.data.text,
        type: response.data.type,
        found: response.data.found,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Number fact fetch failed: ${err.message}`));
    }
  });

  // ========== SEARCH (EXPANDED) ==========

  app.get("/api/search/github", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=10`, {
        timeout: 10000,
        headers: { "User-Agent": "SilvaAPI/1.0", Accept: "application/vnd.github.v3+json" },
      });
      const repos = response.data.items?.map((r: any) => ({
        name: r.full_name,
        description: r.description,
        stars: r.stargazers_count,
        forks: r.forks_count,
        language: r.language,
        url: r.html_url,
        topics: r.topics?.slice(0, 5),
        updated_at: r.updated_at,
      })) || [];
      res.json(success({ total_count: response.data.total_count, repos }));
    } catch (err: any) {
      res.status(500).json(error(`GitHub search failed: ${err.message}`));
    }
  });

  app.get("/api/search/npm", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=10`, { timeout: 10000 });
      const packages = response.data.objects?.map((o: any) => ({
        name: o.package?.name,
        version: o.package?.version,
        description: o.package?.description,
        keywords: o.package?.keywords?.slice(0, 5),
        author: o.package?.author?.name || null,
        url: o.package?.links?.npm || null,
        repository: o.package?.links?.repository || null,
      })) || [];
      res.json(success({ total: response.data.total, packages }));
    } catch (err: any) {
      res.status(500).json(error(`NPM search failed: ${err.message}`));
    }
  });

  app.get("/api/search/news", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 10) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ query: q, count: articles.length, articles }));
    } catch (err: any) {
      res.status(500).json(error(`News search failed: ${err.message}`));
    }
  });

  // ========== NETWORK (EXPANDED) ==========

  app.get("/api/tools/dns", async (req, res) => {
    try {
      const domain = req.query.domain as string;
      if (!domain) {
        return res.status(400).json(error("Missing required parameter: domain"));
      }
      const results: any = { domain };
      try { results.A = await dns.resolve4(domain); } catch { results.A = []; }
      try { results.AAAA = await dns.resolve6(domain); } catch { results.AAAA = []; }
      try { results.MX = await dns.resolveMx(domain); } catch { results.MX = []; }
      try { results.TXT = await dns.resolveTxt(domain); } catch { results.TXT = []; }
      try { results.NS = await dns.resolveNs(domain); } catch { results.NS = []; }
      try { results.CNAME = await dns.resolveCname(domain); } catch { results.CNAME = []; }
      res.json(success(results));
    } catch (err: any) {
      res.status(500).json(error(`DNS lookup failed: ${err.message}`));
    }
  });

  app.get("/api/tools/whois", async (req, res) => {
    try {
      const domain = req.query.domain as string;
      if (!domain) {
        return res.status(400).json(error("Missing required parameter: domain"));
      }
      const dnsResults: any = { domain };
      try { dnsResults.A = await dns.resolve4(domain); } catch { dnsResults.A = []; }
      try { dnsResults.NS = await dns.resolveNs(domain); } catch { dnsResults.NS = []; }
      try { dnsResults.MX = await dns.resolveMx(domain); } catch { dnsResults.MX = []; }
      let whoisData: any = null;
      try {
        const whoisRes = await axios.get(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { timeout: 10000 });
        const d = whoisRes.data;
        whoisData = {
          name: d.ldhName,
          status: d.status,
          events: d.events?.map((e: any) => ({ action: e.eventAction, date: e.eventDate })),
          nameservers: d.nameservers?.map((ns: any) => ns.ldhName),
          registrar: d.entities?.find((e: any) => e.roles?.includes("registrar"))?.vcardArray?.[1]?.find((v: any) => v[0] === "fn")?.[3] || null,
        };
      } catch { }
      res.json(success({ ...dnsResults, whois: whoisData }));
    } catch (err: any) {
      res.status(500).json(error(`WHOIS lookup failed: ${err.message}`));
    }
  });

  app.get("/api/tools/ping", async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json(error("Missing required parameter: url"));
      }
      let targetUrl = url;
      if (!url.startsWith("http")) targetUrl = `https://${url}`;
      const start = Date.now();
      try {
        const response = await axios.head(targetUrl, { timeout: 10000, headers: SCRAPER_HEADERS, maxRedirects: 5 });
        const responseTime = Date.now() - start;
        res.json(success({
          url: targetUrl,
          status: response.status,
          statusText: response.statusText,
          responseTime: `${responseTime}ms`,
          headers: {
            server: response.headers["server"] || null,
            contentType: response.headers["content-type"] || null,
            poweredBy: response.headers["x-powered-by"] || null,
          },
        }));
      } catch (pingErr: any) {
        const responseTime = Date.now() - start;
        res.json(success({
          url: targetUrl,
          status: pingErr.response?.status || "unreachable",
          statusText: pingErr.response?.statusText || pingErr.code || "Connection failed",
          responseTime: `${responseTime}ms`,
          headers: null,
        }));
      }
    } catch (err: any) {
      res.status(500).json(error(`Ping failed: ${err.message}`));
    }
  });

  app.get("/api/tools/ssl", async (req, res) => {
    try {
      const domain = req.query.domain as string;
      if (!domain) {
        return res.status(400).json(error("Missing required parameter: domain"));
      }
      const sslInfo = await new Promise<any>((resolve, reject) => {
        const socket = tls.connect(443, domain, { servername: domain }, () => {
          const cert = (socket as any).getPeerCertificate();
          const protocol = socket.getProtocol();
          const cipher = socket.getCipher();
          socket.end();
          resolve({
            domain,
            subject: cert.subject,
            issuer: cert.issuer ? { organization: cert.issuer.O, commonName: cert.issuer.CN } : null,
            valid_from: cert.valid_from,
            valid_to: cert.valid_to,
            serialNumber: cert.serialNumber,
            fingerprint: cert.fingerprint,
            protocol,
            cipher: cipher ? { name: cipher.name, version: cipher.version } : null,
          });
        });
        socket.setTimeout(10000);
        socket.on("timeout", () => { socket.destroy(); reject(new Error("Connection timed out")); });
        socket.on("error", (err) => reject(err));
      });
      res.json(success(sslInfo));
    } catch (err: any) {
      res.status(500).json(error(`SSL check failed: ${err.message}`));
    }
  });

  // ========== TEXT TOOLS ==========

  app.get("/api/tools/text-count", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      const words = text.trim().split(/\s+/).filter(w => w.length > 0).length;
      const characters = text.length;
      const charactersNoSpaces = text.replace(/\s/g, "").length;
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
      const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0).length;
      const lines = text.split("\n").length;
      res.json(success({
        text: text.substring(0, 100) + (text.length > 100 ? "..." : ""),
        words,
        characters,
        charactersNoSpaces,
        sentences,
        paragraphs,
        lines,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Text count failed: ${err.message}`));
    }
  });

  app.get("/api/tools/text-case", (req, res) => {
    try {
      const text = req.query.text as string;
      const to = req.query.to as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      if (!to) {
        return res.status(400).json(error("Missing required parameter: to"));
      }
      const validCases = ["upper", "lower", "title", "sentence", "camel", "snake", "kebab", "pascal"];
      if (!validCases.includes(to)) {
        return res.status(400).json(error(`Invalid case type. Valid: ${validCases.join(", ")}`));
      }
      let converted = text;
      const words = text.toLowerCase().split(/[\s_\-]+/);
      switch (to) {
        case "upper": converted = text.toUpperCase(); break;
        case "lower": converted = text.toLowerCase(); break;
        case "title": converted = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "); break;
        case "sentence": converted = text.charAt(0).toUpperCase() + text.slice(1).toLowerCase(); break;
        case "camel": converted = words.map((w, i) => i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(""); break;
        case "snake": converted = words.join("_"); break;
        case "kebab": converted = words.join("-"); break;
        case "pascal": converted = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(""); break;
      }
      res.json(success({ original: text, converted, type: to }));
    } catch (err: any) {
      res.status(500).json(error(`Text case conversion failed: ${err.message}`));
    }
  });

  app.get("/api/tools/text-reverse", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      res.json(success({ original: text, reversed: text.split("").reverse().join("") }));
    } catch (err: any) {
      res.status(500).json(error(`Text reverse failed: ${err.message}`));
    }
  });

  app.get("/api/tools/text-slug", (req, res) => {
    try {
      const text = req.query.text as string;
      if (!text) {
        return res.status(400).json(error("Missing required parameter: text"));
      }
      const slug = text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "");
      res.json(success({ original: text, slug }));
    } catch (err: any) {
      res.status(500).json(error(`Text slug failed: ${err.message}`));
    }
  });

  // ========== NEWS ENDPOINTS (EXPANDED) ==========

  app.get("/api/news/trending", async (req, res) => {
    try {
      const country = (req.query.country as string) || "US";
      const lang = (req.query.lang as string) || "en";
      const response = await axios.get(`https://news.google.com/rss?hl=${lang}&gl=${country}&ceid=${country}:${lang}`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 20) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ country, language: lang, count: articles.length, articles }));
    } catch (err: any) {
      res.status(500).json(error(`Trending news failed: ${err.message}`));
    }
  });

  app.get("/api/news/category", async (req, res) => {
    try {
      const category = (req.query.category as string) || "technology";
      const country = (req.query.country as string) || "US";
      const lang = (req.query.lang as string) || "en";
      const validCategories = ["world", "nation", "business", "technology", "entertainment", "sports", "science", "health"];
      const catLower = category.toLowerCase();
      if (!validCategories.includes(catLower)) {
        return res.status(400).json(error(`Invalid category. Valid: ${validCategories.join(", ")}`));
      }
      const topicMap: Record<string, string> = {
        world: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx1YlY4U0FtVnVHZ0pWVXlnQVAB",
        nation: "CAAqIggKIhxDQkFTRHdvSkwyMHZNR2RtY0hNUUFoSUNaVzRvQUFQAQ",
        business: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pWVXlnQVAB",
        technology: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtVnVHZ0pWVXlnQVAB",
        entertainment: "CAAqJggKIiBDQkFTRWdvSUwyMHZNREpxYW5RU0FtVnVHZ0pWVXlnQVAB",
        sports: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB",
        science: "CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp0Y1RjU0FtVnVHZ0pWVXlnQVAB",
        health: "CAAqIQgKIhtDQkFTRGdvSUwyMHZNR3QwTlRFU0FtVnVLQUFQAQ",
      };
      const topicId = topicMap[catLower];
      const response = await axios.get(`https://news.google.com/rss/topics/${topicId}?hl=${lang}&gl=${country}&ceid=${country}:${lang}`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 15) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ category: catLower, country, count: articles.length, articles }));
    } catch (err: any) {
      res.status(500).json(error(`Category news failed: ${err.message}`));
    }
  });

  app.get("/api/news/headlines", async (req, res) => {
    try {
      const country = (req.query.country as string) || "US";
      const lang = (req.query.lang as string) || "en";
      const response = await axios.get(`https://news.google.com/rss?hl=${lang}&gl=${country}&ceid=${country}:${lang}`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 10) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ country, language: lang, type: "top_headlines", count: articles.length, headlines: articles }));
    } catch (err: any) {
      res.status(500).json(error(`Headlines failed: ${err.message}`));
    }
  });

  app.get("/api/news/topic", async (req, res) => {
    try {
      const topic = req.query.topic as string;
      if (!topic) {
        return res.status(400).json(error("Missing required parameter: topic"));
      }
      const country = (req.query.country as string) || "US";
      const lang = (req.query.lang as string) || "en";
      const response = await axios.get(`https://news.google.com/rss/search?q=${encodeURIComponent(topic)}&hl=${lang}&gl=${country}&ceid=${country}:${lang}`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 15) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ topic, country, count: articles.length, articles }));
    } catch (err: any) {
      res.status(500).json(error(`Topic news failed: ${err.message}`));
    }
  });

  // ========== SPORTS ENDPOINTS ==========

  app.get("/api/sports/football/leagues", async (req, res) => {
    try {
      const response = await axios.get("https://www.thesportsdb.com/api/v1/json/3/all_leagues.php", {
        timeout: 10000,
      });
      const leagues = (response.data.leagues || []).filter((l: any) => l.strSport === "Soccer").slice(0, 30).map((l: any) => ({
        id: l.idLeague,
        name: l.strLeague,
        sport: l.strSport,
        country: l.strCountry || null,
      }));
      res.json(success({ count: leagues.length, leagues }));
    } catch (err: any) {
      res.status(500).json(error(`Football leagues failed: ${err.message}`));
    }
  });

  app.get("/api/sports/football/team", async (req, res) => {
    try {
      const name = req.query.name as string;
      if (!name) {
        return res.status(400).json(error("Missing required parameter: name"));
      }
      const response = await axios.get(`https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=${encodeURIComponent(name)}`, {
        timeout: 10000,
      });
      const teams = (response.data.teams || []).map((t: any) => ({
        id: t.idTeam,
        name: t.strTeam,
        alternateName: t.strAlternate || null,
        league: t.strLeague,
        country: t.strCountry,
        stadium: t.strStadium || null,
        stadiumCapacity: t.intStadiumCapacity || null,
        website: t.strWebsite || null,
        badge: t.strBadge || null,
        jersey: t.strJersey || null,
        banner: t.strBanner || null,
        description: t.strDescriptionEN ? t.strDescriptionEN.substring(0, 500) : null,
        formedYear: t.intFormedYear || null,
      }));
      res.json(success({ query: name, count: teams.length, teams }));
    } catch (err: any) {
      res.status(500).json(error(`Team search failed: ${err.message}`));
    }
  });

  app.get("/api/sports/football/player", async (req, res) => {
    try {
      const name = req.query.name as string;
      if (!name) {
        return res.status(400).json(error("Missing required parameter: name"));
      }
      const response = await axios.get(`https://www.thesportsdb.com/api/v1/json/3/searchplayers.php?p=${encodeURIComponent(name)}`, {
        timeout: 10000,
      });
      const players = (response.data.player || []).slice(0, 10).map((p: any) => ({
        id: p.idPlayer,
        name: p.strPlayer,
        nationality: p.strNationality || null,
        team: p.strTeam || null,
        sport: p.strSport || null,
        position: p.strPosition || null,
        dateBorn: p.dateBorn || null,
        height: p.strHeight || null,
        weight: p.strWeight || null,
        description: p.strDescriptionEN ? p.strDescriptionEN.substring(0, 500) : null,
        thumbnail: p.strThumb || null,
        cutout: p.strCutout || null,
      }));
      res.json(success({ query: name, count: players.length, players }));
    } catch (err: any) {
      res.status(500).json(error(`Player search failed: ${err.message}`));
    }
  });

  app.get("/api/sports/events", async (req, res) => {
    try {
      const league = req.query.league as string;
      const season = (req.query.season as string) || "2024-2025";
      if (!league) {
        return res.status(400).json(error("Missing required parameter: league (league ID)"));
      }
      const response = await axios.get(`https://www.thesportsdb.com/api/v1/json/3/eventsseason.php?id=${encodeURIComponent(league)}&s=${encodeURIComponent(season)}`, {
        timeout: 10000,
      });
      const events = (response.data.events || []).slice(0, 20).map((e: any) => ({
        id: e.idEvent,
        event: e.strEvent,
        date: e.dateEvent,
        time: e.strTime || null,
        homeTeam: e.strHomeTeam,
        awayTeam: e.strAwayTeam,
        homeScore: e.intHomeScore,
        awayScore: e.intAwayScore,
        league: e.strLeague,
        season: e.strSeason,
        status: e.strStatus || null,
        venue: e.strVenue || null,
        thumbnail: e.strThumb || null,
      }));
      res.json(success({ leagueId: league, season, count: events.length, events }));
    } catch (err: any) {
      res.status(500).json(error(`Sports events failed: ${err.message}`));
    }
  });

  app.get("/api/sports/news", async (req, res) => {
    try {
      const sport = (req.query.sport as string) || "sports";
      const response = await axios.get(`https://news.google.com/rss/search?q=${encodeURIComponent(sport + " latest results scores")}&hl=en-US&gl=US&ceid=US:en`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 15) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ sport, count: articles.length, articles }));
    } catch (err: any) {
      res.status(500).json(error(`Sports news failed: ${err.message}`));
    }
  });

  app.get("/api/sports/lookup", async (req, res) => {
    try {
      const sport = (req.query.sport as string) || "Soccer";
      const response = await axios.get("https://www.thesportsdb.com/api/v1/json/3/all_leagues.php", {
        timeout: 10000,
      });
      const allLeagues = response.data.leagues || [];
      let leagues = allLeagues
        .filter((l: any) => l.strSport.toLowerCase() === sport.toLowerCase())
        .slice(0, 30)
        .map((l: any) => ({
          id: l.idLeague,
          name: l.strLeague,
          sport: l.strSport,
          country: l.strCountry || null,
        }));
      const availableSports = Array.from(new Set(allLeagues.map((l: any) => l.strSport))) as string[];
      if (leagues.length === 0) {
        leagues = allLeagues.slice(0, 30).map((l: any) => ({
          id: l.idLeague,
          name: l.strLeague,
          sport: l.strSport,
          country: l.strCountry || null,
        }));
      }
      res.json(success({ sport, count: leagues.length, availableSports, leagues }));
    } catch (err: any) {
      res.status(500).json(error(`Sports lookup failed: ${err.message}`));
    }
  });

  // ========== MOVIES & ENTERTAINMENT ENDPOINTS ==========

  app.get("/api/movies/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://www.omdbapi.com/?apikey=trilogy&s=${encodeURIComponent(q)}&type=movie`, {
        timeout: 10000,
      });
      if (response.data.Response === "False") {
        const slug = q.toLowerCase().replace(/[^a-z0-9]/g, "_");
        const firstChar = slug.charAt(0);
        const searchResponse = await axios.get(`https://v2.sg.media-imdb.com/suggestion/${firstChar}/${encodeURIComponent(slug)}.json`, { timeout: 10000, headers: SCRAPER_HEADERS });
        const results = (searchResponse.data.d || []).filter((m: any) => m.id?.startsWith("tt")).slice(0, 10).map((m: any) => ({
          title: m.l,
          year: m.y || null,
          type: m.qid || "movie",
          imdbId: m.id,
          poster: m.i?.imageUrl || null,
          actors: m.s || null,
        }));
        return res.json(success({ query: q, count: results.length, results }));
      }
      const movies = (response.data.Search || []).map((m: any) => ({
        title: m.Title,
        year: m.Year,
        imdbId: m.imdbID,
        type: m.Type,
        poster: m.Poster !== "N/A" ? m.Poster : null,
      }));
      res.json(success({ query: q, count: movies.length, results: movies }));
    } catch (err: any) {
      res.status(500).json(error(`Movie search failed: ${err.message}`));
    }
  });

  app.get("/api/movies/details", async (req, res) => {
    try {
      const id = req.query.id as string;
      const title = req.query.title as string;
      if (!id && !title) {
        return res.status(400).json(error("Missing required parameter: id (IMDb ID) or title"));
      }
      let url = "https://www.omdbapi.com/?apikey=trilogy&plot=full";
      if (id) {
        url += `&i=${encodeURIComponent(id)}`;
      } else {
        url += `&t=${encodeURIComponent(title!)}`;
      }
      const response = await axios.get(url, { timeout: 10000 });
      if (response.data.Response === "False") {
        return res.status(404).json(error(response.data.Error || "Movie not found"));
      }
      const m = response.data;
      res.json(success({
        title: m.Title,
        year: m.Year,
        rated: m.Rated,
        released: m.Released,
        runtime: m.Runtime,
        genre: m.Genre,
        director: m.Director,
        writer: m.Writer,
        actors: m.Actors,
        plot: m.Plot,
        language: m.Language,
        country: m.Country,
        awards: m.Awards,
        poster: m.Poster !== "N/A" ? m.Poster : null,
        ratings: m.Ratings?.map((r: any) => ({ source: r.Source, value: r.Value })) || [],
        imdbRating: m.imdbRating,
        imdbVotes: m.imdbVotes,
        imdbId: m.imdbID,
        type: m.Type,
        boxOffice: m.BoxOffice || null,
        production: m.Production || null,
      }));
    } catch (err: any) {
      res.status(500).json(error(`Movie details failed: ${err.message}`));
    }
  });

  app.get("/api/movies/random", async (req, res) => {
    try {
      const genres = ["action", "comedy", "drama", "horror", "romance", "thriller", "sci-fi", "adventure", "animation", "fantasy"];
      const genre = (req.query.genre as string) || genres[Math.floor(Math.random() * genres.length)];
      const years = ["2020", "2021", "2022", "2023", "2024", "2019", "2018"];
      const year = years[Math.floor(Math.random() * years.length)];
      const response = await axios.get(`https://www.omdbapi.com/?apikey=trilogy&s=${encodeURIComponent(genre)}&type=movie&y=${year}`, {
        timeout: 10000,
      });
      if (response.data.Response === "True" && response.data.Search?.length > 0) {
        const movies = response.data.Search;
        const random = movies[Math.floor(Math.random() * movies.length)];
        const detailRes = await axios.get(`https://www.omdbapi.com/?apikey=trilogy&i=${random.imdbID}&plot=short`, { timeout: 10000 });
        const m = detailRes.data;
        return res.json(success({
          title: m.Title,
          year: m.Year,
          genre: m.Genre,
          director: m.Director,
          actors: m.Actors,
          plot: m.Plot,
          poster: m.Poster !== "N/A" ? m.Poster : null,
          imdbRating: m.imdbRating,
          imdbId: m.imdbID,
          runtime: m.Runtime,
        }));
      }
      res.json(success({ message: "No random movie found, try again" }));
    } catch (err: any) {
      res.status(500).json(error(`Random movie failed: ${err.message}`));
    }
  });

  app.get("/api/movies/trending", async (req, res) => {
    try {
      const response = await axios.get(`https://news.google.com/rss/search?q=new+movies+2025+box+office+top&hl=en-US&gl=US&ceid=US:en`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const $ = cheerio.load(response.data, { xmlMode: true });
      const articles: any[] = [];
      $("item").each((_i, el) => {
        if (articles.length >= 15) return false;
        articles.push({
          title: $(el).find("title").text(),
          link: $(el).find("link").text(),
          pubDate: $(el).find("pubDate").text(),
          source: $(el).find("source").text(),
        });
      });
      res.json(success({ type: "trending_movies_news", count: articles.length, articles }));
    } catch (err: any) {
      res.status(500).json(error(`Trending movies failed: ${err.message}`));
    }
  });

  app.get("/api/tvshows/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json(error("Missing required parameter: q"));
      }
      const response = await axios.get(`https://www.omdbapi.com/?apikey=trilogy&s=${encodeURIComponent(q)}&type=series`, {
        timeout: 10000,
      });
      if (response.data.Response === "False") {
        const slug = q.toLowerCase().replace(/[^a-z0-9]/g, "_");
        const firstChar = slug.charAt(0);
        const searchResponse = await axios.get(`https://v2.sg.media-imdb.com/suggestion/${firstChar}/${encodeURIComponent(slug)}.json`, { timeout: 10000, headers: SCRAPER_HEADERS });
        const results = (searchResponse.data.d || [])
          .filter((m: any) => m.qid === "tvSeries" || m.qid === "tvMiniSeries")
          .slice(0, 10)
          .map((m: any) => ({
            title: m.l,
            year: m.y || null,
            type: m.qid || "series",
            imdbId: m.id,
            poster: m.i?.imageUrl || null,
            actors: m.s || null,
          }));
        return res.json(success({ query: q, count: results.length, results }));
      }
      const shows = (response.data.Search || []).map((m: any) => ({
        title: m.Title,
        year: m.Year,
        imdbId: m.imdbID,
        type: m.Type,
        poster: m.Poster !== "N/A" ? m.Poster : null,
      }));
      res.json(success({ query: q, count: shows.length, results: shows }));
    } catch (err: any) {
      res.status(500).json(error(`TV show search failed: ${err.message}`));
    }
  });

  app.get("/api/tvshows/details", async (req, res) => {
    try {
      const id = req.query.id as string;
      const title = req.query.title as string;
      if (!id && !title) {
        return res.status(400).json(error("Missing required parameter: id (IMDb ID) or title"));
      }
      let url = "https://www.omdbapi.com/?apikey=trilogy&plot=full&type=series";
      if (id) {
        url += `&i=${encodeURIComponent(id)}`;
      } else {
        url += `&t=${encodeURIComponent(title!)}`;
      }
      const response = await axios.get(url, { timeout: 10000 });
      if (response.data.Response === "False") {
        return res.status(404).json(error(response.data.Error || "TV show not found"));
      }
      const m = response.data;
      res.json(success({
        title: m.Title,
        year: m.Year,
        rated: m.Rated,
        released: m.Released,
        runtime: m.Runtime,
        genre: m.Genre,
        director: m.Director || null,
        writer: m.Writer,
        actors: m.Actors,
        plot: m.Plot,
        language: m.Language,
        country: m.Country,
        awards: m.Awards,
        poster: m.Poster !== "N/A" ? m.Poster : null,
        ratings: m.Ratings?.map((r: any) => ({ source: r.Source, value: r.Value })) || [],
        imdbRating: m.imdbRating,
        imdbVotes: m.imdbVotes,
        imdbId: m.imdbID,
        totalSeasons: m.totalSeasons || null,
        type: m.Type,
      }));
    } catch (err: any) {
      res.status(500).json(error(`TV show details failed: ${err.message}`));
    }
  });

  app.get("/api/celebrity/search", async (req, res) => {
    try {
      const name = req.query.name as string;
      if (!name) {
        return res.status(400).json(error("Missing required parameter: name"));
      }
      const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "_");
      const firstChar = slug.charAt(0);
      const response = await axios.get(`https://v2.sg.media-imdb.com/suggestion/${firstChar}/${encodeURIComponent(slug)}.json`, {
        timeout: 10000,
        headers: SCRAPER_HEADERS,
      });
      const results = (response.data.d || [])
        .filter((m: any) => m.id?.startsWith("nm"))
        .slice(0, 10)
        .map((p: any) => ({
          name: p.l,
          imdbId: p.id,
          rank: p.rank || null,
          knownFor: p.s || null,
          photo: p.i?.imageUrl || null,
        }));
      res.json(success({ query: name, count: results.length, results }));
    } catch (err: any) {
      res.status(500).json(error(`Celebrity search failed: ${err.message}`));
    }
  });

  return httpServer;
}

// ========== HELPER FUNCTIONS ==========

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

async function fetchUrlMetadata(url: string) {
  const response = await axios.get(url, {
    timeout: 10000,
    maxContentLength: 5 * 1024 * 1024,
    headers: SCRAPER_HEADERS,
  });

  const $ = cheerio.load(response.data);

  const title =
    $('meta[property="og:title"]').attr("content") ||
    $("title").text() ||
    $('meta[name="title"]').attr("content") ||
    null;

  const description =
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    null;

  const image =
    $('meta[property="og:image"]').attr("content") ||
    $('meta[name="twitter:image"]').attr("content") ||
    null;

  const siteName =
    $('meta[property="og:site_name"]').attr("content") || null;

  const type = $('meta[property="og:type"]').attr("content") || null;

  const favicon =
    $('link[rel="icon"]').attr("href") ||
    $('link[rel="shortcut icon"]').attr("href") ||
    null;

  return {
    url,
    title: title?.trim() || null,
    description: description?.trim() || null,
    image,
    siteName,
    type,
    favicon: favicon
      ? favicon.startsWith("http")
        ? favicon
        : new URL(favicon, url).href
      : null,
  };
}

// ========== SOCIAL MEDIA EXTRACTORS ==========

async function extractInstagramMedia(url: string) {
  try {
    // Try embedding endpoint to get media
    const embedUrl = url.replace(/\?.*$/, "") + "?__a=1&__d=dis";
    
    // Fetch the page HTML to extract media from embedded data
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        ...SCRAPER_HEADERS,
        "Accept": "text/html,application/xhtml+xml",
      },
      maxRedirects: 5,
    });

    const html = response.data;
    const $ = cheerio.load(html);

    const title = $('meta[property="og:title"]').attr("content") || "Instagram Media";
    const description = $('meta[property="og:description"]').attr("content") || null;
    const ogImage = $('meta[property="og:image"]').attr("content") || null;
    const ogVideo = $('meta[property="og:video"]').attr("content") || 
                    $('meta[property="og:video:url"]').attr("content") || null;
    const ogType = $('meta[property="og:type"]').attr("content") || null;

    // Extract video URL from various meta tags and embedded data
    const downloads: any[] = [];

    if (ogVideo) {
      downloads.push({
        type: "video",
        quality: "HD",
        downloadUrl: ogVideo,
      });
    }

    if (ogImage) {
      downloads.push({
        type: "image",
        quality: "HD",
        downloadUrl: ogImage,
      });
    }

    // Try to extract from embedded JSON in the page
    const scriptTags = $("script").toArray();
    for (const script of scriptTags) {
      const content = $(script).html() || "";
      const videoMatch = content.match(/"video_url"\s*:\s*"([^"]+)"/);
      if (videoMatch) {
        const videoUrl = videoMatch[1].replace(/\\u0026/g, "&").replace(/\\/g, "");
        downloads.unshift({
          type: "video",
          quality: "HD",
          downloadUrl: videoUrl,
        });
      }
      const imageMatch = content.match(/"display_url"\s*:\s*"([^"]+)"/);
      if (imageMatch) {
        const imageUrl = imageMatch[1].replace(/\\u0026/g, "&").replace(/\\/g, "");
        downloads.unshift({
          type: "image",
          quality: "HD",
          downloadUrl: imageUrl,
        });
      }
    }

    return {
      platform: "Instagram",
      url,
      title,
      description,
      thumbnail: ogImage,
      type: url.includes("/reel") ? "reel" : url.includes("/p/") ? "post" : "content",
      downloads: downloads.length > 0 ? downloads : null,
      downloadUrl: downloads[0]?.downloadUrl || ogVideo || ogImage || null,
    };
  } catch (err: any) {
    throw new Error(`Could not extract Instagram media: ${err.message}`);
  }
}

async function extractFacebookMedia(url: string) {
  try {
    const response = await axios.get(url, {
      timeout: 15000,
      headers: SCRAPER_HEADERS,
      maxRedirects: 5,
    });

    const html = response.data;
    const $ = cheerio.load(html);

    const title = $('meta[property="og:title"]').attr("content") || "Facebook Video";
    const description = $('meta[property="og:description"]').attr("content") || null;
    const ogImage = $('meta[property="og:image"]').attr("content") || null;
    const ogVideo = $('meta[property="og:video"]').attr("content") ||
                    $('meta[property="og:video:url"]').attr("content") || null;

    const downloads: any[] = [];

    // Extract video URLs from page source
    const hdMatch = html.match(/hd_src\s*:\s*"([^"]+)"/);
    const sdMatch = html.match(/sd_src\s*:\s*"([^"]+)"/);
    const hdEncoded = html.match(/hd_src_no_ratelimit\s*:\s*"([^"]+)"/);

    if (hdEncoded) {
      downloads.push({
        type: "video",
        quality: "HD (No Rate Limit)",
        downloadUrl: hdEncoded[1].replace(/\\/g, ""),
      });
    }
    if (hdMatch) {
      downloads.push({
        type: "video",
        quality: "HD",
        downloadUrl: hdMatch[1].replace(/\\/g, ""),
      });
    }
    if (sdMatch) {
      downloads.push({
        type: "video",
        quality: "SD",
        downloadUrl: sdMatch[1].replace(/\\/g, ""),
      });
    }
    if (ogVideo) {
      downloads.push({
        type: "video",
        quality: "Default",
        downloadUrl: ogVideo,
      });
    }

    return {
      platform: "Facebook",
      url,
      title,
      description,
      thumbnail: ogImage,
      downloads: downloads.length > 0 ? downloads : null,
      downloadUrl: downloads[0]?.downloadUrl || ogVideo || null,
    };
  } catch (err: any) {
    throw new Error(`Could not extract Facebook media: ${err.message}`);
  }
}

async function extractTwitterMedia(url: string) {
  try {
    const tweetId = url.match(/status\/(\d+)/)?.[1];
    let mediaUrls: any[] = [];
    let title = "Twitter/X Post";
    let description: string | null = null;
    let thumbnail: string | null = null;

    // Try twitsave.com scraping for actual download URLs
    if (tweetId) {
      try {
        const twitsaveUrl = `https://twitsave.com/info?url=${encodeURIComponent(url)}`;
        const twitsaveRes = await axios.get(twitsaveUrl, {
          timeout: 15000,
          headers: SCRAPER_HEADERS,
        });
        const $ = cheerio.load(twitsaveRes.data);
        
        // Extract video download links
        $(".origin-top-right a[href]").each((_i, el) => {
          const href = $(el).attr("href");
          const text = $(el).text().trim();
          if (href && href.includes("video.twimg.com")) {
            mediaUrls.push({
              type: "video",
              quality: text || "Download",
              downloadUrl: href,
            });
          }
        });

        // Also check for download buttons with direct links
        $("a.btn").each((_i, el) => {
          const href = $(el).attr("href");
          if (href && (href.includes("video.twimg.com") || href.includes("pbs.twimg.com"))) {
            const quality = $(el).text().trim();
            mediaUrls.push({
              type: href.includes("video") ? "video" : "image",
              quality: quality || "Download",
              downloadUrl: href,
            });
          }
        });

        const pageTitle = $(".leading-tight").first().text().trim();
        if (pageTitle) title = pageTitle;
        
        const posterImg = $("img.rounded-lg").first().attr("src") || $("img.rounded").first().attr("src");
        if (posterImg) thumbnail = posterImg;
      } catch (_) {
        // twitsave failed, try direct scraping
      }
    }

    // Fallback: fetch the actual tweet page for OG tags
    if (mediaUrls.length === 0) {
      try {
        const normalizedUrl = url.replace("x.com", "twitter.com");
        const response = await axios.get(normalizedUrl, {
          timeout: 10000,
          headers: SCRAPER_HEADERS,
          maxRedirects: 5,
        });

        const $ = cheerio.load(response.data);
        title = $('meta[property="og:title"]').attr("content") ||
                $('meta[name="twitter:title"]').attr("content") || title;
        description = $('meta[property="og:description"]').attr("content") ||
                      $('meta[name="twitter:description"]').attr("content") || null;
        const ogImage = $('meta[property="og:image"]').attr("content") ||
                        $('meta[name="twitter:image"]').attr("content") || null;
        const ogVideo = $('meta[property="og:video"]').attr("content") || null;
        
        if (!thumbnail) thumbnail = ogImage;

        if (ogVideo) {
          mediaUrls.push({ type: "video", quality: "Default", downloadUrl: ogVideo });
        }
        if (ogImage) {
          mediaUrls.push({ type: "image", quality: "Original", downloadUrl: ogImage });
        }
      } catch (_) {}
    }

    return {
      platform: "Twitter/X",
      url,
      tweetId: tweetId || null,
      title,
      description,
      thumbnail,
      downloads: mediaUrls.length > 0 ? mediaUrls : null,
      downloadUrl: mediaUrls[0]?.downloadUrl || null,
    };
  } catch (err: any) {
    throw new Error(`Could not extract Twitter media: ${err.message}`);
  }
}

async function extractTikTokMedia(url: string, watermark: boolean = false) {
  try {
    // Resolve short URL redirects first
    let resolvedUrl = url;
    try {
      const headRes = await axios.head(url, {
        timeout: 10000,
        maxRedirects: 5,
        headers: SCRAPER_HEADERS,
      });
      resolvedUrl = headRes.request?.res?.responseUrl || url;
    } catch (_) {}

    const response = await axios.get(resolvedUrl, {
      timeout: 15000,
      headers: {
        ...SCRAPER_HEADERS,
        "Accept": "text/html,application/xhtml+xml",
      },
      maxRedirects: 5,
    });

    const html = response.data;
    const $ = cheerio.load(html);

    const title = $('meta[property="og:title"]').attr("content") || "TikTok Video";
    const description = $('meta[property="og:description"]').attr("content") ||
                        $('meta[name="description"]').attr("content") || null;
    const ogImage = $('meta[property="og:image"]').attr("content") || null;
    const ogVideo = $('meta[property="og:video"]').attr("content") ||
                    $('meta[property="og:video:url"]').attr("content") || null;

    const downloads: any[] = [];

    // Try to extract from embedded SIGI_STATE or __UNIVERSAL_DATA
    const scriptTags = $("script").toArray();
    for (const script of scriptTags) {
      const content = $(script).html() || "";
      
      // Look for video download URLs in the page data
      const playAddrMatch = content.match(/"playAddr"\s*:\s*"([^"]+)"/);
      const downloadAddrMatch = content.match(/"downloadAddr"\s*:\s*"([^"]+)"/);
      
      if (downloadAddrMatch) {
        const downloadUrl = downloadAddrMatch[1].replace(/\\u002F/g, "/").replace(/\\/g, "");
        downloads.push({
          type: "video",
          quality: watermark ? "HD (with watermark)" : "HD (no watermark)",
          downloadUrl,
        });
      }
      if (playAddrMatch) {
        const playUrl = playAddrMatch[1].replace(/\\u002F/g, "/").replace(/\\/g, "");
        downloads.push({
          type: "video",
          quality: "HD (play)",
          downloadUrl: playUrl,
        });
      }
    }

    if (ogVideo) {
      downloads.push({
        type: "video",
        quality: "Default",
        downloadUrl: ogVideo,
      });
    }

    return {
      platform: "TikTok",
      url: resolvedUrl,
      title,
      description,
      thumbnail: ogImage,
      watermark,
      downloads: downloads.length > 0 ? downloads : null,
      downloadUrl: downloads[0]?.downloadUrl || ogVideo || null,
    };
  } catch (err: any) {
    throw new Error(`Could not extract TikTok media: ${err.message}`);
  }
}

async function extractCapCutMedia(url: string) {
  try {
    const response = await axios.get(url, {
      timeout: 15000,
      headers: SCRAPER_HEADERS,
      maxRedirects: 5,
    });

    const html = response.data;
    const $ = cheerio.load(html);

    const title = $('meta[property="og:title"]').attr("content") || "CapCut Template";
    const description = $('meta[property="og:description"]').attr("content") || null;
    const ogImage = $('meta[property="og:image"]').attr("content") || null;
    const ogVideo = $('meta[property="og:video"]').attr("content") ||
                    $('meta[property="og:video:url"]').attr("content") || null;

    const downloads: any[] = [];

    // Extract video URLs from page source
    const scriptTags = $("script").toArray();
    for (const script of scriptTags) {
      const content = $(script).html() || "";
      const videoUrlMatch = content.match(/"videoUrl"\s*:\s*"([^"]+)"/);
      const previewMatch = content.match(/"previewUrl"\s*:\s*"([^"]+)"/);
      
      if (videoUrlMatch) {
        downloads.push({
          type: "video",
          quality: "HD",
          downloadUrl: videoUrlMatch[1].replace(/\\/g, ""),
        });
      }
      if (previewMatch) {
        downloads.push({
          type: "preview",
          quality: "Preview",
          downloadUrl: previewMatch[1].replace(/\\/g, ""),
        });
      }
    }

    if (ogVideo) {
      downloads.push({
        type: "video",
        quality: "Default",
        downloadUrl: ogVideo,
      });
    }

    return {
      platform: "CapCut",
      url,
      title,
      description,
      thumbnail: ogImage,
      downloads: downloads.length > 0 ? downloads : null,
      downloadUrl: downloads[0]?.downloadUrl || ogVideo || null,
    };
  } catch (err: any) {
    throw new Error(`Could not extract CapCut media: ${err.message}`);
  }
}

// ========== COLOR & TIME HELPERS ==========

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [h * 360, s * 100, l * 100];
}

function getComplementary(hex: string): string {
  const r = 255 - parseInt(hex.substring(0, 2), 16);
  const g = 255 - parseInt(hex.substring(2, 4), 16);
  const b = 255 - parseInt(hex.substring(4, 6), 16);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function getRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const absDiff = Math.abs(diffMs);
  const isPast = diffMs > 0;

  const seconds = Math.floor(absDiff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  let text: string;
  if (seconds < 60) text = `${seconds} seconds`;
  else if (minutes < 60) text = `${minutes} minutes`;
  else if (hours < 24) text = `${hours} hours`;
  else if (days < 30) text = `${days} days`;
  else if (days < 365) text = `${Math.floor(days / 30)} months`;
  else text = `${Math.floor(days / 365)} years`;

  return isPast ? `${text} ago` : `in ${text}`;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&shy;/g, "")
    .replace(/&ldquo;/g, "\u201C")
    .replace(/&rdquo;/g, "\u201D")
    .replace(/&rsquo;/g, "\u2019")
    .replace(/&lsquo;/g, "\u2018")
    .replace(/&ndash;/g, "\u2013")
    .replace(/&mdash;/g, "\u2014")
    .replace(/&hellip;/g, "\u2026");
}
