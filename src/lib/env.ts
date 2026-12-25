import "server-only";
import { z } from "zod";

const DEV_HASH_SECRET = "temp-dev-hash-secret-minimum-32-chars-long-string!";
const DEV_CLEANUP_SECRET = "temp-cleanup-dev-key";

const envSchema = z.object({
  DATABASE_URL: z.string().optional(),
  STORAGE_DRIVER: z.enum(["supabase", "local"]).default("local"),
  
  // Supabase Configuration
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default("temp-files"),

  // Secrets & Hashes (strict in production, safe defaults for offline local tests)
  HASH_SECRET: z.string().min(16).default(DEV_HASH_SECRET),
  CLEANUP_SECRET: z.string().min(8).default(DEV_CLEANUP_SECRET),

  // Application limits
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(100),
  MAX_TOTAL_SIZE_MB: z.coerce.number().positive().default(500),
  MAX_FILES_COUNT: z.coerce.number().positive().default(20),
  DEFAULT_EXPIRY_SECONDS: z.coerce.number().positive().default(86400), // 24 hours
  MAX_EXPIRY_SECONDS: z.coerce.number().positive().default(604800), // 7 days
  MIN_EXPIRY_SECONDS: z.coerce.number().positive().default(300), // 5 minutes
});

export type Env = z.infer<typeof envSchema>;

const cleanEnvValue = (val?: string): string | undefined => {
  if (!val) return undefined;
  const trimmed = val.trim().replace(/^["']+|["']+$/g, "");
  return trimmed.length > 0 ? trimmed : undefined;
};

let parsedEnv: Env;

try {
  const rawDbUrl =
    cleanEnvValue(process.env.DATABASE_URL) ||
    cleanEnvValue(process.env.POSTGRES_PRISMA_URL) ||
    cleanEnvValue(process.env.POSTGRES_URL) ||
    cleanEnvValue(process.env.POSTGRES_URL_NON_POOLING);

  const rawSupabaseUrl =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL) ||
    cleanEnvValue(process.env.SUPABASE_URL);

  const rawSupabaseAnonKey =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    cleanEnvValue(process.env.SUPABASE_ANON_KEY);

  parsedEnv = envSchema.parse({
    DATABASE_URL: rawDbUrl,
    STORAGE_DRIVER:
      cleanEnvValue(process.env.STORAGE_DRIVER) ||
      (rawSupabaseUrl && cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
        ? "supabase"
        : "local"),
    NEXT_PUBLIC_SUPABASE_URL: rawSupabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: rawSupabaseAnonKey,
    SUPABASE_SERVICE_ROLE_KEY: cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY),
    SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET || "temp-files",
    HASH_SECRET: process.env.HASH_SECRET,
    CLEANUP_SECRET: process.env.CLEANUP_SECRET,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    MAX_FILE_SIZE_MB: process.env.MAX_FILE_SIZE_MB,
    MAX_TOTAL_SIZE_MB: process.env.MAX_TOTAL_SIZE_MB,
    MAX_FILES_COUNT: process.env.MAX_FILES_COUNT,
    DEFAULT_EXPIRY_SECONDS: process.env.DEFAULT_EXPIRY_SECONDS,
    MAX_EXPIRY_SECONDS: process.env.MAX_EXPIRY_SECONDS,
    MIN_EXPIRY_SECONDS: process.env.MIN_EXPIRY_SECONDS,
  });

  const isProdRuntime =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build";

  if (isProdRuntime) {
    if (!process.env.HASH_SECRET || parsedEnv.HASH_SECRET === DEV_HASH_SECRET) {
      throw new Error(
        "FATAL: HASH_SECRET must be set to a unique random secret (min 16 chars) in production."
      );
    }
    if (!process.env.CLEANUP_SECRET || parsedEnv.CLEANUP_SECRET === DEV_CLEANUP_SECRET) {
      throw new Error(
        "FATAL: CLEANUP_SECRET must be set to a unique random secret in production."
      );
    }
  }
} catch (error) {
  if (process.env.NODE_ENV === "production") {
    console.error("FATAL: Environment configuration error in production:", error);
    throw new Error("Invalid production environment configuration: " + String(error));
  }
  console.error("Environment configuration error:", error);
  parsedEnv = envSchema.parse({});
}

export const env = parsedEnv;
