/**
 * Update Tool API Endpoint
 * PUT /api/tools/:toolId - Update an existing tool
 */

import { Request, Response } from 'express';
import { updateTool, getToolById } from '../../services/tool-service';
import { getMCPServerById } from '../../services/mcp-server-service';
import { validateInputSchema } from '../../services/schema-validator';
import { sendNotification } from '../../runtime/mcp-server';

interface UpdateToolRequest {
    tool_name?: string;
    description?: string;
    input_schema?: object;
    url_template?: string;
    http_method?: string;
    response_filter?: any;
    external_api_config_id?: string;
}

export async function updateToolHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { toolId } = req.params as { toolId: string };
        const updates = req.body as UpdateToolRequest;

        // 1. Get tool to find its server
        const tool = await getToolById(toolId);
        if (!tool) {
            res.status(404).json({ success: false, error: 'Tool not found' });
            return;
        }

        // 2. Verify server ownership
        const server = await getMCPServerById(tool.server_id);
        if (!server || server.user_id !== req.user.user_id) {
            res.status(403).json({ success: false, error: 'You do not have permission to update this tool' });
            return;
        }

        // 3. Validate name/description/url if provided
        if (updates.tool_name !== undefined && updates.tool_name.trim().length === 0) {
            res.status(400).json({ success: false, error: 'Tool name cannot be empty' });
            return;
        }

        // 4. Validate HTTP method
        if (updates.http_method) {
            const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
            updates.http_method = updates.http_method.toUpperCase();
            if (!validMethods.includes(updates.http_method)) {
                res.status(400).json({ success: false, error: 'Invalid HTTP method' });
                return;
            }
        }

        // 5. Validate input schema
        if (updates.input_schema) {
            // Normalize JSON Schema if needed
            let finalSchema = updates.input_schema;
            const schemaObj = updates.input_schema as any;

            if (schemaObj && typeof schemaObj === 'object' && !Array.isArray(schemaObj)) {
                // SIMPLIFIED CHECK: If it has 'properties', assume Standard JSON Schema
                if (schemaObj.properties && typeof schemaObj.properties === 'object') {
                    console.log('Normalizing Standard JSON Schema to Internal Format (Update)');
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
                    // Update the request body with normalized schema so it gets saved correctly
                    updates.input_schema = finalSchema;
                }
            }

            const validationResult = validateInputSchema(updates.input_schema);
            if (!validationResult.valid) {
                res.status(400).json({
                    success: false,
                    error: 'Invalid input schema',
                    details: validationResult.errors,
                });
                return;
            }
        }

        // 6. Normalize response filter
        if (updates.response_filter && typeof updates.response_filter === 'object' && !Array.isArray(updates.response_filter)) {
            const schemaObj = updates.response_filter as any;
            if (schemaObj.properties && typeof schemaObj.properties === 'object') {
                console.log('Normalizing Response Schema to Internal Format (Update)');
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
                updates.response_filter = norm;
            }
        }

        // 6. Perform update
        const updatedTool = await updateTool(toolId, tool.server_id, {
            tool_name: updates.tool_name?.trim(),
            description: updates.description?.trim(),
            url_template: updates.url_template?.trim(),
            http_method: updates.http_method,
            input_schema: updates.input_schema,
            response_filter: updates.response_filter,
            external_api_config_id: updates.external_api_config_id
        });
        // Notify active clients
        try {
            sendNotification(tool.server_id, 'notifications/tools/list_changed');
        } catch (err) {
            console.error('Failed to send notification:', err);
        }

        res.json({
            success: true,
            tool: updatedTool
        });

    } catch (error) {
        console.error('Update tool error:', error);
        res.status(500).json({ success: false, error: 'Failed to update tool' });
    }
}
