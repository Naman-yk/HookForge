import {
    S3Client,
    CreateBucketCommand,
    HeadBucketCommand,
    GetObjectCommand,
    PutObjectCommand,
    DeleteObjectCommand
} from "@aws-sdk/client-s3";
import { ObjectStorageConfig } from "./object-storage.config";

export const s3Client = new S3Client({
    region: ObjectStorageConfig.region,
    endpoint: ObjectStorageConfig.endpoint,
    forcePathStyle: true,
    credentials: {
        accessKeyId: ObjectStorageConfig.accessKey,
        secretAccessKey: ObjectStorageConfig.secretKey,
    },
});

// Singleton promise to prevent race conditions during concurrent startup
let bucketInitializationPromise: Promise<void> | null = null;

export async function ensurePayloadBucket(): Promise<void> {
    if (!bucketInitializationPromise) {
        bucketInitializationPromise = (async () => {
            try {
                // 1. Check if bucket exists
                await s3Client.send(
                    new HeadBucketCommand({
                        Bucket: ObjectStorageConfig.bucket,
                    })
                );
                console.log(`[Storage] Bucket "${ObjectStorageConfig.bucket}" ready.`);
            } catch (error: any) {
                const errorName = error?.name;
                const statusCode = error?.$metadata?.httpStatusCode;

                // If bucket does not exist (404), create it
                if (
                    errorName === "NotFound" ||
                    errorName === "NoSuchBucket" ||
                    statusCode === 404
                ) {
                    console.log(`[Storage] Bucket "${ObjectStorageConfig.bucket}" not found. Creating...`);
                    try {
                        await s3Client.send(
                            new CreateBucketCommand({
                                Bucket: ObjectStorageConfig.bucket,
                            })
                        );
                    } catch (createError) {

                        const createName = (createError as { name: string }).name;

                        if (
                            createName !== "BucketAlreadyOwnedByYou" &&
                            createName !== "BucketAlreadyExists"
                        ) {
                            throw createError;
                        }
                    }
                }
            }
        })();
    }
    try {
        await bucketInitializationPromise;
    } catch (error) {
        bucketInitializationPromise = null;
        throw error;
    }

    // Await the shared promise so callers wait until bucket is ready
}

export async function uploadObject(
    key: string,
    body: string,
    contentType = 'application/json; charset=utf-8',
    metadata?: Record<string, string>,

): Promise<void> {
    await ensurePayloadBucket();
    await s3Client.send(
        new PutObjectCommand({
            Bucket: ObjectStorageConfig.bucket,
            Key: key,
            Body: body,
            ContentType: contentType,
            Metadata: metadata,
        })
    );
}

export async function downloadObject(key: string): Promise<string> {
    await ensurePayloadBucket();
    const response = await s3Client.send(
        new GetObjectCommand({
            Bucket: ObjectStorageConfig.bucket,
            Key: key,

        })
    );
    if (!response.Body) {
        throw new Error(`Expected Body in response for key: ${key}`);
    }

    return response.Body.transformToString('utf-8');

}

export async function deleteObject(key: string): Promise<void> {
    await ensurePayloadBucket();
    await s3Client.send(
        new DeleteObjectCommand({
            Bucket: ObjectStorageConfig.bucket,
            Key: key,
        })
    );
    console.log(`[Storage] Deleted object: ${key}`);

}
