
import { Request, Response } from 'express';
import { parseOpenApiSpec, SecuritySchemeCandidate } from '../../services/openapi-service';
import { createExternalApiConfig, listExternalApiConfigs } from '../../services/external-api-service';

export async function importExternalApiHandler(req: Request, res: Response) {
    try {
        const { spec, name } = req.body;

        if (!spec) {
            return res.status(400).json({ error: 'Missing required field: spec' });
        }

        if (!req.user || !req.user.user_id) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const userId = req.user.user_id;

        // 1. Parse Spec
        const parseResult = await parseOpenApiSpec(spec);

        // We focus only on securitySchemes
        if (parseResult.securitySchemes.length === 0) {
            return res.status(400).json({
                error: 'No security schemes found in the provided specification.',
                details: parseResult.errors
            });
        }

        // 2. Determine Title for naming
        let specTitle = name || '';
        if (!specTitle) {
            specTitle = 'Imported API';
            try {
                const match = spec.match(/title:\s*(.+)$/m) || spec.match(/"title":\s*"([^"]+)"/);
                if (match) specTitle = match[1].replace(/['"]/g, '').trim();
            } catch (e) {
                // ignore
            }
        }

        // 3. Process Schemes
        const summary = {
            createdCount: 0,
            skippedCount: 0,
            errors: [] as string[]
        };

        const existingConfigs = await listExternalApiConfigs(userId);
        const existingNames = new Set(existingConfigs.map(c => c.name));

        for (const scheme of parseResult.securitySchemes) {
            const configName = parseResult.securitySchemes.length > 1
                ? `${specTitle} - ${scheme.key}`
                : specTitle;

            if (existingNames.has(configName)) {
                summary.skippedCount++;
                continue;
            }

            // Map Scheme to Config
            const headers: Record<string, string> = {};

            if (scheme.type === 'http') {
                if (scheme.scheme === 'bearer') {
                    headers['Authorization'] = 'Bearer ENTER_TOKEN_HERE';
                } else if (scheme.scheme === 'basic') {
                    headers['Authorization'] = 'Basic ENTER_TOKEN_HERE';
                } else {
                    headers['Authorization'] = 'ENTER_TOKEN_HERE';
                }
            } else if (scheme.type === 'apiKey') {
                const paramName = scheme.name || scheme.key;
                if (scheme.in === 'header') {
                    headers[paramName] = 'ENTER_KEY_HERE';
                } else if (scheme.in === 'query') {
                    // Check explicit allow-list for simple names
                    if (['appid', 'api_key', 'key', 'q'].includes(paramName.toLowerCase())) {
                        headers[paramName] = 'ENTER_KEY_HERE';
                    } else {
                        headers[`QUERY_${paramName}`] = 'ENTER_KEY_HERE';
                    }
                } else if (scheme.in === 'cookie') {
                    headers[`Cookie`] = `${paramName}=ENTER_KEY_HERE`;
                }
            } else {
                // OAuth2 etc - generic
                headers['Authorization'] = 'Bearer ENTER_TOKEN_HERE';
            }

            try {
                await createExternalApiConfig(userId, configName, headers);
                summary.createdCount++;
            } catch (err: any) {
                summary.errors.push(`Failed to create config ${configName}: ${err.message}`);
            }
        }

        res.json({
            success: true,
            summary,
            schemesFound: parseResult.securitySchemes.length
        });

    } catch (error: any) {
        console.error('Import External API Error:', error);
        res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
}
