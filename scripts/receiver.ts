import express from "express";
import { success } from "zod";

const app = express();


app.use(express.json());

const processedEvents = new Set<string>();

let receivedCount = 0;

let sucessfulCount = 0;

let failedCount = 0;

app.get("/health", (_req, res) => {
    res.json({
        status: "ok",
        receivedCount,
        sucessfulCount,
        failedCount,
    })
})



app.post("/webhooks/a", (req, res) => {
    receivedCount++;
    sucessfulCount++;



    console.log("Receiver A got:");

    console.log(req.body);

    res.status(200).json({
        received: true,
        receiver: "A",
    });
});

app.post("/webhooks/b", (req, res) => {

    receivedCount++;
    sucessfulCount++;
    console.log("Receiver B got");

    console.log(req.body);


    res.status(200).json({
        received: true,
        receiver: "B",
    });
});

app.post("/webhooks/idempotent", (req, res) => {

    receivedCount++;

    const eventId = req.get("X-HookForge-Event-Id");

    if (!eventId) {
        failedCount++;
        console.log("Operation do not have the valid Id. Access denied");

        return res.status(400).json({
            error: "missing event id",
        });

        if (processedEvents.has(eventId)) {
            console.log("Already processed. Idempotency check passed");

            return res.status(200).json({
                received: true,
                duplicate: true,
                eventId,

            });
        }

        processedEvents.add(eventId);

        sucessfulCount++;

        console.log(`New event processed: ${eventId}`);


        return res.status(200).json({
            received: true,
            duplicate: false,
            eventId,

        });

    }
})

app.post("/webhooks/fail", (req, res) => {

    receivedCount++;
    failedCount++;
    console.log("Receiver FAIL got:");

    console.log(req.body);

    res.status(500).json({
        received: false,
        error: "International failure for testing",
    });
});

app.post("/webhooks/bad-request", (req, res) => {
    receivedCount++;
    failedCount++;

    console.log("\n Bad request receiver got:");
    console.log("req.body");

    res.status(400).json({
        error: "simulated permanent failure",
    });
});

app.post("/webhooks/slow", async (req, res) => {

    receivedCount++;

    const delayMs = Number(req.query.delay ?? 10_000);



    console.log("This is a slow receiver");

    console.log(req.body);

    await new Promise((resolve) => {
        setTimeout(resolve, delayMs);
    });

    sucessfulCount++;

    console.log("Slow receiver finished processing ", req.body);

    res.status(200).json({
        received: true,
        receiver: "slow",
        message: "slowpoke",

    })
})

app.post("/webhooks/timeout", async (_req, res) => {

    receivedCount++;

    console.log("\n Timeout receiver: waiting indefinitely for the client to terminate the connection.");
    await new Promise(() => { });

})


const PORT = 4089;

app.listen(PORT, () => {
    console.log(`Test server is running on the ${PORT}`);
});

