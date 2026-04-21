/**
 * Runtime Server
 * Separate server for MCP runtime operations (tool execution, etc.)
 */

import express from 'express';
import cors from 'cors';
import { runtimeAuthMiddleware } from './auth-middleware';

const app = express();
const RUNTIME_PORT = process.env.RUNTIME_PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Apply authentication to all runtime routes
app.use(runtimeAuthMiddleware);

// Health check endpoint (authenticated)
app.get('/health', (req, res) => {
    res.json({
        success: true,
        server: {
            id: req.server?.id,
            name: req.server?.name,
        },
    });
});

// MCP Protocol Endpoints
import { handleSSE, handleMessage } from './mcp-server';

app.get('/sse', handleSSE);
app.post('/message', handleMessage);

// Start server
if (require.main === module) {
    app.listen(RUNTIME_PORT, () => {
        console.log(`Runtime server listening on port ${RUNTIME_PORT}`);
    });
}

export default app;
