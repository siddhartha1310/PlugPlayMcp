import * as yaml from 'js-yaml';
import $RefParser from '@apidevtools/json-schema-ref-parser';

export interface ToolCandidate {
    name: string;
    description: string;
    urlTemplate: string;
    httpMethod: string;
    inputSchema: object | null;
    responseFilter: any | null;
}

export interface SecuritySchemeCandidate {
    key: string;
    type: string;
    name?: string;
    in?: string;
    scheme?: string;
    description?: string;
}

export interface ParseResult {
    tools: ToolCandidate[];
    securitySchemes: SecuritySchemeCandidate[];
    errors: string[];
}

/**
 * Parse OpenAPI spec (JSON or YAML) and extract tools
 */
export async function parseOpenApiSpec(specContent: string): Promise<ParseResult> {
    const result: ParseResult = {
        tools: [],
        securitySchemes: [],
        errors: []
    };

    let spec: any;

    // 1. Parse content (JSON or YAML)
    try {
        spec = JSON.parse(specContent);
    } catch (e) {
        try {
            spec = yaml.load(specContent);
        } catch (e2: any) {
            result.errors.push(`Failed to parse spec: ${e2.message}`);
            return result;
        }
    }

    if (!spec || typeof spec !== 'object') {
        result.errors.push('Invalid spec format');
        return result;
    }

    // 2. Dereference Schemas (Handle $ref)
    try {
        // Dereference recursively to resolve all $refs
        spec = await $RefParser.dereference(spec);
    } catch (e: any) {
        result.errors.push(`Failed to dereference schemas: ${e.message}`);
        // Proceed with unresolved spec? No, likely broken. But let's try.
        // return result;
    }

    // 3. Validate Version
    const isOAS3 = !!spec.openapi;
    const isSwagger2 = !!spec.swagger;

    if (!isOAS3 && !isSwagger2) {
        result.errors.push('Unsupported spec version. Only OpenAPI 3.x and Swagger 2.0 are supported.');
        return result;
    }

    // 4. Extract Base URL
    let baseUrl = '';
    if (isOAS3 && spec.servers && spec.servers.length > 0) {
        baseUrl = spec.servers[0].url;
    } else if (isSwagger2 && spec.host) {
        const scheme = (spec.schemes && spec.schemes.length > 0) ? spec.schemes[0] : 'https';
        baseUrl = `${scheme}://${spec.host}${spec.basePath || ''}`;
    }

    // 4.5 Extract Security Schemes
    if (spec.components && spec.components.securitySchemes) {
        for (const [key, scheme] of Object.entries(spec.components.securitySchemes)) {
            const s = scheme as any;
            if (s.type === 'apiKey' || s.type === 'http') {
                result.securitySchemes.push({
                    key,
                    type: s.type,
                    name: s.name,
                    in: s.in,
                    scheme: s.scheme,
                    description: s.description
                });
            }
        }
    } else if (isSwagger2 && spec.securityDefinitions) {
        // Swagger 2 securityDefinitions
        for (const [key, scheme] of Object.entries(spec.securityDefinitions)) {
            const s = scheme as any;
            if (s.type === 'apiKey' || s.type === 'basic') {
                result.securitySchemes.push({
                    key,
                    type: s.type === 'basic' ? 'http' : 'apiKey',
                    name: s.name,
                    in: s.in,
                    scheme: s.type === 'basic' ? 'basic' : undefined,
                    description: s.description
                });
            }
        }
    }

    // 5. Iterate Paths
    const paths = spec.paths || {};

    // Identify parameters used for authentication to exclude them from tool inputs
    const blockedParams = new Set<string>();
    result.securitySchemes.forEach(s => {
        if (s.type === 'apiKey' && s.name) {
            blockedParams.add(s.name);
        }
    });

    for (const [pathKey, pathItem] of Object.entries(paths)) {
        if (!pathItem || typeof pathItem !== 'object') continue;

        const methods = ['get', 'post', 'put', 'patch', 'delete'];

        for (const method of methods) {
            const operation = (pathItem as any)[method];
            if (!operation) continue;

            try {
                // Build Tool Name
                let toolName = operation.operationId;
                if (!toolName) {
                    const cleanPath = pathKey.replace(/[^a-zA-Z0-9]/g, '_');
                    toolName = `${method}_${cleanPath}`.toLowerCase();
                }

                const description = operation.summary || operation.description || `Call ${method.toUpperCase()} ${pathKey}`;

                // URL Template: Convert {param} to {{param}}
                let normalizedPath = pathKey.replace(/\{([^}]+)\}/g, '{{$1}}');

                let fullUrl = baseUrl;
                if (fullUrl.endsWith('/') && normalizedPath.startsWith('/')) {
                    fullUrl = fullUrl.slice(0, -1);
                } else if (!fullUrl.endsWith('/') && !normalizedPath.startsWith('/') && fullUrl !== '') {
                    fullUrl = fullUrl + '/';
                }
                let urlTemplate = `${fullUrl}${normalizedPath}`;

                // Build Input Schema
                const properties: any = {};
                const required: string[] = [];

                const pathParams = (pathItem as any).parameters || [];
                const opParams = operation.parameters || [];
                const allParams = [...pathParams, ...opParams];

                for (const param of allParams) {
                    // Ref handling typically taken care of by dereference above
                    if (param.in === 'path' || param.in === 'query' || param.in === 'header') {
                        // Security Check: Skip if this param is handled by a security scheme
                        if (blockedParams.has(param.name)) {
                            continue;
                        }

                        const paramSchema = param.schema || param;
                        const type = paramSchema.type || 'string';
                        const desc = param.description || '';

                        properties[param.name] = {
                            type,
                            description: desc
                        };

                        if (param.required) required.push(param.name);

                        // Fix: Append query params to URL Template
                        if (param.in === 'query') {
                            const separator = urlTemplate.includes('?') ? '&' : '?';
                            urlTemplate += `${separator}${param.name}={{${param.name}}}`;
                        }
                    }
                }

                // Request Body
                if (method !== 'get' && method !== 'delete') {
                    if (operation.requestBody && operation.requestBody.content && operation.requestBody.content['application/json']) {
                        const bodySchema = operation.requestBody.content['application/json'].schema;
                        properties['body'] = {
                            type: 'object',
                            description: 'Request Body',
                            ...bodySchema
                        };
                        if (operation.requestBody.required) required.push('body');
                    }
                    const bodyParam = allParams.find((p: any) => p.in === 'body');
                    if (bodyParam) {
                        properties['body'] = {
                            type: 'object',
                            description: bodyParam.description || 'Request Body',
                            ...(bodyParam.schema || {})
                        };
                        if (bodyParam.required) required.push('body');
                    }
                }

                const inputSchema = {
                    type: 'object',
                    properties,
                    required: required.length > 0 ? required : undefined
                };

                // Build Response Filter (Schema)
                let responseFilter = null;
                if (operation.responses) {
                    // Prefer 200 > 2xx > default
                    const successCode = Object.keys(operation.responses).find(k => k.startsWith('2')) || 'default';
                    const response = operation.responses[successCode];
                    if (response) {
                        // OAS 3
                        if (response.content && response.content['application/json'] && response.content['application/json'].schema) {
                            responseFilter = response.content['application/json'].schema;
                        }
                        // Swagger 2
                        else if (response.schema) {
                            responseFilter = response.schema;
                        }
                    }
                }

                result.tools.push({
                    name: toolName,
                    description,
                    urlTemplate,
                    httpMethod: method.toUpperCase(),
                    inputSchema,
                    responseFilter
                });

            } catch (err: any) {
                result.errors.push(`Failed to parse operation ${method} ${pathKey}: ${err.message}`);
            }
        }
    }

    if (result.tools.length === 0 && result.errors.length === 0) {
        result.errors.push('No operations found in spec.');
    }

    return result;
}
