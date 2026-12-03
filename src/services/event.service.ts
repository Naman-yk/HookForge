import { prisma } from "../lib/prisma";

import { randomUUID } from "crypto";

import type { CreateEventInput } from "../schemas/event.schema";


interface CreateEventParams {
    organizationId: string;
    input: CreateEventInput;
    idempotencyKey?: string;

}

import { cleanupStoredPayload, StorePayload } from "../storage1/payload.storage";
import { includes } from "zod";
import { delimiter } from "path";
import { error } from "console";



// why is this isUniqueConstraintError used ?
// this is used to check if the error is a unique constraint error
// in case of a unique constraint error, we need to return the event
// as it is already created . We do not want to create it again.
// that is the purpose of the isUniqueConstraintError function

function isUniqueConstraintError(error: unknown): boolean {

    return (
        typeof error === 'object'
        && error !== null
        && "code" in error
        && error.code === "P2002"
    )
}



export async function createEvent({
    organizationId,
    input,
    idempotencyKey,

}: CreateEventParams) {

    if (idempotencyKey) {
        const existingEvent = await prisma.event.findFirst({
            where: {
                organizationId,
                idempotencyKey,

            },
            include: {
                deliveryJobs: true,
            },
        });

        if (existingEvent) {
            return {
                event: existingEvent,
                deliveryJobs: existingEvent.deliveryJobs,

                duplicate: true,
            };
        }
    }

    const endpoints = await prisma.endpoint.findMany({
        where: {
            organizationId,
            isActive: true,
        }
    });

    const eventId = randomUUID();

    const storedPayload = await StorePayload({
        organizationId,
        eventId,
        payload: input.payload,

    })

    try {

        const result = await prisma.$transaction(async (tx) => {
            const event = await tx.event.create({
                data: {
                    id: eventId,
                    organizationId,
                    eventType: input.eventType,


                    ...(storedPayload.inlinePayload !== undefined
                        ? { payload: storedPayload.inlinePayload }
                        : {}),

                    payloadObjectKey: storedPayload.objectKey,
                    payloadSizeBytes: storedPayload.sizeBytes,

                    payloadSha256: storedPayload.sha256,

                    idempotencyKey: idempotencyKey,


                },
            });

            if (endpoints.length === 0) {
                return {
                    event,
                    deliveryJobs: [],
                };
            }

            const deliveryJobs = await Promise.all(
                endpoints.map((endpoint) => {
                    return tx.deliveryJob.create({
                        data: {
                            eventId: event.id,
                            endpointId: endpoint.id,
                            status: "PENDING",
                            availableAt: new Date()
                        },
                    })
                })
            );

            return {
                event,
                deliveryJobs,
            };



        });

        return {
            ...result,
            duplicate: false,
        };


    } catch (error) {

        if (storedPayload.objectKey) {

            try {
                await cleanupStoredPayload(storedPayload.objectKey);
            } catch (cleanupError) {
                console.error("[HookForge] Failed to clean up orpahned payload object:",
                    {
                        objectKey: storedPayload.objectKey,
                        cleanupError,


                    }
                );
            }
        }

        // this below code if for say when two-three request comes at a same time then then what happens
        // one gets inserted and other gets a prisma P2002 error so as postgel @unique(idempotencyKey,idempotencyKey);

        // for that we check in if condintion that if both is true it means it was previously duplicated so we have to take care of that that is why we have put this thing here




        if (idempotencyKey && isUniqueConstraintError(error)) {

            const existingEvent = await prisma.event.findFirst({
                where: {
                    organizationId,
                    idempotencyKey,
                },
                include: {
                    deliveryJobs: true,
                },
            });

            if (existingEvent) {
                return {
                    event: existingEvent,
                    deliveryJobs: existingEvent.deliveryJobs,
                    duplicate: true,
                };
            }




        }

    }
    throw error;


    /* Inspect the constraint: Don't treat every Prisma P2002 as an idempotency conflict.



Payload cleanup: Handle orphaned MinIO objects safely, including cleanup failures.



Consistent response: Return the original event and delivery jobs for duplicate requests.



Idempotency semantics: Decide what happens if someone reuses the same key with a different payload. Typically, reject it with a conflict rather than silently returning the old event.



Retention: Define how long idempotency records remain available.
*/



}
/*    
         API receives event


/*

const result  = await prisma.$transaction(async (tx) => {

const event = await tx.event.create({

data:{

organizationId,
eventType: input.eventType,
payload: input.payload,
idempotencyKey,

},
});

if(endpoints.length === 0){

return{
event,
deliveryJobs: [],

};
}

const deliveryJobs = await Promise.all(

endpoints.map((endpoint)=> {

tx.deliverJob.create({

data:{

    eventId : event.id,
    endpointId: endpoint.id,
    }

})

})

})





*/




