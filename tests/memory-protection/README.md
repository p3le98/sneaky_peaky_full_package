# Memory Protection Tests

This directory contains tests for the memory protection system that prevents cold-boot attacks and other memory-based side-channel attacks.

## Test Coverage

Our memory protection tests cover three main areas:

### 1. Core Functionality (memory-protection.test.ts)

- Basic MemoryProtection class functionality
- Memory region protection and tracking
- Event handling for focus changes
- Proper cleanup and resource management
- Error handling

### 2. Native Module Integration (memory-protection-native.test.ts)

- Native C module interface verification
- Memory address manipulation
- Zeroization functionality
- Input validation
- Performance under high load

### 3. Real-world Scenarios (memory-protection-integration.test.ts)

- Protection of cryptographic keys
- Protection of sensitive user data
- Multiple memory region protection
- Cold-boot attack simulation
- Data access during normal operation

## Test Setup

The tests use a mock implementation of the memory-protection module to avoid dependencies on the actual native module during testing. This mock is defined in `tests/mocks/memory-protection.ts`.

## Test Environment Requirements

The tests are designed to run in any environment and don't require the actual native module to be compiled. However, in a real-world scenario, the native module would need to be compiled for the target platform.

## Key Security Aspects Tested

1. **Memory Isolation**: Tests verify that protected memory is properly isolated.
2. **Zeroization**: Tests confirm that sensitive data is zeroed out when no longer needed.
3. **Focus Detection**: Tests ensure that memory is protected when the application loses focus.
4. **Error Handling**: Tests validate that errors are handled gracefully.
5. **Cold-boot Attack Resistance**: Tests simulate cold-boot attacks and verify that sensitive data cannot be recovered.

## Running the Tests

To run the memory protection tests:

```bash
npx vitest run tests/memory-protection
```

For more detailed output:

```bash
npx vitest run tests/memory-protection --reporter verbose
``` 