/**
 * Object Storage Configuration
 * Centralizes and validates environment variables (endpoint, region, credentials, bucket)
 * used to configure the S3/MinIO client.
 */
import { env } from "./env-validation";

import "dotenv/config";



function requiredEnv(name: string): string {
    const value = env.OBJECT_STORAGE_ENDPOINT;

    if (!value) {
        throw new Error(`Missing required env variable: ${name}`);
    }

    return value;
}


function positiveIntegerEnv(name: string, fallback: number): number {
    const rawValue = process.env[name];
    if (!rawValue) return fallback;


    const parsed = Number(rawValue);


    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        throw new Error(`${name} must be a positive integer`);
    }

    return parsed;



}

export const ObjectStorageConfig = {
    endpoint: env.OBJECT_STORAGE_ENDPOINT,
    region: env.OBJECT_STORAGE_REGION,
    accessKey: env.OBJECT_STORAGE_ACCESS_KEY,
    secretKey: env.OBJECT_STORAGE_SECRET_KEY,
    bucket: env.OBJECT_STORAGE_BUCKET,
    maxFileSize: env.MAX_FILE_SIZE,
    disableSsl: env.DISABLE_SSL,

    inlineThresholdBytes: parseInt(process.env.INLINE_THRESHOLD_BYTES || "2048", 10),
    maxPayloadBytes: positiveIntegerEnv("PAYLOAD_SIZE", 10 * 1024 * 1024),

} as const;

export type ObjectStorageConfig = typeof ObjectStorageConfig;