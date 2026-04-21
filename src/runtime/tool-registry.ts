/**
 * Runtime Tool Registry Loader
 * Loads tools for a specific MCP server for use in the runtime environment
 */

import { getToolsByServer, Tool } from '../services/tool-service';

/**
 * Load tools for a specific MCP server
 * @param serverId - The UUID of the server context
 * @returns Promise<Tool[]> - List of tools available for this server
 */
export async function loadTools(serverId: string): Promise<Tool[]> {
    try {
        const tools = await getToolsByServer(serverId);
        return tools;
    } catch (error) {
        console.error(`Error loading tools for server ${serverId}:`, error);
        throw new Error(`Failed to load tools for server ${serverId}`);
    }
}
