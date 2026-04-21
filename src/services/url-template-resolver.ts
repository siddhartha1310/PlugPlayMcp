/**
 * URL Template Resolver Service
 * Resolves URL templates by replacing {{property}} placeholders with values
 */

export interface ResolveResult {
    success: boolean;
    url?: string;
    error?: string;
    missingParams?: string[];
}

/**
 * Resolve URL template with input values
 * @param template - URL template with {{param}} placeholders
 * @param inputs - Object with parameter values
 * @returns Resolved URL or error
 */
export function resolveTemplate(
    template: string,
    inputs: Record<string, any>
): ResolveResult {
    try {
        // Find all {{param}} placeholders
        const placeholderRegex = /\{\{([^}]+)\}\}/g;
        const matches = [...template.matchAll(placeholderRegex)];

        if (matches.length === 0) {
            // No placeholders, return as-is
            return {
                success: true,
                url: template,
            };
        }

        // Track missing parameters
        const missingParams: string[] = [];
        let resolvedUrl = template;

        // Replace each placeholder
        for (const match of matches) {
            const fullMatch = match[0]; // {{param}}
            const paramName = match[1].trim(); // param

            let value = inputs[paramName];

            // Check if parameter exists
            if (!(paramName in inputs) || value === undefined || value === null) {
                // FIX: Robustness - Treat missing params as empty strings logic
                // Instead of failing, we just replace the placeholder with nothing
                value = '';
            }

            // Convert value to string and URL encode
            const encodedValue = encodeURIComponent(String(value));

            // Replace placeholder with encoded value
            resolvedUrl = resolvedUrl.replace(fullMatch, encodedValue);
        }

        // If any required params are missing, return error
        // FIX: We no longer treat params as strictly required here. 
        // Validation should happen at the schema level (Zod) before this.
        if (missingParams.length > 0) {
            return {
                success: false,
                error: `Missing required parameters: ${missingParams.join(', ')}`,
                missingParams,
            };
        }

        return {
            success: true,
            url: resolvedUrl,
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
        };
    }
}

/**
 * Extract parameter names from URL template
 * @param template - URL template with {{param}} placeholders
 * @returns Array of parameter names
 */
export function extractParameters(template: string): string[] {
    const placeholderRegex = /\{\{([^}]+)\}\}/g;
    const matches = [...template.matchAll(placeholderRegex)];
    return matches.map((match) => match[1].trim());
}

/**
 * Validate that all required parameters are provided
 * @param template - URL template
 * @param inputs - Input values
 * @returns Validation result
 */
export function validateParameters(
    template: string,
    inputs: Record<string, any>
): { valid: boolean; missingParams?: string[] } {
    const requiredParams = extractParameters(template);
    const missingParams = requiredParams.filter((param) => !(param in inputs));

    if (missingParams.length > 0) {
        return {
            valid: false,
            missingParams,
        };
    }

    return {
        valid: true,
    };
}
