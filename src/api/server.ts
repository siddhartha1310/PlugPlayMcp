/**
 * Express.js Server
 * Main API server for PlugPlayMCP
 */

import express, { Express } from 'express';
import { googleAuthHandler } from './auth/google-verify';
import { authMiddleware } from '../middleware/auth-middleware';
import { createServerHandler } from './mcp/create-server';
import { createToolHandler } from './tools/create-tool';
import { updateToolHandler } from './tools/update-tool';
import { deleteToolHandler } from './tools/delete-tool';
import { listServersHandler } from './mcp/list-servers';
import { updateServerHandler } from './mcp/update-server';
import { deleteServerHandler } from './mcp/delete-server';
import { listToolsHandler } from './tools/list-tools';
import runtimeApp from '../runtime/server';

const app: Express = express();
const PORT = process.env.PORT || 3000;
const RUNTIME_PORT = process.env.RUNTIME_PORT || 3001;

// Middleware
import path from 'path';
app.use(express.json());
app.use(express.static(path.join(process.cwd(), 'public')));

// Public routes
import { registerHandler, loginHandler } from './auth/auth-password';

app.post('/api/auth/google', googleAuthHandler);
app.post('/api/auth/register', registerHandler);
app.post('/api/auth/login', loginHandler);

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Protected routes (require JWT)
app.post('/api/external-apis/import', authMiddleware, async (req, res) => {
    const { importExternalApiHandler } = await import('./external-apis/import-openapi');
    importExternalApiHandler(req, res);
});

app.get('/api/dashboard', authMiddleware, (req, res) => {
    res.json({
        success: true,
        message: 'Welcome to the dashboard!',
        user: req.user,
    });
});

// User Profile Routes
import { getUserProfile, updateUserProfile, deleteUserAccount } from './user/profile';
import { listSessions, revokeSessionHandler, revokeAllSessionsHandler } from './user/sessions';

app.get('/api/user/profile', authMiddleware, getUserProfile);
app.put('/api/user/profile', authMiddleware, updateUserProfile);
app.delete('/api/user/account', authMiddleware, deleteUserAccount);

app.get('/api/user/sessions', authMiddleware, listSessions);
app.delete('/api/user/sessions', authMiddleware, revokeAllSessionsHandler);
app.delete('/api/user/sessions/:id', authMiddleware, revokeSessionHandler);

// MCP Server routes
import { generateAPIKeyHandler } from './mcp/generate-api-key';

app.post('/api/mcp/servers', authMiddleware, createServerHandler);
app.get('/api/mcp/servers', authMiddleware, listServersHandler);
app.put('/api/mcp/servers/:serverId', authMiddleware, updateServerHandler);
app.delete('/api/mcp/servers/:serverId', authMiddleware, deleteServerHandler);
app.post('/api/mcp/servers/:serverId/api-key', authMiddleware, generateAPIKeyHandler);
import { importOpenApiHandler } from './tools/import-openapi';

app.post('/api/mcp/servers/:serverId/tools', authMiddleware, createToolHandler);
app.post('/api/tools/import-openapi', authMiddleware, importOpenApiHandler);
app.put('/api/tools/:toolId', authMiddleware, updateToolHandler);
app.delete('/api/tools/:toolId', authMiddleware, deleteToolHandler);
app.get('/api/tools', authMiddleware, listToolsHandler);


// External API Config Routes
import { createExternalApiHandler } from './external-apis/create';
import { listExternalApisHandler } from './external-apis/list';
import { updateExternalApiHandler } from './external-apis/update';
import { deleteExternalApiHandler } from './external-apis/delete';
import { revealExternalApiConfigHandler } from './external-apis/reveal';
// import { importExternalApiHandler } from './external-apis/import-openapi'; // Deprecated static import? No, we use dynamic now.
// We'll keep dynamic imports for new handlers to avoid cycles if any.

// Feedback Route
// Feedback Route
app.post('/api/feedback', async (req, res) => {
    const { submitFeedbackHandler } = await import('./feedback/submit');
    submitFeedbackHandler(req, res);
});

app.post('/api/external-apis', authMiddleware, createExternalApiHandler);
app.get('/api/external-apis', authMiddleware, listExternalApisHandler);

// Global Config Route
import { getConfigHandler } from './config/route';
app.get('/api/config', getConfigHandler);
app.put('/api/external-apis/:configId', authMiddleware, updateExternalApiHandler);
app.delete('/api/external-apis/:configId', authMiddleware, deleteExternalApiHandler);
app.get('/api/external-apis/:configId/reveal', authMiddleware, revealExternalApiConfigHandler);


import { getExecutionLogs } from './logs/get-logs';
app.get('/api/logs', authMiddleware, getExecutionLogs);

// MCP Client Configuration
import { getMCPConfig } from './config/mcp-config';
app.get('/api/config/mcp/:serverId', authMiddleware, getMCPConfig);


// API Key Management Routes
import { listKeysHandler } from './keys/list-keys';
import { revokeKeyHandler } from './keys/revoke-key';
import { regenerateKeyHandler } from './keys/regenerate-key';
import { revealServerKeyHandler } from './keys/reveal';
import { revealAllKeysHandler } from './keys/reveal-all';

app.get('/api/keys', authMiddleware, listKeysHandler);
app.post('/api/keys/:serverId/revoke', authMiddleware, revokeKeyHandler);
app.post('/api/keys/:serverId/regenerate', authMiddleware, regenerateKeyHandler);
app.get('/api/keys/:serverId/reveal', authMiddleware, revealServerKeyHandler);
app.get('/api/keys/reveal-all', authMiddleware, revealAllKeysHandler);


// --- MCP Runtime Aliases (Root Level) ---
// Some clients/bots expect these at the root instead of /runtime
import { handleSSE, handleMessage } from '../runtime/mcp-server';
import { runtimeAuthMiddleware } from '../runtime/auth-middleware';

// SSE Handlers
app.get('/sse', runtimeAuthMiddleware, handleSSE);
app.post('/message', runtimeAuthMiddleware, handleMessage);

// Discovery Fallback (/tools)
// Some custom bridges look here
app.get('/tools', runtimeAuthMiddleware, async (req, res) => {
    const { loadTools } = await import('../runtime/tool-registry');
    const { denormalizeSchema } = await import('../services/schema-converter');

    if (!req.server) return res.status(401).end();

    const tools = await loadTools(req.server.id);
    const mappedTools = tools.map(t => ({
        name: t.tool_name,
        description: t.description,
        inputSchema: denormalizeSchema(t.input_schema)
    }));

    res.json({ tools: mappedTools });
});


// Mount the runtime server on a subpath as well
app.use('/runtime', runtimeApp);

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

/**
 * Start the server
 */
export async function startServer(): Promise<void> {
    // 1. Run database migrations
    try {
        const { runMigrations } = await import('../db/migrator');
        console.log('Running database migrations...');
        await runMigrations();
        console.log('Database migrations completed successfully');
    } catch (e) {
        console.error('Error running migrations:', e);
        console.log('Continuing server startup despite migration error...');
        // We continue anyway, as the DB might be ready or tables already exist
    }

    // 2. Start combined server
    app.listen(PORT, () => {
        console.log(`🚀 Server running on http://localhost:${PORT}`);
        console.log(`   - API: http://localhost:${PORT}/api`);
        console.log(`   - Runtime: http://localhost:${PORT}/runtime`);
    });
}

// Start server if this file is run directly
if (require.main === module) {
    startServer();
}

export default app;
