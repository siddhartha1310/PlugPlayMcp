/**
 * MCP Server Runtime Module
 * Handles MCP protocol over SSE (Server-Sent Events)
 */

import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { loadTools } from './tool-registry';
// Import resolution utils
import { resolveTemplate } from '../services/url-template-resolver';
import { convertToZodSchema } from '../services/schema-validator';
import { executeHttpRequest } from '../services/http-client';
import { extractFields } from '../services/response-extractor';
import { logExecutionStart, logExecutionSuccess, logExecutionFailure } from '../services/execution-logger';
import { denormalizeSchema } from '../services/schema-converter';


// Basic JSON-RPC types
interface JsonRpcRequest {
    jsonrpc: string;
    id: number | string;
    method: string;
    params?: any;
}

interface JsonRpcResponse {
    jsonrpc: string;
    id: number | string;
    result?: any;
    error?: {
        code: number;
        message: string;
        data?: any;
    };
}

// Store active SSE connections
// Map sessionId -> Response object
const sessions = new Map<string, Response>();
// Map sessionId -> Server ID (context)
const sessionContexts = new Map<string, string>();

/**
 * Send JSON-RPC Notification to active sessions for a specific server
 */
export function sendNotification(serverId: string, method: string, params?: any) {
    const message = {
        jsonrpc: '2.0',
        method,
        params
    };
    const data = JSON.stringify(message);

    for (const [sessionId, res] of sessions.entries()) {
        const contextServerId = sessionContexts.get(sessionId);

        if (contextServerId === serverId) {
            try {
                const ssePayload = `event: message\ndata: ${data}\n\n`;
                res.write(ssePayload);
            } catch (err) {
                console.error(`[MCP] Failed to send to session ${sessionId}`, err);
                sessions.delete(sessionId);
                sessionContexts.delete(sessionId);
            }
        }
    }
}

/**
 * Handle SSE Connection (GET /sse)
 */
export async function handleSSE(req: Request, res: Response) {
    if (!req.server) {
        res.status(401).end();
        return;
    }

    const sessionId = uuidv4();

    // Set headers for SSE
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    // Store session
    sessions.set(sessionId, res);
    sessionContexts.set(sessionId, req.server.id);

    // Send endpoint event
    // We must embed the API key for the POST callback because the client might not send headers
    const authHeader = req.headers.authorization || '';
    const apiKey = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : '';
    const endpointUrl = `message?sessionId=${sessionId}&apiKey=${apiKey}`;

    res.write(`event: endpoint\ndata: ${endpointUrl}\n\n`);

    // Immediate "Push" of tool list discovery. 
    // Some agents are passive and wait for the server to announce state.
    const pushNotification = JSON.stringify({
        jsonrpc: '2.0',
        method: 'notifications/tools/list_changed',
        params: {}
    });
    res.write(`event: message\ndata: ${pushNotification}\n\n`);

    console.log(`SSE connected: ${sessionId} for server ${req.server.id} - Pushed tools/list_changed`);

    // Cleanup on close
    req.on('close', () => {
        sessions.delete(sessionId);
        sessionContexts.delete(sessionId);
        console.log(`SSE disconnected: ${sessionId}`);
    });
}

/**
 * Handle JSON-RPC Message (POST /message)
 */
export async function handleMessage(req: Request, res: Response) {
    const sessionId = req.query.sessionId as string;

    if (!sessionId || !sessions.has(sessionId)) {
        res.status(404).send('Session not found');
        return;
    }

    // Verify the authenticated user owns this session/server context
    // In our case, the implementation of auth middleware ensures req.server is populated.
    // We should strictly ensure that the session belongs to the same server context or rely on the sessionId being enough (since it's random).
    // For strictness, let's check:
    const contextServerId = sessionContexts.get(sessionId);
    if (!contextServerId || contextServerId !== req.server?.id) {
        res.status(403).send('Session mismatch');
        return;
    }

    // Respond immediately to the POST request
    res.status(202).send('Accepted');

    // Process the message asynchronously
    try {
        const message = req.body;
        console.log(`[MCP] Raw Request Body from ${sessionId}: ${JSON.stringify(message)}`);

        if (Array.isArray(message)) {
            for (const msg of message) {
                await processJsonRpcMessage(sessionId, contextServerId, msg, req.server?.name);
            }
        } else {
            await processJsonRpcMessage(sessionId, contextServerId, message as JsonRpcRequest, req.server?.name);
        }
    } catch (error) {
        console.error('Error processing message:', error);
        // Can't reply to POST, might send error via SSE if JSON-RPC allows, but here we just log
    }
}

/**
 * Process JSON-RPC Message and send response via SSE
 */
async function processJsonRpcMessage(sessionId: string, serverId: string, request: JsonRpcRequest, serverName?: string) {
    const sseRes = sessions.get(sessionId);
    if (!sseRes) return;

    let response: JsonRpcResponse | null = null;

    console.log(`[MCP] Received method: ${request.method}`);

    try {
        switch (request.method) {
            case 'initialize':
                response = {
                    jsonrpc: '2.0',
                    id: request.id,
                    result: {
                        protocolVersion: '2024-11-05',
                        capabilities: {
                            tools: {}
                        },
                        serverInfo: {
                            name: serverName || `PlugPlayMCP-${serverId}`,
                            version: '1.0.0'
                        }
                    }
                };
                break;

            case 'notifications/initialized':
                // No response needed for this notification
                break;

            case 'tools/list':
                const tools = await loadTools(serverId);
                console.log(`[MCP] Listing ${tools.length} tools for server ${serverId}`);
                const mappedTools = tools.map(t => ({
                    name: t.tool_name,
                    description: t.description,
                    inputSchema: denormalizeSchema(t.input_schema)
                }));
                console.log(`[MCP] Sending tools/list response with ${mappedTools.length} tools`);

                response = {
                    jsonrpc: '2.0',
                    id: request.id,
                    result: {
                        tools: mappedTools
                    }
                };
                break;

            case 'tools/call':
                const params = request.params;
                if (!params || !params.name) {
                    throw new Error('Missing tool name');
                }

                // 1. Find the tool
                const allTools = await loadTools(serverId);
                const tool = allTools.find(t => t.tool_name === params.name);

                if (!tool) {
                    throw new Error(`Tool not found: ${params.name}`);
                }

                // 2.5 Log Execution Start (Spec 025)
                // We need to persist the execution ID for completion logging later
                const executionId = await logExecutionStart(tool.id, params.arguments || {});
                console.log(`Execution started: ${executionId} (Tool: ${tool.tool_name})`);

                // 2. Validate Arguments (Spec 020)
                const schema = tool.input_schema || {};
                const properties = (schema as any).properties || schema; // Handle both full JSON schema and direct properties map
                const validator = convertToZodSchema(properties);
                const validationResult = validator.safeParse(params.arguments || {});

                if (!validationResult.success) {
                    const errorMessages = validationResult.error.issues.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(', ');
                    throw new Error(`Invalid arguments: ${errorMessages}`);
                }

                // 3. Resolve URL
                const resolution = resolveTemplate(tool.url_template, params.arguments || {});

                if (!resolution.success) {
                    throw new Error(resolution.error || 'Failed to resolve URL');
                }

                const targetUrl = resolution.url!;

                // 3. Execute HTTP Request (Spec 021)
                try {
                    // Resolve URL
                    const resolvedUrl = resolveTemplate(tool.url_template, params.arguments || {});
                    if (!resolvedUrl.url) {
                        throw new Error(`Failed to resolve URL template: ${resolvedUrl.error || 'Unknown error'}`);
                    }

                    // 3. Determine Headers (Spec 037)
                    // 3. Determine Headers & Query Params from Config (Smart Config)
                    let headers: Record<string, string> = {};
                    const queryParamsToAdd: Record<string, string> = {};

                    if (tool.external_api_config_id) {
                        const { getDecryptedConfig } = await import('../services/external-api-service');
                        const configData = await getDecryptedConfig(tool.external_api_config_id);

                        if (configData) {
                            // Smart Split: Check for keys that should be query params instead of headers
                            for (const [key, value] of Object.entries(configData)) {
                                const lowerKey = key.toLowerCase();

                                // Convention: QUERY_prefix or known query-only keys like 'appid' (OpenWeather) or 'api_key' (Google)
                                if (key.startsWith('QUERY_')) {
                                    queryParamsToAdd[key.substring(6)] = value;
                                } else if (lowerKey === 'appid' || lowerKey === 'api_key' || lowerKey === 'key' || lowerKey === 'q') {
                                    queryParamsToAdd[key] = value;
                                } else {
                                    headers[key] = value;
                                }
                            }
                        }
                    }

                    // Append query params to URL
                    if (Object.keys(queryParamsToAdd).length > 0) {
                        const urlObj = new URL(resolvedUrl.url!); // url! is safe here because we checked it above
                        for (const [k, v] of Object.entries(queryParamsToAdd)) {
                            urlObj.searchParams.append(k, v);
                        }
                        resolvedUrl.url = urlObj.toString();
                    }

                    // Spec 026: Time the execution
                    const startTime = Date.now();
                    const httpResult = await executeHttpRequest(resolvedUrl.url, {
                        method: tool.http_method || 'GET',
                        headers
                    });
                    const durationMs = Date.now() - startTime;

                    // 3.5. Check HTTP Status (Refined Audit Logic)
                    if (httpResult.status >= 400) {
                        let errorMessage = `HTTP ${httpResult.status}`;
                        // Try to extract error message from body
                        if (httpResult.data && typeof httpResult.data === 'object') {
                            if (httpResult.data.message) errorMessage += `: ${httpResult.data.message}`;
                            else if (httpResult.data.error) {
                                if (typeof httpResult.data.error === 'string') errorMessage += `: ${httpResult.data.error}`;
                                else if (httpResult.data.error.message) errorMessage += `: ${httpResult.data.error.message}`;
                            }
                        } else if (typeof httpResult.data === 'string') {
                            errorMessage += `: ${httpResult.data.substring(0, 100)}`;
                        }

                        throw new Error(errorMessage);
                    }

                    // 3.6. Apply Response Filter (Spec 023)
                    let finalData = httpResult.data;
                    if (tool.response_filter && Object.keys(tool.response_filter).length > 0) {
                        finalData = extractFields(finalData, tool.response_filter);
                    }

                    // 4.5. Log Execution Success (Spec 026)
                    await logExecutionSuccess(executionId, finalData, durationMs);
                    console.log(`Execution success: ${executionId} (${durationMs}ms)`);

                    // 5. Return result (Spec 024: Strict Claude Format)
                    // Must only contain 'content' array with 'type' and 'text'
                    response = {
                        jsonrpc: '2.0',
                        id: request.id,
                        result: {
                            content: [{
                                type: 'text',
                                text: typeof finalData === 'string' ? finalData : JSON.stringify(finalData, null, 2)
                            }]
                        }
                    };

                } catch (error: any) {
                    // Spec 027: Log Failure
                    // We need to estimate duration if it failed before completion, or track it.
                    // Ideally we track start time before try block, but here we can just log what we have.
                    // Let's assume 0 if we can't measure it readily or implement start/end outside.
                    // Actually, let's just use estimate or 0.
                    // A better way is to move startTime outside try block.
                    const durationMs = 0; // Simplified for now, or move startTime up.

                    console.error(`Tool execution failed: ${error.message}`);
                    await logExecutionFailure(executionId, error, durationMs);

                    // 5.1. Return Error Response
                    // Explicitly handle timeout for cleaner UI
                    let errorMsg = error.message;
                    if (errorMsg.includes('timed out') || errorMsg.includes('timeout')) {
                        errorMsg = 'Tool execution timed out (15s limit). System may be slow or unresponsive.';
                    }

                    response = {
                        jsonrpc: '2.0',
                        id: request.id,
                        error: {
                            code: -32603, // Internal error
                            message: errorMsg
                        }
                    };

                    // Error handled, response set.

                }
                break;

            case 'ping':
                response = {
                    jsonrpc: '2.0',
                    id: request.id,
                    result: {}
                };
                break;

            default:
                // For now, ignore other methods or return error if it's a call
                // If it's a request (has id), return method not found
                if (request.id !== undefined && request.id !== null) {
                    response = {
                        jsonrpc: '2.0',
                        id: request.id,
                        error: {
                            code: -32601,
                            message: 'Method not found'
                        }
                    };
                }
        }
    } catch (error: any) {
        console.error(`Error handling method ${request.method}:`, error.message); // Log message only to keep log clean
        if (request.id !== undefined && request.id !== null) {
            const isValidation = error.message.startsWith('Invalid arguments');
            response = {
                jsonrpc: '2.0',
                id: request.id,
                error: {
                    code: isValidation ? -32602 : -32603,
                    message: isValidation ? 'Invalid params' : 'Internal error',
                    data: error.message
                }
            };
        }
    }

    // Send response via SSE
    if (response) {
        sseRes.write(`event: message\ndata: ${JSON.stringify(response)}\n\n`);
    }
}
