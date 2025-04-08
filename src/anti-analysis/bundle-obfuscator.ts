import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

interface BundleConfig {
    baseBundleId: string;
    seed?: string;
    timestamp?: number;
}

export class BundleObfuscator {
    private static readonly BUNDLE_ID_PATTERN = /^[A-Za-z]{2,6}\.([A-Za-z0-9_\.]){1,155}$/;
    private static readonly MAX_BUNDLE_LENGTH = 155;

    /**
     * Generates a randomized bundle ID based on the base bundle ID and optional seed
     */
    static generateBundleId(config: BundleConfig): string {
        const seed = config.seed || crypto.randomBytes(32).toString('hex');
        const timestamp = config.timestamp || Date.now();
        
        // Create a deterministic but unique hash
        const hash = crypto
            .createHash('sha256')
            .update(`${config.baseBundleId}${seed}${timestamp}`)
            .digest('hex');

        // Convert hash to valid bundle ID format
        const prefix = config.baseBundleId.split('.')[0];
        const suffix = hash.substring(0, BundleObfuscator.MAX_BUNDLE_LENGTH - prefix.length - 1)
            .replace(/[^A-Za-z0-9_\.]/g, '_')
            .toLowerCase();

        const bundleId = `${prefix}.${suffix}`;
        
        if (!BundleObfuscator.BUNDLE_ID_PATTERN.test(bundleId)) {
            throw new Error('Generated invalid bundle ID');
        }

        return bundleId;
    }

    /**
     * Updates bundle ID in iOS project files
     */
    static updateIosBundleId(bundleId: string, projectPath: string): void {
        const files = [
            'Info.plist',
            'project.pbxproj',
            'entitlements.plist'
        ];

        files.forEach(file => {
            const filePath = path.join(projectPath, file);
            if (fs.existsSync(filePath)) {
                let content = fs.readFileSync(filePath, 'utf8');
                content = content.replace(
                    /(PRODUCT_BUNDLE_IDENTIFIER|CFBundleIdentifier)\s*=\s*"[^"]*"/g,
                    `$1 = "${bundleId}"`
                );
                fs.writeFileSync(filePath, content);
            }
        });
    }

    /**
     * Updates bundle ID in Android project files
     */
    static updateAndroidBundleId(bundleId: string, projectPath: string): void {
        const files = [
            'build.gradle',
            'AndroidManifest.xml',
            'app/build.gradle'
        ];

        files.forEach(file => {
            const filePath = path.join(projectPath, file);
            if (fs.existsSync(filePath)) {
                let content = fs.readFileSync(filePath, 'utf8');
                content = content.replace(
                    /applicationId\s*["']([^"']*)["']/g,
                    `applicationId "${bundleId}"`
                );
                fs.writeFileSync(filePath, content);
            }
        });
    }
} 