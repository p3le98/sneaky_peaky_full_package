#ifndef MEMORY_PROTECTION_H
#define MEMORY_PROTECTION_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Memory protection module for preventing cold-boot attacks
 * 
 * This module implements several techniques to protect sensitive data in memory:
 * 1. Memory page randomization
 * 2. Same-page merging poisoning
 * 3. Zeroization on focus loss
 */

/**
 * @brief Initialize memory protection system
 * 
 * @return 0 on success, non-zero on error
 */
int memory_protection_init(void);

/**
 * @brief Protect a memory region
 * 
 * @param ptr Pointer to the memory region to protect
 * @param size Size of the memory region in bytes
 * @return 0 on success, non-zero on error
 */
int memory_protection_protect(void* ptr, size_t size);

/**
 * @brief Unprotect a memory region
 * 
 * @param ptr Pointer to the memory region to unprotect
 * @return 0 on success, non-zero on error
 */
int memory_protection_unprotect(void* ptr);

/**
 * @brief Zeroize all protected memory regions
 * 
 * This function should be called when the application loses focus
 * or when sensitive data is no longer needed.
 */
void memory_protection_zeroize_all(void);

/**
 * @brief Get the current memory protection status
 * 
 * @return 1 if memory protection is active, 0 otherwise
 */
int memory_protection_is_active(void);

#ifdef __cplusplus
}
#endif

#endif /* MEMORY_PROTECTION_H */ 