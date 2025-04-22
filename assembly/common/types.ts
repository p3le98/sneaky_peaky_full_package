// Re-export AssemblyScript built-in types
export { i8, i16, i32, i64, u8, u16, u32, u64, f32, f64 } from "assemblyscript/std/assembly";
export { StaticArray } from "assemblyscript/std/assembly/staticarray";

// Custom type definitions for Kyber
export type KyberPolynomial = StaticArray<i16>;
export type KyberMatrix = StaticArray<KyberPolynomial>;

// Constants
export const KYBER_N: i32 = 256;
export const KYBER_Q: i32 = 3329;
export const KYBER_K: i32 = 3; 