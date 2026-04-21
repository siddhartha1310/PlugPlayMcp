/**
 * Create Tool API Endpoint
 * POST /api/mcp/servers/:serverId/tools - Create a new tool
 */

import { Request, Response } from 'express';
import { createTool } from '../../services/tool-service';
import { getMCPServerById } from '../../services/mcp-server-service';
import { validateInputSchema } from '../../services/schema-validator';
import { sendNotification } from '../../runtime/mcp-server';

interface CreateToolRequest {
    name: string;
    description: string;
    input_schema?: object;
    url_template: string;
    http_method?: string;
    response_filter?: any;
    external_api_config_id?: string;
}

/**
 * POST /api/mcp/servers/:serverId/tools
 * Create a new tool for the MCP server (requires ownership)
 */
export async function createToolHandler(req: Request, res: Response): Promise<void> {
    try {
        // Check if user is authenticated
        if (!req.user) {
            res.status(401).json({
                success: false,
                error: 'User not authenticated',
            });
            return;
        }

        const { serverId } = req.params;
        const {
            name,
            description,
            input_schema,
            url_template,
            http_method,
            response_filter,
            external_api_config_id
        } = req.body as CreateToolRequest;

        // Validate server ID
        if (!serverId || typeof serverId !== 'string') {
            res.status(400).json({
                success: false,
                error: 'Server ID is required',
            });
            return;
        }

        // Validate required fields
        if (!name || name.trim().length === 0) {
            res.status(400).json({
                success: false,
                error: 'Tool name is required',
            });
            return;
        }

        if (!description || description.trim().length === 0) {
            res.status(400).json({
                success: false,
                error: 'Tool description is required',
            });
            return;
        }

        if (!url_template || url_template.trim().length === 0) {
            res.status(400).json({
                success: false,
                error: 'URL template is required',
            });
            return;
        }

        // Validate http_method if provided
        const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
        const method = (http_method || 'GET').toUpperCase();
        if (http_method && !validMethods.includes(method)) {
            res.status(400).json({
                success: false,
                error: 'Invalid HTTP method. Supported: GET, POST, PUT, DELETE, PATCH',
            });
            return;
        }

        // Validate input schema if provided
        let finalSchema = input_schema;

        if (input_schema && typeof input_schema === 'object' && !Array.isArray(input_schema)) {
            const schemaObj = input_schema as any;

            // SIMPLIFIED CHECK: If it has 'properties', assume it serves as a Standard JSON Schema
            if (schemaObj.properties && typeof schemaObj.properties === 'object') {
                console.log('Normalizing Standard JSON Schema to Internal Format');

                const props = schemaObj.properties;
                const required = Array.isArray(schemaObj.required) ? schemaObj.required : [];

                finalSchema = {};
                for (const [key, val] of Object.entries(props)) {
                    if (val && typeof val === 'object') {
                        (finalSchema as any)[key] = {
                            ...(val as any),
                            required: required.includes(key)
                        };
                    }
                }
            }
        }

        if (finalSchema) {
            const validationResult = validateInputSchema(finalSchema);

            if (!validationResult.valid) {
                res.status(400).json({
                    success: false,
                    error: 'Invalid input schema',
                    details: validationResult.errors,
                });
                return;
            }
        }

        // Normalize response filter if it's a Standard JSON Schema
        let finalResponseFilter = response_filter;
        if (response_filter && typeof response_filter === 'object' && !Array.isArray(response_filter)) {
            const schemaObj = response_filter as any;
            if (schemaObj.properties && typeof schemaObj.properties === 'object') {
                console.log('Normalizing Response Schema to Internal Format');
                const props = schemaObj.properties;
                const required = Array.isArray(schemaObj.required) ? schemaObj.required : [];
                const norm = {};
                for (const [key, val] of Object.entries(props)) {
                    if (val && typeof val === 'object') {
                        (norm as any)[key] = {
                            ...(val as any),
                            required: required.includes(key)
                        };
                    }
                }
                finalResponseFilter = norm;
            }
        }

        // Verify server exists and user owns it
        const server = await getMCPServerById(serverId as string);
        if (!server) {
            res.status(404).json({
                success: false,
                error: 'Server not found',
            });
            return;
        }

        if (server.user_id !== req.user.user_id) {
            res.status(403).json({
                success: false,
                error: 'You do not have permission to create tools for this server',
            });
            return;
        }

        // Create tool
        const tool = await createTool(
            serverId as string,
            name.trim(),
            description.trim(),
            url_template.trim(),
            method,
            finalSchema || {},
            finalResponseFilter || null,
            external_api_config_id || null
        );

        // Return created tool
        res.status(201).json({
            success: true,
            tool: {
                id: tool.id,
                server_id: tool.server_id,
                tool_name: tool.tool_name,
                description: tool.description,
                input_schema: tool.input_schema,
                url_template: tool.url_template,
                response_filter: tool.response_filter,
                external_api_config_id: tool.external_api_config_id,
                created_at: tool.created_at,
            },
        });

        // Notify active clients
        try {
            sendNotification(serverId, 'notifications/tools/list_changed');
        } catch (err) {
            console.error('Failed to send notification:', err);
        }

    } catch (error: any) {
        console.error('Create tool error:', error);
        console.error('Request Body:', JSON.stringify(req.body, null, 2));

        if (error.code === '23505') {
            res.status(400).json({
                success: false,
                error: 'A tool with this name already exists on this server',
            });
            return;
        }

        res.status(500).json({
            success: false,
            error: 'Failed to create tool',
            message: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
}
