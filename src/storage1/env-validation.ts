import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

export const envSchema = z.object({
    OBJECT_STORAGE_ENDPOINT: z.string().url("Must be a valid URL (e.g., http://localhost:9010)"),
    OBJECT_STORAGE_REGION: z.string().default("us-east-1"),
    OBJECT_STORAGE_ACCESS_KEY: z.string().min(1, "Access key is required"),
    OBJECT_STORAGE_SECRET_KEY: z.string().min(1, "Secret key is required"),
    OBJECT_STORAGE_BUCKET: z.string().min(1, "Bucket name is required"),

    // Coerces string to number automatically, validates positive integer, provides default
    MAX_FILE_SIZE: z.coerce.number().int().positive().default(1048576), // 1MB

    // Coerces "true" | "false" string to real boolean
    INLINE_THRESHOLD_BYTES: z.coerce.number().int().positive().default(2048),
    MAX_PAYLOAD_BYTES: z.coerce.number().int().positive().default(10485760),
    DISABLE_SSL: z
        .string()
        .optional()
        .transform((val) => val === "true"),
});


export const env = envSchema.parse(process.env);



