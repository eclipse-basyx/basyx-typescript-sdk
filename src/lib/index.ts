// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

// Descriptor Serialization/Deserialization
export {
    assetAdministrationShellDescriptorFromJsonable,
    endpointFromJsonable,
    protocolInformationFromJsonable,
    submodelDescriptorFromJsonable,
    toJsonableAssetAdministrationShellDescriptor,
    toJsonableEndpoint,
    toJsonableProtocolInformation,
    toJsonableSecurityAttribute,
    toJsonableSubmodelDescriptor,
} from './descriptorJsonization';

// Type Converters
export {
    convertApiAasDescriptorToCoreAasDescriptor,
    convertApiSubmodelDescriptorToCoreSubmodelDescriptor,
    convertCoreAasDescriptorToApiAasDescriptor,
    convertCoreSubmodelDescriptorToApiSubmodelDescriptor,
} from './convertAasDescriptorTypes';
export { convertApiAssetIdToCoreAssetId, convertCoreAssetIdToApiAssetId } from './convertAasDiscoveryTypes';
export {
    convertApiAasToCoreAas,
    convertApiAssetInformationToCoreAssetInformation,
    convertApiReferenceToCoreReference,
    convertCoreAasToApiAas,
    convertCoreAssetInformationToApiAssetInformation,
    convertCoreReferenceToApiReference,
} from './convertAasTypes';
export { convertApiCDToCoreCD, convertCoreCDToApiCD } from './convertConceptDescriptionTypes';
export {
    convertApiSubmodelElementToCoreSubmodelElement,
    convertApiSubmodelToCoreSubmodel,
    convertCoreSubmodelElementToApiSubmodelElement,
    convertCoreSubmodelToApiSubmodel,
} from './convertSubmodelTypes';

// Query Language Serialization/Deserialization
export { queryFromJsonable, toJsonableQuery } from './queryJsonization';

// Utilities
export { applyDefaults } from './apiConfig';
export { base64Decode, base64Encode } from './base64Url';
export { handleApiError } from './errorHandler';

// XML Data Format
export { deserializeXml, serializeXml } from './aas-dataformat-xml';
