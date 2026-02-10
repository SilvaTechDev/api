import { shortUrls, type ShortUrl, type InsertShortUrl } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool);

export interface IStorage {
  createShortUrl(data: InsertShortUrl): Promise<ShortUrl>;
  getShortUrlByCode(code: string): Promise<ShortUrl | undefined>;
  incrementClicks(code: string): Promise<void>;
  getAllShortUrls(): Promise<ShortUrl[]>;
  restoreShortUrls(data: any[]): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  async createShortUrl(data: InsertShortUrl): Promise<ShortUrl> {
    const [result] = await db.insert(shortUrls).values(data).returning();
    return result;
  }

  async getShortUrlByCode(code: string): Promise<ShortUrl | undefined> {
    const [result] = await db.select().from(shortUrls).where(eq(shortUrls.shortCode, code));
    return result;
  }

  async incrementClicks(code: string): Promise<void> {
    await db
      .update(shortUrls)
      .set({ clicks: sql`${shortUrls.clicks} + 1` })
      .where(eq(shortUrls.shortCode, code));
  }

  async getAllShortUrls(): Promise<ShortUrl[]> {
    return db.select().from(shortUrls);
  }

  async restoreShortUrls(data: any[]): Promise<number> {
    let restored = 0;
    for (const item of data) {
      if (!item.shortCode || !item.originalUrl) continue;
      const existing = await this.getShortUrlByCode(item.shortCode);
      if (!existing) {
        await db.insert(shortUrls).values({
          shortCode: item.shortCode,
          originalUrl: item.originalUrl,
        });
        restored++;
      }
    }
    return restored;
  }
}

export const storage = new DatabaseStorage();
