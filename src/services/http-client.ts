/**
 * HTTP Client Service
 * Handles external API calls for tools
 */

import http from 'http';
import https from 'https';
import { URL } from 'url';

export interface HttpResponse {
    status: number;
    headers: http.IncomingHttpHeaders;
    data: any;
}

/**
 * Execute an HTTP request
 * @param urlStr - The full URL to request
 * @param options - Request options (method, headers, body)
 * @returns Promise<HttpResponse>
 */
export function executeHttpRequest(urlStr: string, options: {
    method?: string;
    headers?: Record<string, string>;
    body?: any;
    timeout?: number;
} = {}): Promise<HttpResponse> {
    return new Promise((resolve, reject) => {
        try {
            const url = new URL(urlStr);
            const lib = url.protocol === 'https:' ? https : http;

            const reqOptions: http.RequestOptions = {
                method: options.method || 'GET',
                headers: options.headers || {},
                timeout: options.timeout || 15000 // Default 15s timeout (Reduced to prevent Client Timeout)
            };

            const req = lib.request(urlStr, reqOptions, (res) => {
                let data = '';

                res.on('data', (chunk) => {
                    data += chunk;
                });

                res.on('end', () => {
                    let parsedData = data;
                    // Try to parse JSON
                    const contentType = res.headers['content-type'];
                    if (contentType && contentType.includes('application/json')) {
                        try {
                            parsedData = JSON.parse(data);
                        } catch (e) {
                            // Keep as string if parsing fails
                        }
                    } else {
                        // Attempt parse anyway if it looks like JSON? 
                        // For now, let's be strict or just try-catch everything if we want flexibility
                        try {
                            parsedData = JSON.parse(data);
                        } catch (e) {
                            // Ignore
                        }
                    }

                    resolve({
                        status: res.statusCode || 0,
                        headers: res.headers,
                        data: parsedData
                    });
                });
            });

            req.on('error', (error) => {
                reject(new Error(`Network error: ${error.message}`));
            });

            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Request timed out'));
            });

            if (options.body) {
                const bodyStr = typeof options.body === 'string'
                    ? options.body
                    : JSON.stringify(options.body);

                if (!reqOptions.headers) reqOptions.headers = {};
                const headers = reqOptions.headers as Record<string, string | number | string[]>;
                if (!headers['Content-Type']) {
                    headers['Content-Type'] = 'application/json';
                }

                req.write(bodyStr);
            }

            req.end();

        } catch (error: any) {
            reject(new Error(`Invalid URL or configuration: ${error.message}`));
        }
    });
}
