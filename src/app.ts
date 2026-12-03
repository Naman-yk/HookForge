import express from "express";
import eventRoutes from "./routes/event.routes";

import deliveryRoutes from "./routes/delivery.routes";



const app = express();

// do u know i have written 11 mib even the limit is 10 mb
// this is because the HTTP request includes the json syntax and envelop fields in addition to the serialized payload.
// howevr in the furhter backend we will still enforce the actual payload limit separately

app.use(express.json({
    limit: "11mb",
}));

app.use("/v1/deliveries", deliveryRoutes);


app.get("/health", (_req, res) => {
    res.status(200).json({
        status: "OK",
        service: "HookForge-api",

    })
})

app.use("/v1/events", eventRoutes);

app.use(
    (
        error: unknown,
        _req: express.Request,
        res: express.Response,
        _next: express.NextFunction
    ) => {
        console.error(error);

        res.status(500).json({
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Internal Server Error",
            },
        });
    }

)



export default app;