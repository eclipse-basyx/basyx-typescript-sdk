// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

import {
    AssetAdministrationShell,
    AssetInformation,
    AssetKind,
    Key,
    KeyTypes,
    Reference,
    ReferenceTypes,
} from '@aas-core-works/aas-core3.1-typescript/types';
import { type Mocked, type MockedClass, vi } from 'vitest';
import { AasDiscoveryClient } from '../../clients/AasDiscoveryClient';
import { AasRegistryClient } from '../../clients/AasRegistryClient';
import { AasRepositoryClient } from '../../clients/AasRepositoryClient';
import { Configuration } from '../../generated/runtime';
import { AssetAdministrationShellDescriptor } from '../../models/Descriptors';
import { AasService } from '../../services/AasService';
import { SubmodelService } from '../../services/SubmodelService';

// Mock the clients
vi.mock('../../clients/AasDiscoveryClient');
vi.mock('../../clients/AasRegistryClient');
vi.mock('../../clients/AasRepositoryClient');
vi.mock('../../services/SubmodelService');

describe('AasService Unit Tests', () => {
    let aasService: AasService;
    let mockRegistryClient: Mocked<AasRegistryClient>;
    let mockRepositoryClient: Mocked<AasRepositoryClient>;
    let aasRegistryConfig: Configuration;
    let aasRepositoryConfig: Configuration;

    const testAasId = 'https://example.com/ids/aas/test-123';
    const testDescriptor = new AssetAdministrationShellDescriptor(
        testAasId,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        [
            {
                _interface: 'AAS-3.0',
                protocolInformation: {
                    href: 'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz',
                    endpointProtocol: null,
                    endpointProtocolVersion: null,
                    subprotocol: null,
                    subprotocolBody: null,
                    subprotocolBodyEncoding: null,
                    securityAttributes: null,
                },
            },
        ]
    );
    const testShell = new AssetAdministrationShell(testAasId, new AssetInformation(AssetKind.Instance));

    beforeEach(() => {
        // Clear all mocks before each test
        vi.clearAllMocks();

        // Create configuration objects
        aasRegistryConfig = new Configuration({ basePath: 'http://localhost:8084' });
        aasRepositoryConfig = new Configuration({ basePath: 'http://localhost:8081' });

        // Initialize service with configs
        aasService = new AasService({
            aasRegistryConfig,
            aasRepositoryConfig,
        });

        // Get mocked instances
        mockRegistryClient = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock
            .instances[0] as Mocked<AasRegistryClient>;
        mockRepositoryClient = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock
            .instances[0] as Mocked<AasRepositoryClient>;
    });

    describe('getAasList', () => {
        it("should return shells from registry descriptors' endpoints", async () => {
            const mockDescriptors = [testDescriptor];
            mockRegistryClient.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: mockDescriptors,
                    pagedResult: undefined,
                },
            });
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasList();

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.source).toBe('registry');
                expect(result.data.shells).toHaveLength(1);
                expect(result.data.shells[0]).toEqual(testShell);
            }
            expect(mockRegistryClient.getAllAssetAdministrationShellDescriptors).toHaveBeenCalledTimes(1);
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledTimes(1);
        });

        it('should preserve repository auth configuration when using descriptor endpoints', async () => {
            const accessToken = vi.fn().mockResolvedValue('oidc-token');
            const middleware = [{ pre: vi.fn(async () => undefined) }];
            const headers = { Authorization: 'Bearer test-token' };
            const repositoryConfigWithAuth = new Configuration({
                basePath: 'http://localhost:8081',
                accessToken,
                middleware,
                headers,
            });

            const serviceWithAuthConfig = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig: repositoryConfigWithAuth,
            });
            const registryClientForAuthConfig = (
                AasRegistryClient as MockedClass<typeof AasRegistryClient>
            ).mock.instances.at(-1) as Mocked<AasRegistryClient>;
            const repositoryClientForAuthConfig = (
                AasRepositoryClient as MockedClass<typeof AasRepositoryClient>
            ).mock.instances.at(-1) as Mocked<AasRepositoryClient>;

            registryClientForAuthConfig.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: [testDescriptor],
                    pagedResult: undefined,
                },
            });
            repositoryClientForAuthConfig.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await serviceWithAuthConfig.getAasList();

            expect(result.success).toBe(true);
            expect(repositoryClientForAuthConfig.getAssetAdministrationShellById).toHaveBeenCalledTimes(1);

            const endpointConfig = repositoryClientForAuthConfig.getAssetAdministrationShellById.mock.calls[0][0]
                .configuration as Configuration;
            expect(endpointConfig.basePath).toBe('http://localhost:8081');
            expect(endpointConfig.accessToken).toBe(accessToken);
            expect(endpointConfig.middleware).toEqual(middleware);
            expect(endpointConfig.headers).toEqual(headers);
        });

        it('should fall back to repository when all registry endpoint resolutions fail', async () => {
            const mockShells = [testShell];
            mockRegistryClient.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: [testDescriptor],
                    pagedResult: undefined,
                },
            });
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'UnauthorizedError', message: 'Token missing' },
            });
            mockRepositoryClient.getAllAssetAdministrationShells = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: mockShells,
                    pagedResult: undefined,
                },
            });

            const result = await aasService.getAasList();

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.source).toBe('repository');
                expect(result.data.shells).toEqual(mockShells);
                expect(result.data.warnings).toBeDefined();
                expect(result.data.warnings?.[0]).toMatchObject({
                    descriptorId: testAasId,
                    errorType: 'UnauthorizedError',
                });
            }
            expect(mockRepositoryClient.getAllAssetAdministrationShells).toHaveBeenCalledTimes(1);
        });

        it('should fail when strictRegistryResolution is true and registry endpoint resolution fails', async () => {
            mockRegistryClient.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: [testDescriptor],
                    pagedResult: undefined,
                },
            });
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'UnauthorizedError', message: 'Token missing' },
            });

            const result = await aasService.getAasList({ strictRegistryResolution: true });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('RegistryResolutionError');
                expect(result.error.warnings).toBeDefined();
                expect(result.error.warnings[0]).toMatchObject({
                    descriptorId: testAasId,
                    errorType: 'UnauthorizedError',
                });
            }
            expect(mockRepositoryClient.getAllAssetAdministrationShells).not.toHaveBeenCalled();
        });

        it('should fall back to repository when registry fails', async () => {
            const mockShells = [testShell];
            mockRegistryClient.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NetworkError', message: 'Registry unavailable' },
            });
            mockRepositoryClient.getAllAssetAdministrationShells = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: mockShells,
                    pagedResult: undefined,
                },
            });

            const result = await aasService.getAasList();

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.source).toBe('repository');
                expect(result.data.shells).toEqual(mockShells);
            }
            expect(mockRegistryClient.getAllAssetAdministrationShellDescriptors).toHaveBeenCalledTimes(1);
            expect(mockRepositoryClient.getAllAssetAdministrationShells).toHaveBeenCalledTimes(1);
        });

        it('should use repository directly when preferRegistry is false', async () => {
            const mockShells = [testShell];
            mockRepositoryClient.getAllAssetAdministrationShells = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: mockShells,
                    pagedResult: undefined,
                },
            });

            const result = await aasService.getAasList({ preferRegistry: false });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.source).toBe('repository');
            }
            expect(mockRegistryClient.getAllAssetAdministrationShellDescriptors).not.toHaveBeenCalled();
            expect(mockRepositoryClient.getAllAssetAdministrationShells).toHaveBeenCalledTimes(1);
        });

        it('should return error when repository fails', async () => {
            mockRegistryClient.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NetworkError', message: 'Registry unavailable' },
            });
            mockRepositoryClient.getAllAssetAdministrationShells = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NetworkError', message: 'Repository unavailable' },
            });

            const result = await aasService.getAasList();

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NetworkError');
            }
        });

        it('should forward pagination parameters', async () => {
            const limit = 10;
            const cursor = 'cursor-123';

            mockRegistryClient.getAllAssetAdministrationShellDescriptors = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: [],
                    pagedResult: undefined,
                },
            });

            await aasService.getAasList({ limit, cursor });

            expect(mockRegistryClient.getAllAssetAdministrationShellDescriptors).toHaveBeenCalledWith(
                expect.objectContaining({
                    limit,
                    cursor,
                })
            );
        });
    });

    describe('getAasById', () => {
        it('should fetch AAS using endpoint from registry descriptor', async () => {
            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: testDescriptor,
            });
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasById({ aasIdentifier: testAasId });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
                expect(result.data.descriptor).toEqual(testDescriptor);
            }
            expect(mockRegistryClient.getAssetAdministrationShellDescriptorById).toHaveBeenCalledWith({
                configuration: aasRegistryConfig,
                aasIdentifier: testAasId,
            });
            // Should use descriptor endpoint, not repository config
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledWith(
                expect.objectContaining({
                    aasIdentifier: testAasId,
                })
            );
        });

        it('should use repository directly when useRegistryEndpoint is false', async () => {
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasById({
                aasIdentifier: testAasId,
                useRegistryEndpoint: false,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
                expect(result.data.descriptor).toBeUndefined();
            }
            expect(mockRegistryClient.getAssetAdministrationShellDescriptorById).not.toHaveBeenCalled();
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: aasRepositoryConfig,
                aasIdentifier: testAasId,
            });
        });

        it('should fall back to repository config when descriptor has no endpoint', async () => {
            const descriptorWithoutEndpoint = new AssetAdministrationShellDescriptor(testAasId);

            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: descriptorWithoutEndpoint,
            });
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasById({ aasIdentifier: testAasId });

            expect(result.success).toBe(true);
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: aasRepositoryConfig,
                aasIdentifier: testAasId,
            });
        });

        it('should return error when both descriptor endpoint and repository fail', async () => {
            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: testDescriptor,
            });
            mockRepositoryClient.getAssetAdministrationShellById = vi
                .fn()
                .mockResolvedValueOnce({
                    success: false,
                    error: { errorType: 'NotFoundError', message: 'Not found at endpoint' },
                })
                .mockResolvedValueOnce({
                    success: false,
                    error: { errorType: 'NotFoundError', message: 'AAS not found' },
                });

            const result = await aasService.getAasById({ aasIdentifier: testAasId });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NotFoundError');
            }
            // Should have been called twice - once with endpoint, once with repository config
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledTimes(2);
        });
    });

    describe('getAasEndpointById', () => {
        it('should get endpoint from registry descriptor', async () => {
            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: testDescriptor,
            });

            const result = await aasService.getAasEndpointById({ aasIdentifier: testAasId });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toBe(
                    'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz'
                );
            }
            expect(mockRegistryClient.getAssetAdministrationShellDescriptorById).toHaveBeenCalledWith({
                configuration: aasRegistryConfig,
                aasIdentifier: testAasId,
            });
        });

        it('should construct endpoint from repository config when registry not available', async () => {
            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFoundError', message: 'Not found' },
            });

            const result = await aasService.getAasEndpointById({ aasIdentifier: testAasId });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toBe(
                    'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz'
                );
            }
        });

        it('should construct endpoint when useRegistry is false', async () => {
            const result = await aasService.getAasEndpointById({
                aasIdentifier: testAasId,
                useRegistry: false,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toBe(
                    'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz'
                );
            }
            expect(mockRegistryClient.getAssetAdministrationShellDescriptorById).not.toHaveBeenCalled();
        });

        it('should return error when no repository config available', async () => {
            const serviceWithoutRepo = new AasService({ aasRegistryConfig });

            // Get the mock instance for the new service
            const newMockRegistryClient = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock
                .instances[1] as Mocked<AasRegistryClient>;

            newMockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFoundError', message: 'Not found' },
            });

            const result = await serviceWithoutRepo.getAasEndpointById({ aasIdentifier: testAasId });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('ConfigurationError');
            }
        });
    });

    describe('getAasByEndpoint', () => {
        it('should extract ID from endpoint and fetch shell', async () => {
            const endpoint = 'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz';

            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasByEndpoint({ endpoint });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
            }
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: expect.objectContaining({
                    basePath: 'http://localhost:8081',
                }),
                aasIdentifier: testAasId,
            });
        });

        it('should handle endpoints with different ports', async () => {
            const endpoint = 'http://example.com:9090/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz';

            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasByEndpoint({ endpoint });

            expect(result.success).toBe(true);
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: expect.objectContaining({
                    basePath: 'http://example.com:9090',
                }),
                aasIdentifier: testAasId,
            });
        });

        it('should handle https endpoints', async () => {
            const endpoint = 'https://secure.example.com/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz';

            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasByEndpoint({ endpoint });

            expect(result.success).toBe(true);
            expect(mockRepositoryClient.getAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: expect.objectContaining({
                    basePath: 'https://secure.example.com',
                }),
                aasIdentifier: testAasId,
            });
        });

        it('should return error for invalid endpoint format', async () => {
            const invalidEndpoint = 'http://localhost:8081/invalid/path';

            const result = await aasService.getAasByEndpoint({ endpoint: invalidEndpoint });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('InvalidEndpoint');
                expect(result.error.message).toContain('Invalid endpoint format');
            }
        });

        it('should return error when shell fetch fails', async () => {
            const endpoint = 'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz';

            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFoundError', message: 'Shell not found' },
            });

            const result = await aasService.getAasByEndpoint({ endpoint });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NotFoundError');
            }
        });
    });

    describe('createAas', () => {
        it('should create AAS in repository and register in registry', async () => {
            mockRepositoryClient.postAssetAdministrationShell = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const createdDescriptor = new AssetAdministrationShellDescriptor(testShell.id);
            mockRegistryClient.postAssetAdministrationShellDescriptor = vi.fn().mockResolvedValue({
                success: true,
                data: createdDescriptor,
            });

            const result = await aasService.createAas({
                shell: testShell,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
                expect(result.data.descriptor).toBeDefined();
                expect(result.data.descriptor!.id).toBe(testShell.id);
            }
            expect(mockRepositoryClient.postAssetAdministrationShell).toHaveBeenCalledWith({
                configuration: aasRepositoryConfig,
                assetAdministrationShell: testShell,
            });
            expect(mockRegistryClient.postAssetAdministrationShellDescriptor).toHaveBeenCalledWith(
                expect.objectContaining({
                    configuration: aasRegistryConfig,
                })
            );
        });

        it('should return error when repository creation fails', async () => {
            mockRepositoryClient.postAssetAdministrationShell = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'ConflictError', message: 'AAS already exists' },
            });

            const result = await aasService.createAas({
                shell: testShell,
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('ConflictError');
            }
            expect(mockRegistryClient.postAssetAdministrationShellDescriptor).not.toHaveBeenCalled();
        });

        it('should return error when registry registration fails', async () => {
            mockRepositoryClient.postAssetAdministrationShell = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });
            mockRegistryClient.postAssetAdministrationShellDescriptor = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NetworkError', message: 'Registry unavailable' },
            });

            const result = await aasService.createAas({
                shell: testShell,
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NetworkError');
            }
        });

        it('should work without registry when only repository is configured', async () => {
            const serviceWithoutRegistry = new AasService({ aasRepositoryConfig });
            const mockRepoClient = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock
                .instances[1] as Mocked<AasRepositoryClient>;

            mockRepoClient.postAssetAdministrationShell = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await serviceWithoutRegistry.createAas({
                shell: testShell,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
                expect(result.data.descriptor).toBeUndefined();
            }
        });
    });

    describe('updateAas', () => {
        it('should update AAS in repository and registry', async () => {
            mockRepositoryClient.putAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const updatedDescriptor = new AssetAdministrationShellDescriptor(testShell.id);
            mockRegistryClient.putAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: updatedDescriptor,
            });

            const result = await aasService.updateAas({
                shell: testShell,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
                expect(result.data.descriptor).toBeDefined();
                expect(result.data.descriptor!.id).toBe(testShell.id);
            }
            expect(mockRepositoryClient.putAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: aasRepositoryConfig,
                aasIdentifier: testShell.id,
                assetAdministrationShell: testShell,
            });
            expect(mockRegistryClient.putAssetAdministrationShellDescriptorById).toHaveBeenCalledWith(
                expect.objectContaining({
                    configuration: aasRegistryConfig,
                    aasIdentifier: testShell.id,
                })
            );
        });

        it('should return error when repository update fails', async () => {
            mockRepositoryClient.putAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFoundError', message: 'AAS not found' },
            });

            const result = await aasService.updateAas({
                shell: testShell,
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NotFoundError');
            }
            expect(mockRegistryClient.putAssetAdministrationShellDescriptorById).not.toHaveBeenCalled();
        });

        it('should return error when registry update fails', async () => {
            mockRepositoryClient.putAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });
            mockRegistryClient.putAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NetworkError', message: 'Registry unavailable' },
            });

            const result = await aasService.updateAas({
                shell: testShell,
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NetworkError');
            }
        });

        it('should work without registry when only repository is configured', async () => {
            const serviceWithoutRegistry = new AasService({ aasRepositoryConfig });
            const mockRepoClient = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock
                .instances[1] as Mocked<AasRepositoryClient>;

            mockRepoClient.putAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await serviceWithoutRegistry.updateAas({
                shell: testShell,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shell).toEqual(testShell);
                expect(result.data.descriptor).toBeUndefined();
            }
        });
    });

    describe('deleteAas', () => {
        it('should remove from registry and repository', async () => {
            mockRegistryClient.deleteAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: undefined,
            });
            mockRepositoryClient.deleteAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: undefined,
            });

            const result = await aasService.deleteAas({ aasIdentifier: testAasId });

            expect(result.success).toBe(true);
            expect(mockRegistryClient.deleteAssetAdministrationShellDescriptorById).toHaveBeenCalledWith({
                configuration: aasRegistryConfig,
                aasIdentifier: testAasId,
            });
            expect(mockRepositoryClient.deleteAssetAdministrationShellById).toHaveBeenCalledWith({
                configuration: aasRepositoryConfig,
                aasIdentifier: testAasId,
            });
        });

        it('should return error when registry deletion fails', async () => {
            mockRegistryClient.deleteAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFoundError', message: 'Descriptor not found' },
            });

            const result = await aasService.deleteAas({ aasIdentifier: testAasId });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NotFoundError');
            }
            expect(mockRepositoryClient.deleteAssetAdministrationShellById).not.toHaveBeenCalled();
        });

        it('should return error when repository deletion fails', async () => {
            mockRegistryClient.deleteAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: undefined,
            });
            mockRepositoryClient.deleteAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFoundError', message: 'AAS not found' },
            });

            const result = await aasService.deleteAas({ aasIdentifier: testAasId });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NotFoundError');
            }
        });

        it('should work without registry when only repository is configured', async () => {
            const serviceWithoutRegistry = new AasService({ aasRepositoryConfig });
            const mockRepoClient = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock
                .instances[1] as Mocked<AasRepositoryClient>;

            mockRepoClient.deleteAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: undefined,
            });

            const result = await serviceWithoutRegistry.deleteAas({ aasIdentifier: testAasId });

            expect(result.success).toBe(true);
        });
    });

    describe('Configuration handling', () => {
        it('should return error when no configuration is provided', async () => {
            const serviceWithoutConfig = new AasService({});

            const result = await serviceWithoutConfig.getAasList();

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('ConfigurationError');
            }
        });

        it('should return error when getAasById has no configuration', async () => {
            const serviceWithoutConfig = new AasService({});

            const result = await serviceWithoutConfig.getAasById({
                aasIdentifier: testAasId,
                useRegistryEndpoint: false,
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('ConfigurationError');
            }
        });

        it('should return error when createAas has no repository config', async () => {
            const serviceWithoutRepo = new AasService({ aasRegistryConfig });

            const result = await serviceWithoutRepo.createAas({
                shell: testShell,
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('ConfigurationError');
            }
        });
    });

    describe('includeSubmodels functionality', () => {
        // Note: Full integration tests for includeSubmodels are in the integration test file
        // These unit tests just verify the basic structure and mocking

        it('should accept includeSubmodels parameter in getAasList', async () => {
            mockRepositoryClient.getAllAssetAdministrationShells = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: [testShell],
                    pagedResult: undefined,
                },
            });

            const result = await aasService.getAasList({ preferRegistry: false, includeSubmodels: true });

            expect(result.success).toBe(true);
            // The actual submodel fetching is tested in integration tests
        });

        it('should accept includeSubmodels parameter in getAasById', async () => {
            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasById({
                aasIdentifier: testAasId,
                useRegistryEndpoint: false,
                includeSubmodels: true,
            });

            expect(result.success).toBe(true);
            // The actual submodel fetching is tested in integration tests
        });

        it('should accept includeSubmodels parameter in getAasByEndpoint', async () => {
            const endpoint = 'http://localhost:8081/shells/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvYWFzL3Rlc3QtMTIz';

            mockRepositoryClient.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasService.getAasByEndpoint({
                endpoint,
                includeSubmodels: true,
            });

            expect(result.success).toBe(true);
            // The actual submodel fetching is tested in integration tests
        });
    });

    describe('getAasByAssetId', () => {
        it('should resolve asset IDs and fetch corresponding AAS', async () => {
            const discoveryConfig = new Configuration({ basePath: 'http://localhost:8085' });
            const aasServiceWithDiscovery = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig,
                discoveryConfig,
            });

            const assetIds = [
                { name: 'serialNumber', value: '12345' },
                { name: 'deviceId', value: 'device-001' },
            ];
            const discoveredAasIds = [testAasId];

            // Get the mocked instances for the service with discovery
            const allDiscoveryInstances = (AasDiscoveryClient as MockedClass<typeof AasDiscoveryClient>).mock.instances;
            const mockDiscoveryClient = allDiscoveryInstances[
                allDiscoveryInstances.length - 1
            ] as Mocked<AasDiscoveryClient>;

            const allRepoInstances = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock.instances;
            const mockRepoClientForDiscovery = allRepoInstances[
                allRepoInstances.length - 1
            ] as Mocked<AasRepositoryClient>;

            const allRegistryInstances = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock.instances;
            const mockRegistryClientForDiscovery = allRegistryInstances[
                allRegistryInstances.length - 1
            ] as Mocked<AasRegistryClient>;

            // Mock discovery service response
            mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: discoveredAasIds,
                    pagedResult: undefined,
                },
            });

            // Mock registry response (getAasById will try registry first)
            mockRegistryClientForDiscovery.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFound', message: 'Descriptor not found' },
            });

            // Mock repository response
            mockRepoClientForDiscovery.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasServiceWithDiscovery.getAasByAssetId({ assetIds });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shells).toHaveLength(1);
                expect(result.data.shells[0]).toEqual(testShell);
                expect(result.data.aasIds).toEqual(discoveredAasIds);
            }
            expect(mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink).toHaveBeenCalledWith({
                configuration: discoveryConfig,
                assetIds,
            });
        });

        it('should return empty arrays when no AAS IDs are found', async () => {
            const discoveryConfig = new Configuration({ basePath: 'http://localhost:8085' });
            const aasServiceWithDiscovery = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig,
                discoveryConfig,
            });

            const assetIds = [{ name: 'serialNumber', value: 'nonexistent' }];

            const allDiscoveryInstances = (AasDiscoveryClient as MockedClass<typeof AasDiscoveryClient>).mock.instances;
            const mockDiscoveryClient = allDiscoveryInstances[
                allDiscoveryInstances.length - 1
            ] as Mocked<AasDiscoveryClient>;

            mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: [],
                    pagedResult: undefined,
                },
            });

            const result = await aasServiceWithDiscovery.getAasByAssetId({ assetIds });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shells).toHaveLength(0);
                expect(result.data.aasIds).toHaveLength(0);
            }
        });

        it('should handle discovery service errors', async () => {
            const discoveryConfig = new Configuration({ basePath: 'http://localhost:8085' });
            const aasServiceWithDiscovery = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig,
                discoveryConfig,
            });

            const assetIds = [{ name: 'serialNumber', value: '12345' }];

            const allDiscoveryInstances = (AasDiscoveryClient as MockedClass<typeof AasDiscoveryClient>).mock.instances;
            const mockDiscoveryClient = allDiscoveryInstances[
                allDiscoveryInstances.length - 1
            ] as Mocked<AasDiscoveryClient>;

            mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NetworkError', message: 'Discovery service unavailable' },
            });

            const result = await aasServiceWithDiscovery.getAasByAssetId({ assetIds });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('NetworkError');
            }
        });

        it('should return error when discovery config is not provided', async () => {
            const assetIds = [{ name: 'serialNumber', value: '12345' }];

            const result = await aasService.getAasByAssetId({ assetIds });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('ConfigurationError');
                expect(result.error.message).toBe('Discovery service configuration not provided');
            }
        });

        it('should handle multiple AAS IDs and partial failures', async () => {
            const discoveryConfig = new Configuration({ basePath: 'http://localhost:8085' });
            const aasServiceWithDiscovery = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig,
                discoveryConfig,
            });

            const assetIds = [{ name: 'serialNumber', value: '12345' }];
            const discoveredAasIds = ['aas-1', 'aas-2'];

            const allDiscoveryInstances = (AasDiscoveryClient as MockedClass<typeof AasDiscoveryClient>).mock.instances;
            const mockDiscoveryClient = allDiscoveryInstances[
                allDiscoveryInstances.length - 1
            ] as Mocked<AasDiscoveryClient>;

            const allRepoInstances = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock.instances;
            const mockRepoClientForDiscovery = allRepoInstances[
                allRepoInstances.length - 1
            ] as Mocked<AasRepositoryClient>;

            const allRegistryInstances = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock.instances;
            const mockRegistryClientForDiscovery = allRegistryInstances[
                allRegistryInstances.length - 1
            ] as Mocked<AasRegistryClient>;

            mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: discoveredAasIds,
                    pagedResult: undefined,
                },
            });

            // Mock registry response
            mockRegistryClientForDiscovery.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFound', message: 'Descriptor not found' },
            });

            // First AAS fetch succeeds, second fails
            mockRepoClientForDiscovery.getAssetAdministrationShellById = vi
                .fn()
                .mockResolvedValueOnce({
                    success: true,
                    data: testShell,
                })
                .mockResolvedValueOnce({
                    success: false,
                    error: { errorType: 'NotFound', message: 'AAS not found' },
                });

            const result = await aasServiceWithDiscovery.getAasByAssetId({ assetIds });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.shells).toHaveLength(1);
                expect(result.data.aasIds).toEqual(discoveredAasIds);
            }
        });

        it('should return error when all AAS fetches fail', async () => {
            const discoveryConfig = new Configuration({ basePath: 'http://localhost:8085' });
            const aasServiceWithDiscovery = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig,
                discoveryConfig,
            });

            const assetIds = [{ name: 'serialNumber', value: '12345' }];
            const discoveredAasIds = ['aas-1'];

            const allDiscoveryInstances = (AasDiscoveryClient as MockedClass<typeof AasDiscoveryClient>).mock.instances;
            const mockDiscoveryClient = allDiscoveryInstances[
                allDiscoveryInstances.length - 1
            ] as Mocked<AasDiscoveryClient>;

            const allRepoInstances = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock.instances;
            const mockRepoClientForDiscovery = allRepoInstances[
                allRepoInstances.length - 1
            ] as Mocked<AasRepositoryClient>;

            const allRegistryInstances = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock.instances;
            const mockRegistryClientForDiscovery = allRegistryInstances[
                allRegistryInstances.length - 1
            ] as Mocked<AasRegistryClient>;

            mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: discoveredAasIds,
                    pagedResult: undefined,
                },
            });

            // Mock registry response
            mockRegistryClientForDiscovery.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFound', message: 'Descriptor not found' },
            });

            mockRepoClientForDiscovery.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFound', message: 'AAS not found' },
            });

            const result = await aasServiceWithDiscovery.getAasByAssetId({ assetIds });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('FetchError');
                expect(result.error.message).toBe('Failed to fetch any AAS');
            }
        });

        it('should accept includeSubmodels parameter', async () => {
            const discoveryConfig = new Configuration({ basePath: 'http://localhost:8085' });
            const aasServiceWithDiscovery = new AasService({
                aasRegistryConfig,
                aasRepositoryConfig,
                discoveryConfig,
            });

            const assetIds = [{ name: 'serialNumber', value: '12345' }];
            const discoveredAasIds = [testAasId];

            const allDiscoveryInstances = (AasDiscoveryClient as MockedClass<typeof AasDiscoveryClient>).mock.instances;
            const mockDiscoveryClient = allDiscoveryInstances[
                allDiscoveryInstances.length - 1
            ] as Mocked<AasDiscoveryClient>;

            const allRepoInstances = (AasRepositoryClient as MockedClass<typeof AasRepositoryClient>).mock.instances;
            const mockRepoClientForDiscovery = allRepoInstances[
                allRepoInstances.length - 1
            ] as Mocked<AasRepositoryClient>;

            const allRegistryInstances = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock.instances;
            const mockRegistryClientForDiscovery = allRegistryInstances[
                allRegistryInstances.length - 1
            ] as Mocked<AasRegistryClient>;

            mockDiscoveryClient.getAllAssetAdministrationShellIdsByAssetLink = vi.fn().mockResolvedValue({
                success: true,
                data: {
                    result: discoveredAasIds,
                    pagedResult: undefined,
                },
            });

            // Mock registry response
            mockRegistryClientForDiscovery.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFound', message: 'Descriptor not found' },
            });

            mockRepoClientForDiscovery.getAssetAdministrationShellById = vi.fn().mockResolvedValue({
                success: true,
                data: testShell,
            });

            const result = await aasServiceWithDiscovery.getAasByAssetId({
                assetIds,
                includeSubmodels: true,
            });

            expect(result.success).toBe(true);
            // The actual submodel fetching is tested in integration tests
        });
    });

    describe('resolveReference', () => {
        let mockSubmodelService: Mocked<SubmodelService>;

        beforeEach(() => {
            // Get the mocked SubmodelService instance
            const allSubmodelServiceInstances = (SubmodelService as MockedClass<typeof SubmodelService>).mock.instances;
            mockSubmodelService = allSubmodelServiceInstances[0] as Mocked<SubmodelService>;
        });

        it('should resolve reference with AAS and Submodel', async () => {
            const reference = new Reference(ReferenceTypes.ModelReference, [
                new Key(KeyTypes.AssetAdministrationShell, testAasId),
                new Key(KeyTypes.Submodel, 'https://example.com/ids/sm/test-sm'),
            ]);

            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: testDescriptor,
            });

            mockSubmodelService.getSubmodelEndpointById = vi.fn().mockResolvedValue({
                success: true,
                data: 'http://localhost:8082/submodels/aHR0cHM6Ly9leGFtcGxlLmNvbS9pZHMvc20vdGVzdC1zbQ',
            });

            const result = await aasService.resolveReference({ reference });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.aasEndpoint).toBeDefined();
                expect(result.data.submodelEndpoint).toBeDefined();
                expect(result.data.submodelElementPath).toBeUndefined();
            }
        });

        it('should resolve reference with AAS, Submodel, and SubmodelElement', async () => {
            const reference = new Reference(ReferenceTypes.ModelReference, [
                new Key(KeyTypes.AssetAdministrationShell, testAasId),
                new Key(KeyTypes.Submodel, 'https://example.com/ids/sm/test-sm'),
                new Key(KeyTypes.Property, 'MyProperty'),
            ]);

            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: testDescriptor,
            });

            mockSubmodelService.getSubmodelEndpointById = vi.fn().mockResolvedValue({
                success: true,
                data: 'http://localhost:8082/submodels/encoded-sm-id',
            });

            const result = await aasService.resolveReference({ reference });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.aasEndpoint).toBeDefined();
                expect(result.data.submodelEndpoint).toBe('http://localhost:8082/submodels/encoded-sm-id');
                expect(result.data.submodelElementPath).toBe(
                    'http://localhost:8082/submodels/encoded-sm-id/submodel-elements/MyProperty'
                );
            }
        });

        it('should resolve reference with nested SubmodelElements', async () => {
            const reference = new Reference(ReferenceTypes.ModelReference, [
                new Key(KeyTypes.AssetAdministrationShell, testAasId),
                new Key(KeyTypes.Submodel, 'https://example.com/ids/sm/test-sm'),
                new Key(KeyTypes.SubmodelElementCollection, 'MyCollection'),
                new Key(KeyTypes.Property, 'NestedProperty'),
            ]);

            mockRegistryClient.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: true,
                data: testDescriptor,
            });

            mockSubmodelService.getSubmodelEndpointById = vi.fn().mockResolvedValue({
                success: true,
                data: 'http://localhost:8082/submodels/encoded-sm-id',
            });

            const result = await aasService.resolveReference({ reference });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.submodelElementPath).toBe(
                    'http://localhost:8082/submodels/encoded-sm-id/submodel-elements/MyCollection.NestedProperty'
                );
            }
        });

        it('should resolve reference with only Submodel (no AAS)', async () => {
            const reference = new Reference(ReferenceTypes.ModelReference, [
                new Key(KeyTypes.Submodel, 'https://example.com/ids/sm/test-sm'),
                new Key(KeyTypes.Property, 'MyProperty'),
            ]);

            mockSubmodelService.getSubmodelEndpointById = vi.fn().mockResolvedValue({
                success: true,
                data: 'http://localhost:8082/submodels/encoded-sm-id',
            });

            const result = await aasService.resolveReference({ reference });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.aasEndpoint).toBeUndefined();
                expect(result.data.submodelEndpoint).toBe('http://localhost:8082/submodels/encoded-sm-id');
                expect(result.data.submodelElementPath).toBe(
                    'http://localhost:8082/submodels/encoded-sm-id/submodel-elements/MyProperty'
                );
            }
        });

        it('should return error for ExternalReference', async () => {
            const reference = new Reference(ReferenceTypes.ExternalReference, [
                new Key(KeyTypes.GlobalReference, 'http://example.com/external'),
            ]);

            const result = await aasService.resolveReference({ reference });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('UnsupportedReferenceType');
            }
        });

        it('should return error for empty reference keys', async () => {
            const reference = new Reference(ReferenceTypes.ModelReference, []);

            const result = await aasService.resolveReference({ reference });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.errorType).toBe('InvalidReference');
                expect(result.error.message).toContain('at least one key');
            }
        });

        it('should handle failed endpoint resolution gracefully', async () => {
            // Create a service without repository config to simulate failed endpoint resolution
            const serviceWithoutRepo = new AasService({
                aasRegistryConfig,
            });

            const reference = new Reference(ReferenceTypes.ModelReference, [
                new Key(KeyTypes.AssetAdministrationShell, testAasId),
            ]);

            const allRegistryInstances = (AasRegistryClient as MockedClass<typeof AasRegistryClient>).mock.instances;
            const mockRegistryClientForTest = allRegistryInstances[
                allRegistryInstances.length - 1
            ] as Mocked<AasRegistryClient>;

            mockRegistryClientForTest.getAssetAdministrationShellDescriptorById = vi.fn().mockResolvedValue({
                success: false,
                error: { errorType: 'NotFound', message: 'Descriptor not found' },
            });

            const result = await serviceWithoutRepo.resolveReference({ reference });

            expect(result.success).toBe(true);
            if (result.success) {
                // Even if endpoint resolution fails, we still return success with undefined values
                expect(result.data.aasEndpoint).toBeUndefined();
            }
        });
    });
});
