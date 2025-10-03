"use strict";
/**
 * Essential Level Crypto Module Index
 *
 * This file serves as the entry point for essential level crypto functionality.
 * It exports the EssentialCrypto class and all essential component modules.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SecureStorage = exports.KeyRatcheting = exports.MetadataProtection = exports.EssentialCrypto = void 0;
// Export main EssentialCrypto class
var essential_1 = require("../essential");
Object.defineProperty(exports, "EssentialCrypto", { enumerable: true, get: function () { return essential_1.EssentialCrypto; } });
// Export individual components
var metadata_protection_1 = require("./metadata-protection");
Object.defineProperty(exports, "MetadataProtection", { enumerable: true, get: function () { return metadata_protection_1.MetadataProtection; } });
var key_ratcheting_1 = require("./key-ratcheting");
Object.defineProperty(exports, "KeyRatcheting", { enumerable: true, get: function () { return key_ratcheting_1.KeyRatcheting; } });
var secure_storage_1 = require("./secure-storage");
Object.defineProperty(exports, "SecureStorage", { enumerable: true, get: function () { return secure_storage_1.SecureStorage; } });
