#include "memory_protection.h"
#include <stdlib.h>
#include <string.h>
#include <windows.h>
#include <time.h>

#define MAX_PROTECTED_REGIONS 256
#define PAGE_SIZE 4096

typedef struct {
    void* ptr;
    size_t size;
    void* original_ptr;
} protected_region_t;

static protected_region_t protected_regions[MAX_PROTECTED_REGIONS];
static int num_protected_regions = 0;
static int is_initialized = 0;

// Internal functions
static void* allocate_random_page(void);
static void poison_page(void* page);
static void zeroize_region(void* ptr, size_t size);

int memory_protection_init(void) {
    if (is_initialized) {
        return 0;
    }

    srand((unsigned int)time(NULL));
    memset(protected_regions, 0, sizeof(protected_regions));
    is_initialized = 1;
    return 0;
}

int memory_protection_protect(void* ptr, size_t size) {
    if (!is_initialized || !ptr || size == 0) {
        return -1;
    }

    if (num_protected_regions >= MAX_PROTECTED_REGIONS) {
        return -1;
    }

    // Calculate number of pages needed
    size_t num_pages = (size + PAGE_SIZE - 1) / PAGE_SIZE;
    void* new_ptr = allocate_random_page();
    
    if (!new_ptr) {
        return -1;
    }

    // Copy data to new location
    memcpy(new_ptr, ptr, size);
    
    // Poison the original pages
    for (size_t i = 0; i < num_pages; i++) {
        void* page = (void*)((uintptr_t)ptr + (i * PAGE_SIZE));
        poison_page(page);
    }

    // Store the mapping
    protected_regions[num_protected_regions].ptr = new_ptr;
    protected_regions[num_protected_regions].size = size;
    protected_regions[num_protected_regions].original_ptr = ptr;
    num_protected_regions++;

    return 0;
}

int memory_protection_unprotect(void* ptr) {
    if (!is_initialized || !ptr) {
        return -1;
    }

    for (int i = 0; i < num_protected_regions; i++) {
        if (protected_regions[i].original_ptr == ptr) {
            // Copy data back to original location
            memcpy(ptr, protected_regions[i].ptr, protected_regions[i].size);
            
            // Free the protected memory
            VirtualFree(protected_regions[i].ptr, 0, MEM_RELEASE);
            
            // Remove from list
            memmove(&protected_regions[i], &protected_regions[i + 1],
                   (num_protected_regions - i - 1) * sizeof(protected_region_t));
            num_protected_regions--;
            return 0;
        }
    }

    return -1;
}

void memory_protection_zeroize_all(void) {
    if (!is_initialized) {
        return;
    }

    for (int i = 0; i < num_protected_regions; i++) {
        zeroize_region(protected_regions[i].ptr, protected_regions[i].size);
    }
}

int memory_protection_is_active(void) {
    return is_initialized && num_protected_regions > 0;
}

static void* allocate_random_page(void) {
    // Allocate memory with random base address
    void* ptr = VirtualAlloc(NULL, PAGE_SIZE, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
    if (!ptr) {
        return NULL;
    }

    // Set memory protection to prevent access
    DWORD old_protect;
    if (!VirtualProtect(ptr, PAGE_SIZE, PAGE_NOACCESS, &old_protect)) {
        VirtualFree(ptr, 0, MEM_RELEASE);
        return NULL;
    }

    return ptr;
}

static void poison_page(void* page) {
    // Fill page with random data
    uint8_t* p = (uint8_t*)page;
    for (size_t i = 0; i < PAGE_SIZE; i++) {
        p[i] = (uint8_t)rand();
    }
}

static void zeroize_region(void* ptr, size_t size) {
    volatile uint8_t* p = (volatile uint8_t*)ptr;
    for (size_t i = 0; i < size; i++) {
        p[i] = 0;
    }
} 