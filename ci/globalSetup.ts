// SPDX-FileCopyrightText: 2025 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT

import { execSync } from 'child_process';
import path from 'path';

function shouldSkipDockerLifecycle(): boolean {
    return process.env.BASYX_TEST_ENGINE_MODE === 'true' || process.env.BASYX_SKIP_DOCKER_SETUP === 'true';
}

function getSkipDockerLifecycleReasons(): string[] {
    const reasons: string[] = [];
    if (process.env.BASYX_TEST_ENGINE_MODE === 'true') {
        reasons.push('BASYX_TEST_ENGINE_MODE=true');
    }
    if (process.env.BASYX_SKIP_DOCKER_SETUP === 'true') {
        reasons.push('BASYX_SKIP_DOCKER_SETUP=true');
    }
    return reasons;
}

async function waitForContainer(containerName: string, timeoutMs = 300000, intervalMs = 1000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const output = execSync(`docker inspect --format='{{json .State.Health.Status}}' ${containerName}`)
                .toString()
                .trim();
            if (output.includes('healthy')) {
                console.log(`${containerName} is healthy.`);
                return;
            }
        } catch {
            // Container might not be ready yet
            console.warn(`Waiting for ${containerName} to become healthy...`);
        }
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    throw new Error(`Timeout waiting for ${containerName} to become healthy.`);
}

export default async () => {
    if (shouldSkipDockerLifecycle()) {
        const reasons = getSkipDockerLifecycleReasons();
        console.log(`Skipping docker setup (${reasons.join(', ') || 'no explicit reason'}).`);
        return;
    }

    try {
        const composeFilePath = path.join(process.cwd(), 'ci/docker-compose.yml');
        execSync(`docker compose -f ${composeFilePath} up -d`, { stdio: 'inherit' });

        // Wait for the desired containers to be healthy.
        await waitForContainer('aas-registry');
        await waitForContainer('submodel-repository');
        await waitForContainer('cd-repository');
        await waitForContainer('aas-repository');
        await waitForContainer('sm-registry');
        await waitForContainer('aas-discovery');
        await waitForContainer('aasx-file-server');
        await waitForContainer('aas-env-registry-sync');
    } catch (error) {
        console.error('Error starting Docker containers:', error);
        process.exit(1);
    }
};
