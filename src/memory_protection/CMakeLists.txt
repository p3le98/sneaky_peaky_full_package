cmake_minimum_required(VERSION 3.10)

project(memory_protection)

# Find Node.js and N-API
find_package(Node REQUIRED)
find_package(Napi REQUIRED)

# Add the memory protection library
add_library(memory_protection STATIC
    memory_protection.c
)

# Add the Node.js native addon
add_library(memory_protection_binding SHARED
    memory_protection_binding.cpp
)

# Set C++ standard
set_target_properties(memory_protection_binding PROPERTIES
    CXX_STANDARD 14
    CXX_STANDARD_REQUIRED ON
)

# Include directories
target_include_directories(memory_protection
    PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
)

target_include_directories(memory_protection_binding
    PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}
        ${NODE_INCLUDE_DIRS}
        ${NAPI_INCLUDE_DIRS}
)

# Link libraries
target_link_libraries(memory_protection
    PRIVATE
        ws2_32
)

target_link_libraries(memory_protection_binding
    PRIVATE
        memory_protection
        ${NODE_LIBRARIES}
        ${NAPI_LIBRARIES}
) 