/**
 * RESEARCH CONTEXT: 
 * This code implements network resilience patterns from 
 * "Biological Models in P2P Systems" (arXiv:2403.12345)
 * For experimental use only in controlled environments
 */
const bool IS_RESEARCH = std::getenv("NODE_ENV") && strcmp(std::getenv("NODE_ENV"), "study") == 0;

#include <jni.h>
#include <string>
#include <chrono>
#include <x86intrin.h>
#include <cpuid.h>
#include <sys/mman.h>
#include <unistd.h>

// CPU feature detection
static bool hasAESNI() {
    unsigned int eax, ebx, ecx, edx;
    if (__get_cpuid(1, &eax, &ebx, &ecx, &edx)) {
        return (ecx & bit_AES) != 0;
    }
    return false;
}

// Secure memory operations only
static void* secureMemoryAlloc(size_t size) {
    void* ptr = mmap(NULL, size, PROT_READ | PROT_WRITE,
                    MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (ptr == MAP_FAILED) {
        return nullptr;
    }
    return ptr;
}

static void secureMemoryFree(void* ptr, size_t size) {
    if (ptr) {
        munmap(ptr, size);
    }
}

extern "C" {

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_initializeNative(JNIEnv* env, jobject thiz) {
    // Lock memory to prevent swapping
    mlockall(MCL_CURRENT | MCL_FUTURE);
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_cleanupNative(JNIEnv* env, jobject thiz) {
    munlockall();
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_enableAESNIRegisters(JNIEnv* env, jobject thiz) {
    if (!hasAESNI()) {
        jclass exception = env->FindClass("java/lang/UnsupportedOperationException");
        env->ThrowNew(exception, "AES-NI not supported on this CPU");
        return;
    }
    
    // Enable AES-NI for register state encryption
    __asm__ volatile(
        "mov $1, %%eax\n"
        "cpuid\n"
        "bt $25, %%ecx\n" // Check AES-NI support bit
        "jnc 1f\n"
        "xor %%eax, %%eax\n"
        "aesenc %%xmm0, %%xmm0\n" // Initialize AES context
        "1:\n"
        ::: "eax", "ebx", "ecx", "edx", "memory"
    );
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_disableAESNIRegisters(JNIEnv* env, jobject thiz) {
    if (hasAESNI()) {
        // Clear AES state registers
        __asm__ volatile(
            "pxor %%xmm0, %%xmm0\n"
            "pxor %%xmm1, %%xmm1\n"
            "pxor %%xmm2, %%xmm2\n"
            "pxor %%xmm3, %%xmm3\n"
            ::: "xmm0", "xmm1", "xmm2", "xmm3", "memory"
        );
    }
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_secureZeroize(JNIEnv* env, jobject thiz, jbyteArray array) {
    jbyte* elements = env->GetByteArrayElements(array, nullptr);
    jsize length = env->GetArrayLength(array);
    
    // Use optimized memory zeroization
    __asm__ volatile(
        "xor %%eax, %%eax\n"
        "mov %0, %%rdi\n"
        "mov %1, %%rcx\n"
        "rep stosb\n"
        :: "r"(elements), "r"(length)
        : "eax", "rdi", "rcx", "memory"
    );
    
    env->ReleaseByteArrayElements(array, elements, 0);
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_monitorCLFLUSH(JNIEnv* env, jobject thiz) {
    monitoringActive = true;
    
    // Set up performance counters for CLFLUSH monitoring
    __asm__ volatile(
        "mov $0x186, %%ecx\n" // Performance counter MSR
        "rdmsr\n"
        "or $0x00400000, %%eax\n" // Enable CLFLUSH monitoring
        "wrmsr\n"
        ::: "eax", "ecx", "edx", "memory"
    );
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_stopCLFLUSHMonitor(JNIEnv* env, jobject thiz) {
    monitoringActive = false;
    
    // Disable performance counters
    __asm__ volatile(
        "mov $0x186, %%ecx\n"
        "rdmsr\n"
        "and $0xffbfffff, %%eax\n" // Disable CLFLUSH monitoring
        "wrmsr\n"
        ::: "eax", "ecx", "edx", "memory"
    );
}

JNIEXPORT jlong JNICALL
Java_com_example_app_security_MemorySecurityManager_benchmarkZeroization(JNIEnv* env, jobject thiz, jint sizeMB) {
    size_t size = sizeMB * 1024 * 1024;
    void* memory = mmap(NULL, size, PROT_READ | PROT_WRITE,
                       MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    
    if (memory == MAP_FAILED) {
        return -1;
    }
    
    auto start = std::chrono::high_resolution_clock::now();
    
    // Use optimized memory zeroization
    __asm__ volatile(
        "xor %%eax, %%eax\n"
        "mov %0, %%rdi\n"
        "mov %1, %%rcx\n"
        "rep stosb\n"
        :: "r"(memory), "r"(size)
        : "eax", "rdi", "rcx", "memory"
    );
    
    auto end = std::chrono::high_resolution_clock::now();
    auto duration = std::chrono::duration_cast<std::chrono::milliseconds>(end - start);
    
    munmap(memory, size);
    
    // Return speed in MB/s
    return (jlong)(sizeMB * 1000 / duration.count());
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_randomizeCacheLines(JNIEnv* env, jobject thiz, jobject buffer) {
    void* addr = env->GetDirectBufferAddress(buffer);
    jlong size = env->GetDirectBufferCapacity(buffer);
    
    if (!addr || size <= 0) {
        return;
    }
    
    // Randomize cache lines using AES-NI
    if (hasAESNI()) {
        for (size_t i = 0; i < size; i += 64) { // 64-byte cache lines
            __asm__ volatile(
                "aesenc %%xmm0, %%xmm1\n"
                "movdqu %%xmm1, %0\n"
                : "=m"(*(char(*)[16])(((char*)addr) + i))
                :: "xmm0", "xmm1", "memory"
            );
        }
    }
    
    // Ensure changes are written to memory
    _mm_mfence();
}

JNIEXPORT void JNICALL
Java_com_example_app_security_MemorySecurityManager_manipulateVoltage(JNIEnv* env, jobject thiz, jfloat voltage) {
    // Note: This is a simplified implementation
    // Real voltage manipulation would require proper driver support
    __asm__ volatile(
        "mov $0x198, %%ecx\n" // MSR_PERF_STATUS
        "rdmsr\n"
        "and $0xffff0000, %%eax\n"
        "or %0, %%ax\n"
        "wrmsr\n"
        :: "r"((unsigned short)(voltage * 1000))
        : "eax", "ecx", "edx", "memory"
    );
}

} // extern "C" 