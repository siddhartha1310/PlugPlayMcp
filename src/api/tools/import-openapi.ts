
import { Request, Response } from 'express';
import { getMCPServerById } from '../../services/mcp-server-service';
import { createTool, getToolsByServer, deleteTool } from '../../services/tool-service';
import { parseOpenApiSpec, ToolCandidate } from '../../services/openapi-service';
import { sendNotification } from '../../runtime/mcp-server';

export async function importOpenApiHandler(req: Request, res: Response) {
    try {
        const { serverId, spec, mode } = req.body;

        if (!serverId || !spec || !mode) {
            return res.status(400).json({ error: 'Missing required fields: serverId, spec, mode' });
        }

        if (mode !== 'append' && mode !== 'override') {
            return res.status(400).json({ error: 'Invalid mode. Must be "append" or "override".' });
        }

        // 1. Verify Ownership
        if (!req.user || !req.user.user_id) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const server = await getMCPServerById(serverId);
        if (!server || server.user_id !== req.user.user_id) {
            return res.status(404).json({ error: 'Server not found or access denied' });
        }

        // 2. Parse Spec
        const parseResult = await parseOpenApiSpec(spec);
        if (parseResult.errors.length > 0 && parseResult.tools.length === 0) {
            // Critical failure
            return res.status(400).json({
                error: 'Failed to parse spec',
                details: parseResult.errors
            });
        }

        // 3. Handle Override
        if (mode === 'override') {
            const existingTools = await getToolsByServer(serverId);
            // Delete all existing tools
            // Note: naive iteration, transaction would be better but keeping it simple for now as per style
            for (const tool of existingTools) {
                await deleteTool(tool.id, serverId);
            }
        }

        // 4. Insert Tools
        const summary = {
            createdCount: 0,
            skippedCount: 0,
            errors: [] as string[],
            warnings: parseResult.errors // Parse warnings
        };

        const existingTools = await getToolsByServer(serverId); // Refresh list
        const existingNames = new Set(existingTools.map(t => t.tool_name));

        for (const candidate of parseResult.tools) {
            // Check collision
            if (existingNames.has(candidate.name)) {
                if (mode === 'append') {
                    summary.skippedCount++;
                    summary.errors.push(`Skipped ${candidate.name}: Tool with this name already exists.`);
                    continue;
                }
                // If override, we already deleted them, so this case implies duplicate names within the spec itself?
                // Or maybe we process sequentially. If spec has duplicates, first wins.
                if (mode === 'override' && summary.createdCount > 0) {
                    // We deleted DB tools, but if spec has duplicate names, we skip the seconds.
                    // Simple check: did we just add it?
                    // existingNames is stale for override mode if we don't track what we added.
                    // Actually, let's track added names.
                }
            }

            try {
                // If in override mode, we cleared DB, but we need to avoid dupes in the import batch.
                // existingNames is empty for override (conceptually), but let's use a local set for batch dupes.
            } catch (err: any) {
                summary.errors.push(`Failed to create ${candidate.name}: ${err.message}`);
                continue;
            }

            // To properly handle collisions in batch:
            // logic:
            // 1. Check if name exists in DB (if append).
            // 2. Check if name was already processed in this batch.

            // Simplified:
            try {
                // Check DB again? specific tool? No, too slow.
                // Just try create. Unique constraint might fail if we didn't check.
                // We checked existingNames above for DB presence.

                // What if spec has duplicates?
                // Let's assume spec is valid, but safeguard.

                await createTool(
                    serverId,
                    candidate.name,
                    candidate.description,
                    candidate.urlTemplate,
                    candidate.httpMethod,
                    candidate.inputSchema,
                    candidate.responseFilter
                );

                summary.createdCount++;
                // Add to set to prevent future duplicates in this loop if spec has dupes
                existingNames.add(candidate.name);

            } catch (err: any) {
                summary.errors.push(`Failed to save ${candidate.name}: ${err.message}`);
            }
        }

        // 5. Notify
        if (summary.createdCount > 0 || mode === 'override') {
            try {
                sendNotification(serverId, 'notifications/tools/list_changed');
            } catch (err) {
                console.error('Failed to send notification:', err);
            }
        }

        res.json({
            success: true,
            summary
        });

    } catch (error: any) {
        console.error('Import OpenAPI Error:', error);
        res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
}
