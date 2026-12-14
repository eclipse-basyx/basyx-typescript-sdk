// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

import type { ConceptDescription } from '@aas-core-works/aas-core3.1-typescript/types';
import type { ApiResult, ConditionalApiResult } from '../models/api';
import type { Query } from '../models/Query';
import type { QueryResult } from '../models/QueryResult';
import { ConceptDescriptionRepositoryService } from '../generated'; // Updated import
import { Configuration, RequiredError } from '../generated/runtime';
import { applyDefaults } from '../lib/apiConfig';
import { base64Encode } from '../lib/base64Url';
import { getConditionalErrorFields, getEtag, getNotModifiedResult } from '../lib/conditionalRequests';
import { convertApiCDToCoreCD, convertCoreCDToApiCD } from '../lib/convertConceptDescriptionTypes';
import { handleApiError } from '../lib/errorHandler';
import { convertQueryResult, toQueryRequestBody } from '../lib/queryRequests';

export class ConceptDescriptionRepositoryClient {
    private static requireIdentifier(value: string | null | undefined, field: string): string {
        if (value === null || value === undefined || value.trim() === '') {
            throw new RequiredError(field, `Required parameter "${field}" was null, undefined, or empty.`);
        }

        return value;
    }

    private static extractStatusCode(
        err: unknown,
        parsedError?: ConceptDescriptionRepositoryService.Result
    ): number | undefined {
        const responseStatus = (err as { response?: { status?: unknown } })?.response?.status;
        if (typeof responseStatus === 'number') {
            return responseStatus;
        }

        if (err instanceof RequiredError || (err as { name?: unknown })?.name === 'RequiredError') {
            return 400;
        }

        const code = parsedError?.messages?.[0]?.code;
        if (!code) {
            return undefined;
        }

        const parsedCode = Number.parseInt(code, 10);
        return Number.isNaN(parsedCode) ? undefined : parsedCode;
    }

    /**
     * Returns a specific Concept Description
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *  - cdIdentifier: The Concept Description’s unique id
     *  - ifNoneMatch?: Sent as `If-None-Match` header; returns `{ success: true; notModified: true }` without data if the representation still has this `etag`
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async getConceptDescriptionById<IfNoneMatch extends string | undefined = undefined>(options: {
        configuration: Configuration;
        cdIdentifier: string;
        ifNoneMatch?: IfNoneMatch;
    }): Promise<ConditionalApiResult<ConceptDescription, ConceptDescriptionRepositoryService.Result, IfNoneMatch>> {
        const { configuration, cdIdentifier, ifNoneMatch } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi(
                applyDefaults(configuration, { ifNoneMatch })
            );

            const encodedCdIdentifier = base64Encode(
                ConceptDescriptionRepositoryClient.requireIdentifier(cdIdentifier, 'cdIdentifier')
            );

            const response = await apiInstance.getConceptDescriptionByIdRaw({
                cdIdentifier: encodedCdIdentifier,
            });
            const result = await response.value();

            return {
                success: true,
                data: convertApiCDToCoreCD(result),
                statusCode: response.raw.status,
                etag: getEtag(response.raw),
            };
        } catch (err) {
            const notModified = getNotModifiedResult(err, ifNoneMatch);
            if (notModified) {
                return notModified;
            }

            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Deletes a Concept Description
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *  - cdIdentifier: The Concept Description’s unique id
     *  - ifMatch?: Sent as `If-Match` header; the request fails with `preconditionFailed` if the resource has changed since the `etag` was issued
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async deleteConceptDescriptionById(options: {
        configuration: Configuration;
        cdIdentifier: string;
        ifMatch?: string;
    }): Promise<ApiResult<void, ConceptDescriptionRepositoryService.Result>> {
        const { configuration, cdIdentifier, ifMatch } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi(
                applyDefaults(configuration, { ifMatch })
            );

            const encodedCdIdentifier = base64Encode(
                ConceptDescriptionRepositoryClient.requireIdentifier(cdIdentifier, 'cdIdentifier')
            );

            const response = await apiInstance.deleteConceptDescriptionByIdRaw({
                cdIdentifier: encodedCdIdentifier,
            });
            const result = await response.value();

            return { success: true, data: result, statusCode: response.raw.status, etag: getEtag(response.raw) };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Updates an existing Concept Description
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *  - cdIdentifier: The Concept Description’s unique id
     *  - conceptDescription: Concept Description object
     *  - ifMatch?: Sent as `If-Match` header; the request fails with `preconditionFailed` if the resource has changed since the `etag` was issued
     *  - ifNoneMatch?: Sent as `If-None-Match` header; use `*` to only create the resource (fails with `preconditionFailed` if it exists)
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async putConceptDescriptionById(options: {
        configuration: Configuration;
        cdIdentifier: string;
        conceptDescription: ConceptDescription;
        ifMatch?: string;
        ifNoneMatch?: string;
    }): Promise<ApiResult<ConceptDescription | void, ConceptDescriptionRepositoryService.Result>> {
        const { configuration, cdIdentifier, conceptDescription, ifMatch, ifNoneMatch } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi(
                applyDefaults(configuration, { ifMatch, ifNoneMatch })
            );

            const encodedCdIdentifier = base64Encode(
                ConceptDescriptionRepositoryClient.requireIdentifier(cdIdentifier, 'cdIdentifier')
            );

            const response = await apiInstance.putConceptDescriptionByIdRaw({
                cdIdentifier: encodedCdIdentifier,
                conceptDescription: convertCoreCDToApiCD(conceptDescription),
            });

            if (response.raw.status === 204) {
                return { success: true, data: undefined, statusCode: response.raw.status, etag: getEtag(response.raw) };
            }

            const result = await response.value();

            return {
                success: true,
                data: result ? convertApiCDToCoreCD(result) : undefined,
                statusCode: response.raw.status,
                etag: getEtag(response.raw),
            };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Returns all Concept Descriptions
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *  - idShort?: The Concept Description’s IdShort
     *  - isCaseOf?: IsCaseOf reference (UTF8-BASE64-URL-encoded)
     *  - dataSpecificationRef?: DataSpecification reference (UTF8-BASE64-URL-encoded)
     *  - limit?: The maximum number of elements in the response array
     *  - cursor?: A server-generated identifier retrieved from paging_metadata that specifies from which position the result listing should continue
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async getAllConceptDescriptions(options: {
        configuration: Configuration;
        idShort?: string;
        isCaseOf?: string;
        dataSpecificationRef?: string;
        limit?: number;
        cursor?: string;
    }): Promise<
        ApiResult<
            {
                pagedResult: ConceptDescriptionRepositoryService.PagedResultPagingMetadata | undefined;
                result: ConceptDescription[];
            },
            ConceptDescriptionRepositoryService.Result
        >
    > {
        const { configuration, idShort, isCaseOf, dataSpecificationRef, limit, cursor } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi(
                applyDefaults(configuration)
            );
            const encodedIsCaseOf = isCaseOf ? base64Encode(isCaseOf) : undefined;
            const encodedDataSpecificationRef = dataSpecificationRef ? base64Encode(dataSpecificationRef) : undefined;

            const response = await apiInstance.getAllConceptDescriptionsRaw({
                idShort: idShort,
                isCaseOf: encodedIsCaseOf,
                dataSpecificationRef: encodedDataSpecificationRef,
                limit: limit,
                cursor: cursor,
            });
            const result = await response.value();

            const conceptDescriptions = (result.result ?? []).map(convertApiCDToCoreCD);
            const pagedResult = result.paging_metadata;
            return {
                success: true,
                data: { pagedResult, result: conceptDescriptions },
                statusCode: response.raw.status,
                etag: getEtag(response.raw),
            };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Returns all Concept Descriptions that conform to the query (AAS Query Language)
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *  - query: The query, e.g. `new Query(new EqualComparison([new FieldOperand('$cd#idShort'), new StringLiteral('Voltage')]))`
     *  - limit?: The maximum number of elements in the response array
     *  - cursor?: A server-generated identifier retrieved from paging_metadata that specifies from which position the result listing should continue
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     * `data.resultType` is `'Identifier'` with `result: string[]` if the query selects `QuerySelect.Id`.
     */
    async queryConceptDescriptions(options: {
        configuration: Configuration;
        query: Query;
        limit?: number;
        cursor?: string;
    }): Promise<
        ApiResult<
            QueryResult<
                ConceptDescription,
                'ConceptDescription',
                ConceptDescriptionRepositoryService.PagedResultPagingMetadata
            >,
            ConceptDescriptionRepositoryService.Result
        >
    > {
        const { configuration, query, limit, cursor } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi(
                applyDefaults(configuration)
            );

            const response = await apiInstance.queryConceptDescriptionsRaw({
                query: toQueryRequestBody(query) as unknown as ConceptDescriptionRepositoryService.Query,
                limit: limit,
                cursor: cursor,
            });
            const result = await response.value();

            return {
                success: true,
                data: convertQueryResult(result, query, 'ConceptDescription', convertApiCDToCoreCD),
                statusCode: response.raw.status,
                etag: getEtag(response.raw),
            };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Creates a new Concept Description
     *
     * @param options Object containing:
     *  - configuration: The http request options.
     *  - conceptDescription: Concept Description object
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async postConceptDescription(options: {
        configuration: Configuration;
        conceptDescription: ConceptDescription;
    }): Promise<ApiResult<ConceptDescription, ConceptDescriptionRepositoryService.Result>> {
        const { configuration, conceptDescription } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi(
                applyDefaults(configuration)
            );

            const response = await apiInstance.postConceptDescriptionRaw({
                conceptDescription: convertCoreCDToApiCD(conceptDescription),
            });
            const result = await response.value();

            return {
                success: true,
                data: convertApiCDToCoreCD(result),
                statusCode: response.raw.status,
                etag: getEtag(response.raw),
            };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Returns an appropriate serialization based on the specified format
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *  - aasIds?: The Asset Administration Shell IDs
     *  - submodelIds?: The Submodel IDs
     *  - includeConceptDescriptions?: Include concept descriptions in the environment
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async generateSerializationByIds(options: {
        configuration: Configuration;
        aasIds?: string[];
        submodelIds?: string[];
        includeConceptDescriptions?: boolean;
    }): Promise<ApiResult<Blob, ConceptDescriptionRepositoryService.Result>> {
        const { configuration, aasIds, submodelIds, includeConceptDescriptions } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.SerializationAPIApi(
                applyDefaults(configuration)
            );

            const response = await apiInstance.generateSerializationByIdsRaw({
                aasIds: aasIds,
                submodelIds: submodelIds,
                includeConceptDescriptions: includeConceptDescriptions,
            });
            const result = await response.value();

            return { success: true, data: result, statusCode: response.raw.status, etag: getEtag(response.raw) };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }

    /**
     * Returns the self-describing information of a network resource (ServiceDescription)
     *
     * @param options Object containing:
     *  - configuration: The http request options
     *
     * @returns Either `{ success: true; data: ... }` or `{ success: false; error: ... }`.
     */
    async getSelfDescription(options: {
        configuration: Configuration;
    }): Promise<
        ApiResult<ConceptDescriptionRepositoryService.ServiceDescription, ConceptDescriptionRepositoryService.Result>
    > {
        const { configuration } = options;

        try {
            const apiInstance = new ConceptDescriptionRepositoryService.DescriptionAPIApi(applyDefaults(configuration));
            const response = await apiInstance.getSelfDescriptionRaw();
            const result = await response.value();

            return { success: true, data: result, statusCode: response.raw.status, etag: getEtag(response.raw) };
        } catch (err) {
            const customError = await handleApiError(err);
            return {
                success: false,
                error: customError,
                statusCode: ConceptDescriptionRepositoryClient.extractStatusCode(err, customError),
                ...getConditionalErrorFields(err),
            };
        }
    }
}
