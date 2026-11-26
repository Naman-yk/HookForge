import { prisma } from "../lib/prisma";


export async function refreshJobLease(
    jobId: string,

    workerId: string
): Promise<boolean> {

    const result = await prisma.deliveryJob.updateMany({
        where: {
            id: jobId,
            status: "PROCESSING",
            lockedBy: workerId,
        },

        data: {
            lockedAt: new Date(),
        },
    });


    return result.count === 1;
}
// only referesh this lease when the same worker still owns the job
// if he doesn't owns the job then we don't want to refresh lease

// that is why we used updateMany() instead of findFirst()



// from here go to job.lease-manager.ts
