// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

//import { FetchError, Message, RequiredError, ResponseError, Result } from '../generated';
import {
    AasDiscoveryService,
    AasRegistryService,
    AasRepositoryService,
    AasxFileService,
    ConceptDescriptionRepositoryService,
    SubmodelRegistryService,
    SubmodelRepositoryService,
} from '../generated';
import { FetchError, RequiredError, ResponseError } from '../generated/runtime';

function getResponseStatus(err: unknown): number | undefined {
    const response = (err as { response?: { status?: unknown } })?.response;
    return typeof response?.status === 'number' ? response.status : undefined;
}

function isResponseErrorLike(err: unknown): err is { message?: string; response: Response } {
    return (
        getResponseStatus(err) !== undefined &&
        typeof (err as { response?: { json?: unknown } }).response?.json === 'function'
    );
}

function isRequiredErrorLike(err: unknown): err is { message?: string; field?: string } {
    return err instanceof RequiredError || (err as { name?: unknown })?.name === 'RequiredError';
}
/**
 * Returns the current time as a UTC date-time string matching the timestamp
 * pattern of the AAS API Message schema.
 */
function currentTimestamp(): string {
    return new Date().toISOString();
}

/**
 * Processes errors from API calls and standardizes them to a Result object
 * with a consistent messages array following the API spec guidelines.
 *
 * @param err The error thrown during an API call
 * @returns A standardized Result object containing error messages
 */
export async function handleApiError(
    err: unknown
): Promise<
    | AasRepositoryService.Result
    | SubmodelRepositoryService.Result
    | ConceptDescriptionRepositoryService.Result
    | AasRegistryService.Result
    | SubmodelRegistryService.Result
    | AasDiscoveryService.Result
    | AasxFileService.Result
> {
    try {
        // Check if the error already has the expected format with messages array
        const errorAny = err as any;
        if (errorAny?.messages && Array.isArray(errorAny.messages)) {
            return { messages: errorAny.messages };
        }

        const timestamp = currentTimestamp();

        let message:
            | AasRepositoryService.Message
            | SubmodelRepositoryService.Message
            | ConceptDescriptionRepositoryService.Message
            | AasRegistryService.Message
            | SubmodelRegistryService.Message
            | AasDiscoveryService.Message
            | AasxFileService.Message = {
            code: '500',
            messageType: 'Exception',
            timestamp: timestamp,
            text: 'Unknown error',
        };

        // Handle different error types
        if (isRequiredErrorLike(err)) {
            message = {
                code: '400',
                messageType: 'Exception',
                text: err.message || `Required parameter missing: ${err.field}`,
                timestamp: timestamp,
            };
        } else if (err instanceof ResponseError || isResponseErrorLike(err)) {
            // Try to parse response body for messages
            const responseBody = err.response;

            try {
                // Check if the response already contains a messages array
                const responseData = responseBody && responseBody.json ? await responseBody.json() : null;

                if (responseData?.messages && Array.isArray(responseData.messages)) {
                    return { messages: responseData.messages };
                }

                // Otherwise, create a message with the status code
                message = {
                    code: err.response.status.toString(),
                    messageType: 'Exception',
                    text: err.message || `HTTP ${err.response.status} - Response returned an error code`,
                    timestamp: timestamp,
                };
            } catch {
                // If we can't parse the body, create a basic message
                message = {
                    code: err.response.status.toString(),
                    messageType: 'Exception',
                    text: `HTTP ${err.response.status} - Response returned an error code`,
                    timestamp: timestamp,
                };
            }
        } else if (err instanceof FetchError) {
            message = {
                code: '0',
                messageType: 'Exception',
                text: err.message || 'Network request failed',
                timestamp: timestamp,
            };
        } else if (err instanceof Error) {
            message = {
                code: '500',
                messageType: 'Exception',
                text: err.message || 'Unknown error occurred',
                timestamp: timestamp,
            };
        }

        return { messages: [message] };
    } catch (handlerError) {
        // If our error handler throws an error, capture that and return a fallback error
        console.error('Error in error handler:', handlerError);

        const timestamp = currentTimestamp();

        return {
            messages: [
                {
                    code: '500',
                    messageType: 'Exception',
                    text: 'An error occurred while processing another error',
                    timestamp: timestamp,
                },
            ],
        };
    }
}
