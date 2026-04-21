import { Request, Response } from 'express';
import { query } from '../../db';

/**
 * GET /api/logs
 * Fetch execution logs for a specific server (paginated) or all user logs
 * Query Params:
 *  - serverId: string (optional)
 *  - limit: number (default 50)
 *  - offset: number (default 0)
 */
export async function getExecutionLogs(req: Request, res: Response) {
    try {
        const { serverId, limit = '50', offset = '0' } = req.query;

        // Ensure user is authenticated
        if (!req.user || !req.user.user_id) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const userId = req.user.user_id;

        const limitNum = parseInt(limit as string, 10);
        const offsetNum = parseInt(offset as string, 10);

        if (isNaN(limitNum) || isNaN(offsetNum)) {
            return res.status(400).json({ error: 'Invalid limit or offset' });
        }

        let logsSql = `
            SELECT 
                te.id,
                te.tool_id,
                t.tool_name,
                te.status,
                te.inputs,
                te.output,
                te.error_message,
                te.duration_ms,
                te.created_at,
                s.name as server_name
            FROM tool_executions te
            JOIN tools t ON te.tool_id = t.id
            JOIN mcp_servers s ON t.server_id = s.id
            WHERE s.user_id = $1
        `;

        let countSql = `
            SELECT COUNT(*) as total
            FROM tool_executions te
            JOIN tools t ON te.tool_id = t.id
            JOIN mcp_servers s ON t.server_id = s.id
            WHERE s.user_id = $1
        `;

        const queryParams: any[] = [userId];
        let paramIndex = 2;

        if (serverId) {
            logsSql += ` AND t.server_id = $${paramIndex}`;
            countSql += ` AND t.server_id = $${paramIndex}`;
            queryParams.push(serverId);
            paramIndex++;
        }

        logsSql += ` ORDER BY te.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        queryParams.push(limitNum, offsetNum);

        const countParams = serverId ? [userId, serverId] : [userId];

        const [logsResult, countResult] = await Promise.all([
            query(logsSql, queryParams),
            query(countSql, countParams)
        ]);

        res.json({
            logs: logsResult.rows,
            total: parseInt(countResult.rows[0].total, 10),
            limit: limitNum,
            offset: offsetNum
        });

    } catch (error: any) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ error: 'Failed to fetch logs' });
    }
}
