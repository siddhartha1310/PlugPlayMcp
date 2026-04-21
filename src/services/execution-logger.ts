/**
 * Execution Logger Service
 * Logs the lifecycle of tool executions.
 */

import { query } from '../db';

/**
 * Log the start of a tool execution.
 * @param toolId - The UUID of the tool being executed
 * @param inputs - The execution arguments
 * @returns Promise<string> - The UUID of the execution record
 */
export async function logExecutionStart(toolId: string, inputs: any): Promise<string> {
    const sql = `
        INSERT INTO tool_executions (tool_id, inputs, status, created_at)
        VALUES ($1, $2, 'started', NOW())
        RETURNING id
    `;

    // Ensure inputs are valid JSON for PG
    const safeInputs = JSON.stringify(inputs);
    const result = await query(sql, [toolId, safeInputs]);

    if (result.rows.length === 0) {
        throw new Error('Failed to create execution log');
    }

    return result.rows[0].id;
}

/**
 * Log the successful completion of a tool execution.
 * @param executionId - The UUID of the execution record
 * @param output - The tool output
 * @param durationMs - Execution duration in milliseconds
 */
export async function logExecutionSuccess(executionId: string, output: any, durationMs: number): Promise<void> {
    const sql = `
        UPDATE tool_executions 
        SET status = 'success', output = $2, duration_ms = $3
        WHERE id = $1
    `;

    // Ensure output is valid JSON for PG
    // If output is a string (like empty body), PG rejects it if not quoted. 
    // JSON.stringify handles formatting it as a JSON string (e.g. "" -> "\"\"") or Object -> string
    const safeOutput = output === undefined ? null : JSON.stringify(output);

    await query(sql, [executionId, safeOutput, durationMs]);
}

/**
 * Log the failure of a tool execution.
 * @param executionId - The UUID of the execution record
 * @param error - The error message or object
 * @param durationMs - Execution duration in milliseconds
 */
export async function logExecutionFailure(executionId: string, error: any, durationMs: number): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : String(error);

    const sql = `
        UPDATE tool_executions 
        SET status = 'error', error_message = $2, duration_ms = $3
        WHERE id = $1
    `;

    await query(sql, [executionId, errorMessage, durationMs]);
}
