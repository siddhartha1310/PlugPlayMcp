
import { Request, Response } from 'express';

export function getConfigHandler(req: Request, res: Response) {
    res.json({
        runtimeUrl: process.env.RUNTIME_URL || 'http://127.0.0.1:3001/sse',
        gatewayPackage: process.env.GATEWAY_PACKAGE || 'supergateway@latest',
        googleClientId: process.env.GOOGLE_CLIENT_ID
    });
}
