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




