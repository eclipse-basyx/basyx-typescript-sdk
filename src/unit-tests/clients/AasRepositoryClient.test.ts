// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

// Import necessary types
//import type { PagedResultPagingMetadata, Result } from '../../generated';
import {
    AssetAdministrationShell as CoreAssetAdministrationShell,
    AssetInformation as CoreAssetInformation,
    AssetKind,
    Key as CoreKey,
    KeyTypes,
    Reference as CoreReference,
    ReferenceTypes,
} from '@aas-core-works/aas-core3.1-typescript/types';
import { type Mock, vi } from 'vitest';
import { AasRepositoryClient } from '../../clients/AasRepositoryClient';
import { AasRepositoryService } from '../../generated';
import { Configuration } from '../../generated/runtime';
import { base64Encode } from '../../lib/base64Url';
import {
    convertApiAasToCoreAas,
    convertApiAssetInformationToCoreAssetInformation,
    convertApiReferenceToCoreReference,
    convertCoreAasToApiAas,
    convertCoreAssetInformationToApiAssetInformation,
    convertCoreReferenceToApiReference,
} from '../../lib/convertAasTypes';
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
//vi.mock('../../generated');
vi.mock('../../generated');
vi.mock('../../lib/convertAasTypes');
vi.mock('../../lib/base64Url');
vi.mock('../../lib/errorHandler');

// Define mock constants
const ASSET_IDS = [
    { name: 'globalAssetId', value: 'https://example.com/ids/asset/7600_5912_3951_6917' },
    { name: 'globalAssetId', value: 'https://example.com/ids/asset/7600_5912_3951_6918' },
];
const ID_SHORT = 'shellIdShort';
const LIMIT = 10;
const CURSOR = 'cursor123';
const API_AAS1: AasRepositoryService.AssetAdministrationShell = {
    id: 'https://example.com/ids/aas/7600_5912_3951_6917',
    modelType: 'AssetAdministrationShell',
    assetInformation: { assetKind: 'Instance' },
};
const API_AAS2: AasRepositoryService.AssetAdministrationShell = {
    id: 'https://example.com/ids/aas/7600_5912_3951_6918',
    modelType: 'AssetAdministrationShell',
    assetInformation: { assetKind: 'Instance' },
};
const CORE_AAS1: CoreAssetAdministrationShell = new CoreAssetAdministrationShell(
    'https://example.com/ids/aas/7600_5912_3951_6917',
    new CoreAssetInformation(AssetKind.Instance)
);
const CORE_AAS2: CoreAssetAdministrationShell = new CoreAssetAdministrationShell(
    'https://example.com/ids/aas/7600_5912_3951_6918',
    new CoreAssetInformation(AssetKind.Instance)
);
const API_ASSET_INFO: AasRepositoryService.AssetInformation = {
    assetKind: 'Instance',
};
const CORE_ASSET_INFO: CoreAssetInformation = new CoreAssetInformation(AssetKind.Instance);
const MOCK_BLOB = new Blob(['test data'], { type: 'application/octet-stream' });
const API_REFERENCE1: AasRepositoryService.Reference = {
    type: 'ExternalReference',
    keys: [
        {
            type: 'GlobalReference',
            value: 'https://example.com/ids/submodel/7600_5912_3951_6917',
        },
    ],
};
const CORE_REFERENCE1: CoreReference = new CoreReference(ReferenceTypes.ExternalReference, [
    new CoreKey(KeyTypes.GlobalReference, 'https://example.com/ids/submodel/7600_5912_3951_6917'),
]);
const API_REFERENCE2: AasRepositoryService.Reference = {
    type: 'ExternalReference',
    keys: [
        {
            type: 'GlobalReference',
            value: 'https://example.com/ids/submodel/7600_5912_3951_6918',
        },
    ],
};
const CORE_REFERENCE2: CoreReference = new CoreReference(ReferenceTypes.ExternalReference, [
    new CoreKey(KeyTypes.GlobalReference, 'https://example.com/ids/submodel/7600_5912_3951_6918'),
]);
const fileName = 'thumbnail.png';
const submodelId = 'https://example.com/ids/submodel/7600_5912_3951_6917';
const TEST_CONFIGURATION = new Configuration({
    basePath: 'http://localhost:8081',
    fetchApi: globalThis.fetch,
});
const SERIALIZATION_BLOB = new Blob(['serialized-environment'], { type: 'application/json' });
const SERVICE_DESCRIPTION: AasRepositoryService.ServiceDescription = {
    profiles: ['aas-repository-service-profile'],
};
const apiResponse = <T>(value: T, status = 200) => ({
    raw: { status },
    value: vi.fn().mockResolvedValue(value),
});

describe('AasRepositoryClient', () => {
    // Helper function to create expected configuration matcher
    const expectConfigurationCall = () =>
        expect.objectContaining({
            basePath: 'http://localhost:8081',
            fetchApi: globalThis.fetch,
        });

    // Create mock for AssetAdministrationShellRepositoryAPIApi
    const mockApiInstance = {
        queryAssetAdministrationShells: vi.fn(),
        getAllAssetAdministrationShells: vi.fn(),
        getAllAssetAdministrationShellsReference: vi.fn(),
        postAssetAdministrationShell: vi.fn(),
        deleteAssetAdministrationShellById: vi.fn(),
        getAssetAdministrationShellById: vi.fn(),
        putAssetAdministrationShellById: vi.fn(),
        getAssetInformationAasRepository: vi.fn(),
        putAssetInformationAasRepository: vi.fn(),
        deleteThumbnailAasRepository: vi.fn(),
        getThumbnailAasRepository: vi.fn(),
        putThumbnailAasRepository: vi.fn(),
        getAllSubmodelReferencesAasRepository: vi.fn(),
        postSubmodelReferenceAasRepository: vi.fn(),
        deleteSubmodelReferenceAasRepository: vi.fn(),
        generateSerializationByIds: vi.fn(),
        getSelfDescription: vi.fn(),
    };

    // Mock constructor
    const MockAasRepository = vi.fn(function () {
        return mockApiInstance;
    });

    beforeEach(() => {
        vi.clearAllMocks();

        const bridgeRawResponses = () => {
            const statusFromMethod = (methodName: string, value: unknown): number => {
                if (methodName === 'postAssetAdministrationShell') return 201;
                if (methodName === 'deleteAssetAdministrationShellById') return 204;
                if (methodName === 'putAssetAdministrationShellById') return value === undefined ? 204 : 201;
                if (methodName === 'putAssetInformationAasRepository') return 204;
                if (methodName === 'putThumbnailAasRepository') return 204;
                if (methodName === 'postSubmodelReferenceAasRepository') return 201;
                if (methodName === 'deleteSubmodelReferenceAasRepository') return 204;
                return 200;
            };

            for (const methodName of Object.keys(mockApiInstance)) {
                const target = mockApiInstance as Record<string, Mock>;
                target[`${methodName}Raw`] = vi.fn(async (request?: unknown) => {
                    const value =
                        request === undefined ? await target[methodName]() : await target[methodName](request);
                    return apiResponse(value, statusFromMethod(methodName, value));
                }) as unknown as Mock;
            }
        };

        bridgeRawResponses();

        // Setup mock for base64Encode
        (base64Encode as Mock).mockImplementation((input) => `encoded_${input}`);
        // Setup mock for constructor
        (AasRepositoryService.AssetAdministrationShellRepositoryAPIApi as unknown as Mock).mockImplementation(
            MockAasRepository
        );
        (AasRepositoryService.SerializationAPIApi as unknown as Mock).mockImplementation(MockAasRepository);
        (AasRepositoryService.DescriptionAPIApi as unknown as Mock).mockImplementation(MockAasRepository);
        // Setup mocks for conversion functions
        (convertApiAasToCoreAas as Mock).mockImplementation((aas) => {
            if (aas.id === API_AAS1.id) return CORE_AAS1;
            if (aas.id === API_AAS2.id) return CORE_AAS2;
            return null;
        });
        (convertCoreAasToApiAas as Mock).mockImplementation((aas) => {
            if (aas.id === CORE_AAS1.id) return API_AAS1;
            if (aas.id === CORE_AAS2.id) return API_AAS2;
            return null;
        });
        (convertApiAssetInformationToCoreAssetInformation as Mock).mockReturnValue(CORE_ASSET_INFO);
        (convertCoreAssetInformationToApiAssetInformation as Mock).mockReturnValue(API_ASSET_INFO);
        (convertApiReferenceToCoreReference as Mock).mockImplementation((ref) => {
            if (ref === API_REFERENCE1) return CORE_REFERENCE1;
            if (ref === API_REFERENCE2) return CORE_REFERENCE2;
            return null;
        });
        (convertCoreReferenceToApiReference as Mock).mockImplementation((ref) => {
            if (ref === CORE_REFERENCE1) return API_REFERENCE1;
            if (ref === CORE_REFERENCE2) return API_REFERENCE2;
            return null;
        });

        // Mock the error handler to return a standardized Result
        (handleApiError as Mock).mockImplementation(async (err) => {
            // If the error already has messages, return it as is
            if (err?.messages) return err;

            // Create a standard Result with messages
            const timestamp = '2025-04-15T21:20:54.631Z';
            const message: AasRepositoryService.Message = {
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

    it('should return Asset Administration Shells on successful response', async () => {
        // Arrange
        const pagedResult: AasRepositoryService.PagedResultPagingMetadata = {
            cursor: CURSOR,
        };
        mockApiInstance.getAllAssetAdministrationShells.mockResolvedValue({
            paging_metadata: pagedResult,
            result: [API_AAS1, API_AAS2],
        });

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAllAssetAdministrationShells({
            configuration: TEST_CONFIGURATION,
            assetIds: ASSET_IDS,
            idShort: ID_SHORT,
            limit: LIMIT,
            cursor: CURSOR,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.getAllAssetAdministrationShells).toHaveBeenCalledWith({
            assetIds: ASSET_IDS.map((id) => base64Encode(JSON.stringify(id))),
            idShort: ID_SHORT,
            limit: LIMIT,
            cursor: CURSOR,
        });
        expect(convertApiAasToCoreAas).toHaveBeenCalledTimes(2);
        expect(response.success).toBe(true);

        if (response.success) {
            expect(response.data.pagedResult).toBe(pagedResult);
            expect(response.data.result).toEqual([CORE_AAS1, CORE_AAS2]);
        }
    });

    it('should handle errors when fetching Asset Administration Shells', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getAllAssetAdministrationShells.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAllAssetAdministrationShells({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should return references to Asset Administration Shells on successful response', async () => {
        // Arrange
        const pagedResult: AasRepositoryService.PagedResultPagingMetadata = {
            cursor: CURSOR,
        };
        mockApiInstance.getAllAssetAdministrationShellsReference.mockResolvedValue({
            paging_metadata: pagedResult,
            result: [API_REFERENCE1, API_REFERENCE2],
        });

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAllAssetAdministrationShellsReference({
            configuration: TEST_CONFIGURATION,
            assetIds: ASSET_IDS,
            idShort: ID_SHORT,
            limit: LIMIT,
            cursor: CURSOR,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.getAllAssetAdministrationShellsReference).toHaveBeenCalledWith({
            assetIds: ASSET_IDS.map((id) => base64Encode(JSON.stringify(id))),
            idShort: ID_SHORT,
            limit: LIMIT,
            cursor: CURSOR,
        });
        expect(convertApiReferenceToCoreReference).toHaveBeenCalledTimes(2);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data.pagedResult).toBe(pagedResult);
            expect(response.data.result).toEqual([CORE_REFERENCE1, CORE_REFERENCE2]);
        }
    });

    it('should handle errors when fetching Asset Administration Shell references', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getAllAssetAdministrationShellsReference.mockRejectedValue(
            new Error('Required parameter missing')
        );
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAllAssetAdministrationShellsReference({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should create a new Asset Administration Shell', async () => {
        // Arrange
        mockApiInstance.postAssetAdministrationShell.mockResolvedValue(API_AAS1);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.postAssetAdministrationShell({
            configuration: TEST_CONFIGURATION,
            assetAdministrationShell: CORE_AAS1,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.postAssetAdministrationShell).toHaveBeenCalledWith({
            assetAdministrationShell: API_AAS1,
        });
        expect(convertCoreAasToApiAas).toHaveBeenCalledWith(CORE_AAS1);
        expect(convertApiAasToCoreAas).toHaveBeenCalledWith(API_AAS1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_AAS1);
        }
    });

    it('should handle errors when creating an Asset Administration Shell', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.postAssetAdministrationShell.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.postAssetAdministrationShell({
            configuration: TEST_CONFIGURATION,
            assetAdministrationShell: CORE_AAS1,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should delete an Asset Administration Shell', async () => {
        // Arrange
        mockApiInstance.deleteAssetAdministrationShellById.mockResolvedValue(undefined);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.deleteAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.deleteAssetAdministrationShellById).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
        });
        expect(response.success).toBe(true);
    });

    it('should handle errors when deleting an Asset Administration Shell', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.deleteAssetAdministrationShellById.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.deleteAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should get an Asset Administration Shell by ID', async () => {
        // Arrange
        mockApiInstance.getAssetAdministrationShellById.mockResolvedValue(API_AAS1);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.getAssetAdministrationShellById).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
        });
        expect(convertApiAasToCoreAas).toHaveBeenCalledWith(API_AAS1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_AAS1);
        }
    });

    it('should handle errors when getting an Asset Administration Shell by ID', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getAssetAdministrationShellById.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should update an Asset Administration Shell', async () => {
        // Arrange
        mockApiInstance.putAssetAdministrationShellById.mockResolvedValue(undefined);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            assetAdministrationShell: CORE_AAS1,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.putAssetAdministrationShellById).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            assetAdministrationShell: API_AAS1,
        });
        expect(convertCoreAasToApiAas).toHaveBeenCalledWith(CORE_AAS1);
        expect(response.success).toBe(true);
    });

    it('should create a new Asset Administration Shell during update', async () => {
        // Arrange
        mockApiInstance.putAssetAdministrationShellById.mockResolvedValue(API_AAS1);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            assetAdministrationShell: CORE_AAS1,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.putAssetAdministrationShellById).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            assetAdministrationShell: API_AAS1,
        });
        expect(convertCoreAasToApiAas).toHaveBeenCalledWith(CORE_AAS1);
        expect(convertApiAasToCoreAas).toHaveBeenCalledWith(API_AAS1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_AAS1); // After conversion
        }
    });

    it('should handle errors when updating an Asset Administration Shell', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.putAssetAdministrationShellById.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putAssetAdministrationShellById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            assetAdministrationShell: CORE_AAS1,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should get Asset Information', async () => {
        // Arrange
        mockApiInstance.getAssetInformationAasRepository.mockResolvedValue(API_ASSET_INFO);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAssetInformation({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.getAssetInformationAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
        });
        expect(convertApiAssetInformationToCoreAssetInformation).toHaveBeenCalledWith(API_ASSET_INFO);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_ASSET_INFO);
        }
    });

    it('should handle errors when getting Asset Information', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getAssetInformationAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAssetInformation({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should update Asset Information', async () => {
        // Arrange
        mockApiInstance.putAssetInformationAasRepository.mockResolvedValue(undefined);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putAssetInformation({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            assetInformation: CORE_ASSET_INFO,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.putAssetInformationAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            assetInformation: API_ASSET_INFO,
        });
        expect(convertCoreAssetInformationToApiAssetInformation).toHaveBeenCalledWith(CORE_ASSET_INFO);
        expect(response.success).toBe(true);
    });

    it('should handle errors when updating Asset Information', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.putAssetInformationAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putAssetInformation({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            assetInformation: CORE_ASSET_INFO,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should delete a thumbnail', async () => {
        // Arrange
        mockApiInstance.deleteThumbnailAasRepository.mockResolvedValue(undefined);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.deleteThumbnail({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.deleteThumbnailAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
        });
        expect(response.success).toBe(true);
    });

    it('should handle errors when deleting a thumbnail', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.deleteThumbnailAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.deleteThumbnail({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should get a thumbnail', async () => {
        // Arrange
        mockApiInstance.getThumbnailAasRepository.mockResolvedValue(MOCK_BLOB);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getThumbnail({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.getThumbnailAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
        });
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(MOCK_BLOB);
        }
    });

    it('should handle errors when getting a thumbnail', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getThumbnailAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getThumbnail({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should update a thumbnail', async () => {
        // Arrange
        mockApiInstance.putThumbnailAasRepository.mockResolvedValue(undefined);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putThumbnail({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            fileName: fileName,
            file: MOCK_BLOB,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.putThumbnailAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            fileName: fileName,
            file: expect.objectContaining({ name: fileName, type: MOCK_BLOB.type }),
        });
        expect(response.success).toBe(true);
    });

    it('should handle errors when updating a thumbnail', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.putThumbnailAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.putThumbnail({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            fileName: fileName,
            file: MOCK_BLOB,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should get all submodel references', async () => {
        // Arrange
        const pagedResult: AasRepositoryService.PagedResultPagingMetadata = {
            cursor: CURSOR,
        };
        mockApiInstance.getAllSubmodelReferencesAasRepository.mockResolvedValue({
            paging_metadata: pagedResult,
            result: [API_REFERENCE1, API_REFERENCE2],
        });

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAllSubmodelReferences({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            limit: LIMIT,
            cursor: CURSOR,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.getAllSubmodelReferencesAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            limit: LIMIT,
            cursor: CURSOR,
        });
        expect(convertApiReferenceToCoreReference).toHaveBeenCalledTimes(2);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data.pagedResult).toBe(pagedResult);
            expect(response.data.result).toEqual([CORE_REFERENCE1, CORE_REFERENCE2]);
        }
    });

    it('should handle errors when getting all submodel references', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getAllSubmodelReferencesAasRepository.mockRejectedValue(
            new Error('Required parameter missing')
        );
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getAllSubmodelReferences({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should post a submodel reference', async () => {
        // Arrange
        mockApiInstance.postSubmodelReferenceAasRepository.mockResolvedValue(API_REFERENCE1);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.postSubmodelReference({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            submodelReference: CORE_REFERENCE1,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(mockApiInstance.postSubmodelReferenceAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            reference: API_REFERENCE1,
        });
        expect(convertCoreReferenceToApiReference).toHaveBeenCalledWith(CORE_REFERENCE1);
        expect(convertApiReferenceToCoreReference).toHaveBeenCalledWith(API_REFERENCE1);
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(CORE_REFERENCE1);
        }
    });

    it('should handle errors when creating a new submodel reference', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.postSubmodelReferenceAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.postSubmodelReference({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            submodelReference: CORE_REFERENCE1,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should delete a submodel reference', async () => {
        // Arrange
        mockApiInstance.deleteSubmodelReferenceAasRepository.mockResolvedValue(undefined);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.deleteSubmodelReferenceById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            submodelIdentifier: submodelId,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(base64Encode).toHaveBeenCalledWith(CORE_AAS1.id);
        expect(base64Encode).toHaveBeenCalledWith(submodelId);
        expect(mockApiInstance.deleteSubmodelReferenceAasRepository).toHaveBeenCalledWith({
            aasIdentifier: `encoded_${CORE_AAS1.id}`,
            submodelIdentifier: `encoded_${submodelId}`,
        });
        expect(response.success).toBe(true);
    });

    it('should handle errors when creating a new submodel reference', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.deleteSubmodelReferenceAasRepository.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.deleteSubmodelReferenceById({
            configuration: TEST_CONFIGURATION,
            aasIdentifier: CORE_AAS1.id,
            submodelIdentifier: submodelId,
        });

        // Assert
        expect(response.success).toBe(false);
        if (!response.success) {
            expect(response.error).toEqual(errorResult);
        }
    });

    it('should generate serialization by IDs', async () => {
        // Arrange
        mockApiInstance.generateSerializationByIds.mockResolvedValue(SERIALIZATION_BLOB);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.generateSerializationByIds({
            configuration: TEST_CONFIGURATION,
            aasIds: ['aas-1'],
            submodelIds: ['sm-1'],
            includeConceptDescriptions: true,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.generateSerializationByIds).toHaveBeenCalledWith({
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
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.generateSerializationByIds.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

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
        mockApiInstance.getSelfDescription.mockResolvedValue(SERVICE_DESCRIPTION);

        const client = new AasRepositoryClient();

        // Act
        const response = await client.getSelfDescription({
            configuration: TEST_CONFIGURATION,
        });

        // Assert
        expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
        expect(mockApiInstance.getSelfDescription).toHaveBeenCalledWith();
        expect(response.success).toBe(true);
        if (response.success) {
            expect(response.data).toEqual(SERVICE_DESCRIPTION);
        }
    });

    it('should handle errors when getting service description', async () => {
        // Arrange
        const errorResult: AasRepositoryService.Result = {
            messages: [
                {
                    code: '400',
                    messageType: 'Exception',
                    text: 'Required parameter missing',
                    timestamp: '2025-04-15T21:20:54.631Z',
                },
            ],
        };
        mockApiInstance.getSelfDescription.mockRejectedValue(new Error('Required parameter missing'));
        (handleApiError as Mock).mockResolvedValue(errorResult);

        const client = new AasRepositoryClient();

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

    describe('queryAssetAdministrationShells', () => {
        const QUERY = new Query(new EqualComparison([new FieldOperand('$aas#idShort'), new StringLiteral('Robot')]));
        const QUERY_JSON = { $condition: { $eq: [{ $field: '$aas#idShort' }, { $strVal: 'Robot' }] } };
        const queryRaw = () => (mockApiInstance as unknown as Record<string, Mock>).queryAssetAdministrationShellsRaw;
        const queryResponse = (value: unknown, status = 200) => ({
            raw: { status },
            value: vi.fn().mockResolvedValue(value),
        });

        it('should return Asset Administration Shells that conform to the query', async () => {
            // Arrange
            const pagedResult = { cursor: 'next-cursor' };
            queryRaw().mockResolvedValue(queryResponse({ paging_metadata: pagedResult, result: [API_AAS1, API_AAS2] }));

            const client = new AasRepositoryClient();

            // Act
            const response = await client.queryAssetAdministrationShells({
                configuration: TEST_CONFIGURATION,
                query: QUERY,
                limit: 2,
                cursor: 'current-cursor',
            });

            // Assert
            expect(MockAasRepository).toHaveBeenCalledWith(expectConfigurationCall());
            expect(queryRaw()).toHaveBeenCalledWith({ query: QUERY_JSON, limit: 2, cursor: 'current-cursor' });
            expect(convertApiAasToCoreAas).toHaveBeenCalledTimes(2);
            expect(response.success).toBe(true);
            if (response.success) {
                expect(response.statusCode).toBe(200);
                expect(response.data.pagedResult).toBe(pagedResult);
                expect(response.data.resultType).toBe('AssetAdministrationShell');
                expect(response.data.result).toEqual([CORE_AAS1, CORE_AAS2]);
            }
        });

        it('should return identifiers if the query selects them', async () => {
            // Arrange
            queryRaw().mockResolvedValue(
                queryResponse({
                    paging_metadata: { resultType: 'Identifier' },
                    result: [API_AAS1.id, API_AAS2.id],
                })
            );

            const client = new AasRepositoryClient();

            // Act
            const response = await client.queryAssetAdministrationShells({
                configuration: TEST_CONFIGURATION,
                query: new Query(QUERY.condition, QuerySelect.Id),
            });

            // Assert
            expect(queryRaw()).toHaveBeenCalledWith({
                query: { $select: 'id', ...QUERY_JSON },
                limit: undefined,
                cursor: undefined,
            });
            expect(convertApiAasToCoreAas).not.toHaveBeenCalled();
            expect(response.success).toBe(true);
            if (response.success) {
                expect(response.data.resultType).toBe('Identifier');
                expect(response.data.result).toEqual([API_AAS1.id, API_AAS2.id]);
            }
        });

        it('should handle errors when querying Asset Administration Shells', async () => {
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

            const client = new AasRepositoryClient();

            // Act
            const response = await client.queryAssetAdministrationShells({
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
            const client = new AasRepositoryClient();

            // Act
            const response = await client.queryAssetAdministrationShells({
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
