/**
 * Schema Converter Service
 * Converts internal metadata format back to Standard JSON Schema
 */

/**
 * Denormalize internal schema to Standard JSON Schema
 * @param internalSchema - Internal schema (flat metadata or partial schema)
 * @returns Standard JSON Schema object
 */
export function denormalizeSchema(internalSchema: any): any {
    if (!internalSchema || typeof internalSchema !== 'object') {
        return { type: 'object', properties: {} };
    }

    // If it's already a standard schema (has properties), return it
    if (internalSchema.properties && typeof internalSchema.properties === 'object') {
        return internalSchema;
    }

    const properties: any = {};
    const required: string[] = [];

    for (const [key, val] of Object.entries(internalSchema)) {
        if (val && typeof val === 'object') {
            const prop: any = { ...val };
            // required is handled at the object level in standard schema
            if (prop.required === true) {
                required.push(key);
            }
            delete prop.required;
            properties[key] = prop;
        }
    }

    return {
        type: 'object',
        properties,
        ...(required.length > 0 ? { required } : {})
    };
}
