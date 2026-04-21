/**
 * Schema Validator Service
 * Validates input schemas using Zod before tool creation
 */

import { z } from 'zod';

// Define the structure of a valid input schema property
const inputSchemaPropertySchema = z.object({
    type: z.enum(['string', 'number', 'boolean', 'object', 'array']),
    description: z.string().optional(),
    default: z.any().optional(),
    enum: z.array(z.any()).optional(),
    minimum: z.number().optional(),
    maximum: z.number().optional(),
    minLength: z.number().optional(),
    maxLength: z.number().optional(),
    pattern: z.string().optional(),
    required: z.boolean().optional(),
});

// Input schema is an object where each key is a parameter name
// and each value is a property definition
const inputSchemaSchema = z.record(z.string(), inputSchemaPropertySchema);

export interface ValidationResult {
    valid: boolean;
    errors?: string[];
}

/**
 * Validate input schema structure
 * @param schema - Input schema to validate
 * @returns Validation result with errors if invalid
 */
export function validateInputSchema(schema: any): ValidationResult {
    try {
        // Validate that schema is an object
        if (typeof schema !== 'object' || schema === null || Array.isArray(schema)) {
            return {
                valid: false,
                errors: ['Input schema must be a valid object'],
            };
        }

        // Validate against Zod schema
        inputSchemaSchema.parse(schema);

        return {
            valid: true,
        };
    } catch (error) {
        if (error instanceof z.ZodError) {
            const errors = error.issues.map((err: any) => {
                const path = err.path.join('.');
                return `${path}: ${err.message}`;
            });

            return {
                valid: false,
                errors,
            };
        }

        return {
            valid: false,
            errors: ['Unknown validation error'],
        };
    }
}

/**
 * Convert JSON schema to Zod schema dynamically
 * This will be used at runtime for validating tool inputs
 * @param inputSchema - Input schema definition
 * @returns Zod schema for runtime validation
 */
export function convertToZodSchema(inputSchema: Record<string, any>): z.ZodObject<any> {
    const shape: Record<string, z.ZodTypeAny> = {};

    for (const [key, prop] of Object.entries(inputSchema)) {
        let zodType: z.ZodTypeAny;

        switch (prop.type) {
            case 'string':
                zodType = z.string();
                if (prop.minLength !== undefined) {
                    zodType = (zodType as z.ZodString).min(prop.minLength);
                }
                if (prop.maxLength !== undefined) {
                    zodType = (zodType as z.ZodString).max(prop.maxLength);
                }
                if (prop.pattern !== undefined) {
                    zodType = (zodType as z.ZodString).regex(new RegExp(prop.pattern));
                }
                if (prop.enum !== undefined) {
                    zodType = z.enum(prop.enum as [string, ...string[]]);
                }
                break;

            case 'number':
                zodType = z.number();
                if (prop.minimum !== undefined) {
                    zodType = (zodType as z.ZodNumber).min(prop.minimum);
                }
                if (prop.maximum !== undefined) {
                    zodType = (zodType as z.ZodNumber).max(prop.maximum);
                }
                break;

            case 'boolean':
                zodType = z.boolean();
                break;

            case 'object':
                zodType = z.object({});
                break;

            case 'array':
                // Auto-wrap single values into an array to be more forgiving
                zodType = z.preprocess((val) => {
                    if (Array.isArray(val)) return val;
                    if (val === undefined || val === null) return val;
                    return [val];
                }, z.array(z.any()));
                break;

            default:
                zodType = z.any();
        }

        // Handle optional fields
        // FIX: Robustness - Treat as optional if NOT explicitly required, or if a default exists
        // This matches standard JSON schema behavior where fields are optional by default
        if (!prop.required || prop.default !== undefined) {
            zodType = zodType.optional();
            if (prop.default !== undefined) {
                zodType = zodType.default(prop.default);
            }
        }

        shape[key] = zodType;
    }

    return z.object(shape);
}
