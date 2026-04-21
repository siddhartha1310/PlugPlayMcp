/**
 * Response Field Extractor Service
 * Filters JSON data based on a filter definition.
 */

/**
 * Extract fields from data based on filter
 * @param data - The source data (object or array)
 * @param filter - The filter definition (true, or object with keys to keep)
 * @returns The filtered data
 */
export function extractFields(data: any, filter: any): any {
    // 1. If filter is boolean true, keep everything
    if (filter === true) {
        return data;
    }

    // 2. If data is null/undefined, return as is
    if (data === null || data === undefined) {
        return data;
    }

    // 3. If filter is internal metadata leaf node, return data
    // This allows { type: 'string' } to match 'John Doe'
    // Exclude JSON Schema objects with 'items' (arrays) or 'properties' (objects)
    if (filter && typeof filter === 'object' && filter.type && !filter.properties && !filter.items) {
        return data;
    }

    // 3.2. Handle JSON Schema / Internal Format with 'properties'
    if (filter && typeof filter === 'object' && filter.properties) {
        return extractFields(data, filter.properties);
    }

    // 3.5. JSON Schema array format: { type: 'array', items: {...} }
    if (filter && typeof filter === 'object' && filter.type === 'array' && filter.items) {
        if (!Array.isArray(data)) return undefined;
        return data.map(item => extractFields(item, filter.items));
    }

    // 4. If data is Array, apply filter to each item
    if (Array.isArray(data)) {
        return data.map(item => extractFields(item, filter));
    }

    // 5. If data is Object and filter is Object, pick keys
    if (typeof data === 'object' && typeof filter === 'object') {
        const result: any = {};
        for (const key of Object.keys(filter)) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                result[key] = extractFields(data[key], filter[key]);
            }
        }
        return result;
    }

    return undefined;
}
