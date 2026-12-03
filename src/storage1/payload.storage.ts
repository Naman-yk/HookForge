// this file owns the inline-versus-object storage decison

import { createHash } from "node:crypto";
import { z } from "zod";
import { ObjectStorageConfig } from "./object-storage.config";

import { deleteObject, downloadObject, uploadObject } from "./object-storage.client";

// before going all in this tell me one thing why u wanna do this - we have a clear goal that we want to hash our data ok , so that it would be safe and also even the developers can't see the original main thing that is given to us by the real time user
// now we know the question so we can actually allocate tech stack for the same like what we can do and what are the options avaliable here

// now i am going for the 3 step formulae u need to do whenever u want to hex or hash that data wherever u want 

// step1 - choose the grinder (algorithm) --> i am here choosing createHash("sha256")
// step2 - Feed the Meat (Bytes/Data) --> update(data)

// step3 - Collect the Sausages(Format) --> .digest("hex")



export interface StorePayload {
    inlinePayload?: Record<string, number>;
    objectKey: string | null;
    sizeBytes: number,
    sha256: string


}
export class PayloadTooLargeError extends Error {
    constructor(maxBytes: number) {
        super(`Payload exceeds maximum allowed size of ${maxBytes} bytes`);
        this.name = "PayloadTooLargeError";
    }
}

export function serializePayload(payload: Record<string, unknown>): {

    serialized: string;
    sizeBytes: number;

    sha256: string;
} {
    const serialized = JSON.stringify(payload);

    const sizeBytes = Buffer.byteLength(serialized, "utf-8");

    const sha256 = createHash("sha256").update(serialized, "utf-8").digest("hex");

    return {
        serialized,
        sizeBytes,
        sha256

    };

}


export async function StorePayload(params: {
    organizationId: string;
    eventId: string;
    payload: Record<string, unknown>;

}): Promise<StorePayload> {

    const { serialized, sizeBytes, sha256 } = serializePayload(params.payload);


    if (sizeBytes > ObjectStorageConfig.maxPayloadBytes) {

        throw new PayloadTooLargeError(
            ObjectStorageConfig.maxPayloadBytes
        );
    }

    if (sizeBytes <= ObjectStorageConfig.inlineThresholdBytes) {
        return {
            inlinePayload: params.payload as Record<string, number>,
            objectKey: null,
            sha256: sha256,
            sizeBytes: sizeBytes
        };
    }

    const objectKey = `${params.organizationId}/events/${params.eventId}.json`;

    await uploadObject(objectKey, serialized);

    return {
        inlinePayload: undefined,
        objectKey,
        sizeBytes,
        sha256
    };



}

export async function loadPayload(params: {

    inlinePayload?: unknown;
    objectKey: string | null;

    expectedSha256?: string | null;
}): Promise<Record<string, unknown>> {

    let payload: unknown;

    if (params.objectKey) {
        const serialized = await downloadObject(params.objectKey);

        const actualHash = createHash("sha256").update(serialized, "utf-8").digest("hex");


        if (params.expectedSha256 && actualHash !== params.expectedSha256) {

            throw new Error(`Payload integrity check failed for key ${params.objectKey}`);
        }

        payload = JSON.parse(serialized);
    } else {
        payload = params.inlinePayload;
    }

    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("Stored event payload is not a valid JSON Object");
    }


    return payload as Record<string, unknown>;







}
export async function cleanupStoredPayload(
    objectKey: string | null

): Promise<void> {

    if (!objectKey) {
        return;
    }

    await deleteObject(objectKey).catch((error) => {
        console.error(
            "Failed to delete stored event payload", objectKey);
    })
}



