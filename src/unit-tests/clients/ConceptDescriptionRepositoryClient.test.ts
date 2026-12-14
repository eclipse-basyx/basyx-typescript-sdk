// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

import { ConceptDescription as CoreConceptDescription } from '@aas-core-works/aas-core3.1-typescript/types';
import { type Mock, vi } from 'vitest';
import { ConceptDescriptionRepositoryClient } from '../../clients/ConceptDescriptionRepositoryClient';
import { ConceptDescriptionRepositoryService } from '../../generated';
import { Configuration } from '../../generated/runtime';
import { base64Encode } from '../../lib/base64Url';
import { convertApiCDToCoreCD, convertCoreCDToApiCD } from '../../lib/convertConceptDescriptionTypes';
import { handleApiError } from '../../lib/errorHandler';
import {
    AndExpression,
    BooleanLiteral,
    EqualComparison,
    FieldOperand,
    Query,
    QuerySelect,
    StringLiteral,
} from '../../models/Query';

// Mock the dependencies
vi.mock('../../generated');
vi.mock('../../lib/convertConceptDescriptionTypes');
vi.mock('../../lib/base64Url');
vi.mock('../../lib/errorHandler');

// Define mock constants

const ID_SHORT = 'conceptDescriptionIdShort';
const LIMIT = 10;
const CURSOR = 'cursor123';
const DATA_SPECIFICATION_REF = JSON.stringify({
    type: 'ExternalReference',
    keys: [
        {
            type: 'GlobalReference',
            value: 'https://example.com/ids/cd/1234',
        },
    ],
});
const IS_CASE_OF = JSON.stringify({
    type: 'ExternalReference',
    keys: [
        {
            type: 'ConceptDescription',
            value: 'https://example.com/ids/cd/1234',
        },
    ],
});
const API_CD1: ConceptDescriptionRepositoryService.ConceptDescription = {
    id: 'https://example.com/ids/cd/1234',
    modelType: 'ConceptDescription',
};
const API_CD2: ConceptDescriptionRepositoryService.ConceptDescription = {
    id: 'https://example.com/ids/cd/5678',
    modelType: 'ConceptDescription',
};
const CORE_CD1: CoreConceptDescription = new CoreConceptDescription('https://example.com/ids/cd/1234');
const CORE_CD2: CoreConceptDescription = new CoreConceptDescription('https://example.com/ids/cd/5678');
const TEST_CONFIGURATION = new Configuration({
    basePath: 'http://localhost:8083',
    fetchApi: globalThis.fetch,
});
const SERIALIZATION_BLOB = new Blob(['serialized-environment'], { type: 'application/json' });
const SERVICE_DESCRIPTION: ConceptDescriptionRepositoryService.ServiceDescription = {
    profiles: ['concept-description-repository-service-profile'],
};
const apiResponse = <T>(value: T, status = 200) => ({
    raw: { status },
    value: vi.fn().mockResolvedValue(value),
});

describe('ConceptDescriptionRepositoryClient', () => {
    // Helper function to create expected configuration matcher
    const expectConfigurationCall = () =>
        expect.objectContaining({
            basePath: 'http://localhost:8083',
            fetchApi: globalThis.fetch,
        });

    // Create mock for ConceptDescriptionRepositoryAPIApi
    const mockApiInstance = {
        queryConceptDescriptionsRaw: vi.fn(),
        getAllConceptDescriptionsRaw: vi.fn(),
        postConceptDescriptionRaw: vi.fn(),
        deleteConceptDescriptionByIdRaw: vi.fn(),
        getConceptDescriptionByIdRaw: vi.fn(),
        putConceptDescriptionByIdRaw: vi.fn(),
        generateSerializationByIdsRaw: vi.fn(),
        getSelfDescriptionRaw: vi.fn(),
    };

    // Mock constructor
    const MockCDRepository = vi.fn(function () {
        return mockApiInstance;
    });

    beforeEach(() => {
        vi.clearAllMocks();
        // Setup mock for base64Encode
        (base64Encode as Mock).mockImplementation((input) => `encoded_${input}`);
        // Setup mock for constructor
        (ConceptDescriptionRepositoryService.ConceptDescriptionRepositoryAPIApi as unknown as Mock).mockImplementation(
            MockCDRepository
        );
        (ConceptDescriptionRepositoryService.SerializationAPIApi as unknown as Mock).mockImplementation(
            MockCDRepository
        );
        (ConceptDescriptionRepositoryService.DescriptionAPIApi as unknown as Mock).mockImplementation(MockCDRepository);
        // Setup mocks for conversion functions
        (convertApiCDToCoreCD as Mock).mockImplementation((conceptDescription) => {
            if (conceptDescription.id === API_CD1.id) return CORE_CD1;
            if (conceptDescription.id === API_CD2.id) return CORE_CD2;
            return null;
        });
        (convertCoreCDToApiCD as Mock).mockImplementation((conceptDescription) => {
            if (conceptDescription.id === CORE_CD1.id) return API_CD1;
            if (conceptDescription.id === CORE_CD2.id) return API_CD2;
            return null;
        });

        // Mock the error handler to return a standardized Result
        (handleApiError as Mock).mockImplementation(async (err) => {
            // If the error already has messages, return it as is
            if (err?.messages) return err;

            // Create a standard Result with messages
            const timestamp = '2025-04-15T21:20:54.631Z';
            const message: ConceptDescriptionRepositoryService.Message = {
                code: '400',
                messageType: 'Exception',
                text: err.message || 'Error occurred',
                timestamp: timestamp,
            };

            return { messages: [message] };
        });
    });

    // Mock console.error to prevent logging during tests
    beforeAll(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterAll(() => {
        (console.error as Mock).mockRestore();
    });

    it('should return Concept Descriptions on successful response', async () => {
        // Arrange
        const pagedResult: ConceptDescriptionRepositoryService.PagedResultPagingMetadata = {
            cursor: CURSOR,
        };
        mockApiInstance.getAllConceptDescriptionsRaw.mockResolvedValue(
            apiResponse(
                {
                    paging_metadata: pagedResult,
                    result: [API_CD1, API_CD2],
                },
                200
            )
        );

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.getAllConceptDescriptions({
            configuration: TEST_CONFIGURATION,
            idShort: ID_SHORT,
            isCaseOf: IS_CASE_OF,
            dataSpecificationRef: DATA_SPECIFICATION_REF,
            limit: LIMIT,
            cursor: CURSOR,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.getAllConceptDescriptionsRaw).toHaveBeenCalledWith({
            idShort: ID_SHORT,
            isCaseOf: `encoded_${IS_CASE_OF}`,
            dataSpecificationRef: `encoded_${DATA_SPECIFICATION_REF}`,
            limit: LIMIT,
            cursor: CURSOR,
        });
        expect(convertApiCDToCoreCD).toHaveBeenCalledTimes(2);
        expect(response.success).toBe(true);

        if (response.success) {
            expect(response.data.pagedResult).toBe(pagedResult);
            expect(response.data.result).toEqual([CORE_CD1, CORE_CD2]);
        }
    });

    it('should handle errors when fetching Concept Descriptions', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getAllConceptDescriptionsRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.getAllConceptDescriptions({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should create a new Concept Description', async () => {
        // Arrange
        mockApiInstance.postConceptDescriptionRaw.mockResolvedValue(apiResponse(API_CD1, 201));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.postConceptDescription({
            configuration: TEST_CONFIGURATION,
            conceptDescription: CORE_CD1,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.postConceptDescriptionRaw).toHaveBeenCalledWith({
            conceptDescription: API_CD1,
        });
        expect(convertCoreCDToApiCD).toHaveBeenCalledWith(CORE_CD1);
        expect(convertApiCDToCoreCD).toHaveBeenCalledWith(API_CD1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_CD1);
        }
    });

    it('should handle errors when creating a Concept Description', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.postConceptDescriptionRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.postConceptDescription({
            configuration: TEST_CONFIGURATION,
            conceptDescription: CORE_CD1,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should delete a ConceptDescription', async () => {
        // Arrange
        mockApiInstance.deleteConceptDescriptionByIdRaw.mockResolvedValue(apiResponse(undefined, 204));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.deleteConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_CD1.id);
        expect(mockApiInstance.deleteConceptDescriptionByIdRaw).toHaveBeenCalledWith({
            cdIdentifier: `encoded_${CORE_CD1.id}`,
        });
        expect(response.success).toBe(true);
    });

    it('should handle errors when deleting a Concept Description', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.deleteConceptDescriptionByIdRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.deleteConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should get a Concept Description by ID', async () => {
        // Arrange
        mockApiInstance.getConceptDescriptionByIdRaw.mockResolvedValue(apiResponse(API_CD1, 200));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.getConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_CD1.id);
        expect(mockApiInstance.getConceptDescriptionByIdRaw).toHaveBeenCalledWith({
            cdIdentifier: `encoded_${CORE_CD1.id}`,
        });
        expect(convertApiCDToCoreCD).toHaveBeenCalledWith(API_CD1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_CD1);
        }
    });

    it('should handle errors when getting a Concept Description by ID', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getConceptDescriptionByIdRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.getConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should update a Concept Description', async () => {
        // Arrange
        mockApiInstance.putConceptDescriptionByIdRaw.mockResolvedValue(apiResponse(undefined, 204));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.putConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
            conceptDescription: CORE_CD1,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_CD1.id);
        expect(mockApiInstance.putConceptDescriptionByIdRaw).toHaveBeenCalledWith({
            cdIdentifier: `encoded_${CORE_CD1.id}`,
            conceptDescription: API_CD1,
        });
        expect(convertCoreCDToApiCD).toHaveBeenCalledWith(CORE_CD1);
        expect(response.success).toBe(true);
    });

    it('should create a new Concept Description during update', async () => {
        // Arrange
        mockApiInstance.putConceptDescriptionByIdRaw.mockResolvedValue(apiResponse(API_CD1, 201));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.putConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
            conceptDescription: CORE_CD1,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_CD1.id);
        expect(mockApiInstance.putConceptDescriptionByIdRaw).toHaveBeenCalledWith({
            cdIdentifier: `encoded_${CORE_CD1.id}`,
            conceptDescription: API_CD1,
        });
        expect(convertCoreCDToApiCD).toHaveBeenCalledWith(CORE_CD1);
        expect(convertApiCDToCoreCD).toHaveBeenCalledWith(API_CD1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_CD1); // After conversion
        }
    });

    it('should handle errors when updating a Concept Description', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.putConceptDescriptionByIdRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.putConceptDescriptionById({
            configuration: TEST_CONFIGURATION,
            cdIdentifier: CORE_CD1.id,
            conceptDescription: CORE_CD1,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should generate serialization by IDs', async () => {
        // Arrange
        mockApiInstance.generateSerializationByIdsRaw.mockResolvedValue(apiResponse(SERIALIZATION_BLOB, 200));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.generateSerializationByIds({
            configuration: TEST_CONFIGURATION,
            aasIds: ['aas-1'],
            submodelIds: ['sm-1'],
            includeConceptDescriptions: true,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.generateSerializationByIdsRaw).toHaveBeenCalledWith({
            aasIds: ['aas-1'],
            submodelIds: ['sm-1'],
            includeConceptDescriptions: true,
        });
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(SERIALIZATION_BLOB);
        }
    });

    it('should handle errors when generating serialization', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.generateSerializationByIdsRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.generateSerializationByIds({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should return service description', async () => {
        // Arrange
        mockApiInstance.getSelfDescriptionRaw.mockResolvedValue(apiResponse(SERVICE_DESCRIPTION, 200));

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.getSelfDescription({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.getSelfDescriptionRaw).toHaveBeenCalledWith();
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(SERVICE_DESCRIPTION);
        }
    });

    it('should handle errors when getting service description', async () => {
        // Arrange
        const errorResult: ConceptDescriptionRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getSelfDescriptionRaw.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new ConceptDescriptionRepositoryClient();

        // Act
        const response = await client.getSelfDescription({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    describe('queryConceptDescriptions', () => {
        const QUERY = new Query(new EqualComparison([new FieldOperand('$cd#idShort'), new StringLiteral('Voltage')]));
        const QUERY_JSON = { $condition: { $eq: [{ $field: '$cd#idShort' }, { $strVal: 'Voltage' }] } };
        const queryRaw = () => (mockApiInstance as unknown as Record<string, Mock>).queryConceptDescriptionsRaw;
        const queryResponse = (value: unknown, status = 200) => ({
            raw: { status },
            value: vi.fn().mockResolvedValue(value),
        });

        it('should return Concept Descriptions that conform to the query', async () => {
            // Arrange
            const pagedResult = { cursor: 'next-cursor' };
            queryRaw().mockResolvedValue(queryResponse({ paging_metadata: pagedResult, result: [API_CD1, API_CD2] }));

            const client = new ConceptDescriptionRepositoryClient();

            // Act
            const response = await client.queryConceptDescriptions({
                configuration: TEST_CONFIGURATION,
                query: QUERY,
                limit: 2,
                cursor: 'current-cursor',
            });

            // Assert
            expect(MockCDRepository).toHaveBeenCalledWith(expectConfigurationCall());
            expect(queryRaw()).toHaveBeenCalledWith({ query: QUERY_JSON, limit: 2, cursor: 'current-cursor' });
            expect(convertApiCDToCoreCD).toHaveBeenCalledTimes(2);
            expect(response.success).toBe(true);
            if (response.success) {
                expect(response.statusCode).toBe(200);
                expect(response.data.pagedResult).toBe(pagedResult);
                expect(response.data.resultType).toBe('ConceptDescription');
                expect(response.data.result).toEqual([CORE_CD1, CORE_CD2]);
            }
        });

        it('should return identifiers if the query selects them', async () => {
            // Arrange
            queryRaw().mockResolvedValue(
                queryResponse({
                    paging_metadata: { resultType: 'Identifier' },
                    result: [API_CD1.id, API_CD2.id],
                })
            );

            const client = new ConceptDescriptionRepositoryClient();

            // Act
            const response = await client.queryConceptDescriptions({
                configuration: TEST_CONFIGURATION,
                query: new Query(QUERY.condition, QuerySelect.Id),
            });

            // Assert
            expect(queryRaw()).toHaveBeenCalledWith({
                query: { $select: 'id', ...QUERY_JSON },
                limit: undefined,
                cursor: undefined,
            });
            expect(convertApiCDToCoreCD).not.toHaveBeenCalled();
            expect(response.success).toBe(true);
            if (response.success) {
                expect(response.data.resultType).toBe('Identifier');
                expect(response.data.result).toEqual([API_CD1.id, API_CD2.id]);
            }
        });

        it('should handle errors when querying Concept Descriptions', async () => {
            // Arrange
            const errorResult = {
                messages: [
                    {
                        code: '400',
                        messageType: 'Error' as const,
                        text: 'field $and length: must be >= 2',
                        timestamp: '2025-04-15T21:20:54.631Z',
                    },
                ],
            };
            queryRaw().mockRejectedValue({ response: { status: 400 } });
            (handleApiError as Mock).mockResolvedValue(errorResult);

            const client = new ConceptDescriptionRepositoryClient();

            // Act
            const response = await client.queryConceptDescriptions({
                configuration: TEST_CONFIGURATION,
                query: new Query(new AndExpression([new BooleanLiteral(true)])),
            });

            // Assert
            expect(queryRaw()).toHaveBeenCalledWith({
                query: { $condition: { $and: [{ $boolean: true }] } },
                limit: undefined,
                cursor: undefined,
            });
            expect(response.success).toBe(false);
            if (!response.success) {
                expect(response.statusCode).toBe(400);
                expect(response.error).toEqual(errorResult);
            }
        });

        it('should fail with bad request without a query', async () => {
            // Arrange
            const client = new ConceptDescriptionRepositoryClient();

            // Act
            const response = await client.queryConceptDescriptions({
                configuration: TEST_CONFIGURATION,
                query: undefined as unknown as Query,
            });

            // Assert
            expect(queryRaw()).not.toHaveBeenCalled();
            expect(response.success).toBe(false);
            if (!response.success) {
                expect(response.statusCode).toBe(400);
            }
        });
    });
});
