import { Logger } from '../threat-aware/Logger';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface MemoryArtifact {
    type: 'process' | 'file' | 'network' | 'registry';
    content: Buffer;
    metadata: Record<string, any>;
}

export class MemoryArtifactGenerator {
    private logger: Logger;
    private artifactTemplates: Map<string, MemoryArtifact>;

    constructor() {
        this.logger = new Logger('MemoryArtifactGenerator');
        this.artifactTemplates = new Map();
        this.initializeTemplates();
    }

    private initializeTemplates() {
        // Process artifacts
        this.artifactTemplates.set('chrome_process', {
            type: 'process',
            content: this.generateProcessArtifact('chrome.exe'),
            metadata: {
                pid: Math.floor(Math.random() * 65535),
                parentPid: Math.floor(Math.random() * 65535),
                startTime: new Date(),
                commandLine: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
            }
        });

        // File artifacts
        this.artifactTemplates.set('temp_file', {
            type: 'file',
            content: this.generateFileArtifact(),
            metadata: {
                path: 'C:\\Windows\\Temp\\' + crypto.randomBytes(8).toString('hex') + '.tmp',
                size: Math.floor(Math.random() * 1024 * 1024),
                created: new Date(),
                modified: new Date()
            }
        });

        // Network artifacts
        this.artifactTemplates.set('http_connection', {
            type: 'network',
            content: this.generateNetworkArtifact(),
            metadata: {
                localPort: Math.floor(Math.random() * 65535),
                remotePort: 80,
                protocol: 'TCP',
                state: 'ESTABLISHED'
            }
        });

        // Registry artifacts
        this.artifactTemplates.set('run_key', {
            type: 'registry',
            content: this.generateRegistryArtifact(),
            metadata: {
                key: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
                value: 'UpdateService',
                type: 'REG_SZ'
            }
        });
    }

    public async generateArtifacts(
        count: number,
        types?: string[]
    ): Promise<MemoryArtifact[]> {
        try {
            const artifacts: MemoryArtifact[] = [];
            const templateKeys = types 
                ? Array.from(this.artifactTemplates.keys()).filter(k => types.includes(k))
                : Array.from(this.artifactTemplates.keys());

            for (let i = 0; i < count; i++) {
                const templateKey = templateKeys[Math.floor(Math.random() * templateKeys.length)];
                const template = this.artifactTemplates.get(templateKey)!;
                
                const artifact = this.modifyTemplate(template);
                artifacts.push(artifact);
            }

            this.logger.info('Generated memory artifacts', {
                count,
                types: types || 'all'
            });

            return artifacts;
        } catch (error) {
            this.logger.error('Failed to generate memory artifacts', error);
            throw error;
        }
    }

    private modifyTemplate(template: MemoryArtifact): MemoryArtifact {
        const modified = { ...template };
        
        // Add random variations to metadata
        if (modified.metadata.pid) {
            modified.metadata.pid = Math.floor(Math.random() * 65535);
        }
        if (modified.metadata.startTime) {
            modified.metadata.startTime = new Date(
                Date.now() - Math.floor(Math.random() * 24 * 60 * 60 * 1000)
            );
        }
        if (modified.metadata.path) {
            modified.metadata.path = modified.metadata.path.replace(
                /[0-9a-f]{16}/,
                crypto.randomBytes(8).toString('hex')
            );
        }

        return modified;
    }

    private generateProcessArtifact(name: string): Buffer {
        const processInfo = {
            name,
            pid: Math.floor(Math.random() * 65535),
            ppid: Math.floor(Math.random() * 65535),
            startTime: new Date().toISOString(),
            memoryUsage: Math.floor(Math.random() * 1024 * 1024 * 1024)
        };
        return Buffer.from(JSON.stringify(processInfo));
    }

    private generateFileArtifact(): Buffer {
        const content = crypto.randomBytes(1024);
        return content;
    }

    private generateNetworkArtifact(): Buffer {
        const connectionInfo = {
            localAddr: '192.168.1.' + Math.floor(Math.random() * 255),
            remoteAddr: '8.8.8.8',
            localPort: Math.floor(Math.random() * 65535),
            remotePort: 80,
            protocol: 'TCP',
            state: 'ESTABLISHED'
        };
        return Buffer.from(JSON.stringify(connectionInfo));
    }

    private generateRegistryArtifact(): Buffer {
        const registryValue = {
            key: 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
            value: 'UpdateService',
            data: 'C:\\Windows\\System32\\svchost.exe',
            type: 'REG_SZ'
        };
        return Buffer.from(JSON.stringify(registryValue));
    }
} 