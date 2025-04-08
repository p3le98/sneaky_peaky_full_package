#include <sys/mman.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <fcntl.h>
#include <errno.h>

// Page size for memory operations
#define PAGE_SIZE sysconf(_SC_PAGESIZE)

/**
 * Memory protection structure
 */
typedef struct {
    void* addr;
    size_t len;
    unsigned char poison;
} mem_protection_t;

/**
 * Scrambles memory pages to prevent cold-boot attacks
 * @param addr Memory address to protect
 * @param len Length of memory region
 * @return 0 on success, -1 on error
 */
int scramble_memory(void* addr, size_t len) {
    if (addr == NULL || len == 0) {
        return -1;
    }

    // Align address to page boundary
    void* aligned_addr = (void*)((uintptr_t)addr & ~(PAGE_SIZE - 1));
    size_t aligned_len = len + ((uintptr_t)addr - (uintptr_t)aligned_addr);

    // Randomize page locations
    if (madvise(aligned_addr, aligned_len, MADV_RANDOM) == -1) {
        return -1;
    }

    // Generate random poison value
    int urandom = open("/dev/urandom", O_RDONLY);
    if (urandom == -1) {
        return -1;
    }
    
    unsigned char poison;
    if (read(urandom, &poison, 1) != 1) {
        close(urandom);
        return -1;
    }
    close(urandom);

    // Poison memory to prevent same-page merging
    memset(aligned_addr, poison, aligned_len);

    // Lock pages in memory to prevent swap
    if (mlock(aligned_addr, aligned_len) == -1) {
        return -1;
    }

    return 0;
}

/**
 * Zeroizes memory on focus loss
 * @param addr Memory address to zeroize
 * @param len Length of memory region
 * @return 0 on success, -1 on error
 */
int zeroize_memory(void* addr, size_t len) {
    if (addr == NULL || len == 0) {
        return -1;
    }

    // Use secure memset to prevent compiler optimization
    volatile unsigned char* p = (volatile unsigned char*)addr;
    while (len--) {
        *p++ = 0;
    }

    // Force memory sync
    __sync_synchronize();

    return 0;
}

/**
 * Initializes memory protection
 * @param protection Pointer to protection structure
 * @param addr Memory address to protect
 * @param len Length of memory region
 * @return 0 on success, -1 on error
 */
int init_memory_protection(mem_protection_t* protection, void* addr, size_t len) {
    if (protection == NULL || addr == NULL || len == 0) {
        return -1;
    }

    protection->addr = addr;
    protection->len = len;

    // Generate initial poison
    int urandom = open("/dev/urandom", O_RDONLY);
    if (urandom == -1) {
        return -1;
    }
    
    if (read(urandom, &protection->poison, 1) != 1) {
        close(urandom);
        return -1;
    }
    close(urandom);

    return scramble_memory(addr, len);
}

/**
 * Updates memory protection with new poison
 * @param protection Pointer to protection structure
 * @return 0 on success, -1 on error
 */
int update_memory_protection(mem_protection_t* protection) {
    if (protection == NULL) {
        return -1;
    }

    // Generate new poison
    int urandom = open("/dev/urandom", O_RDONLY);
    if (urandom == -1) {
        return -1;
    }
    
    if (read(urandom, &protection->poison, 1) != 1) {
        close(urandom);
        return -1;
    }
    close(urandom);

    // Re-apply protection
    return scramble_memory(protection->addr, protection->len);
} 