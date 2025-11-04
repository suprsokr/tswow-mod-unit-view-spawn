/**
 * Bitwise operations library for Lua 5.1 compatibility
 * Implements basic bitwise operations that work with TSTL transpilation
 */

/**
 * Bitwise AND operation
 * @param a First operand
 * @param b Second operand
 * @returns Result of a & b
 */
export function band(a: number, b: number): number {
    let result = 0;
    let bit = 1;
    
    // Process 32 bits
    for (let i = 0; i < 32; i++) {
        const aBit = Math.floor(a / bit) % 2;
        const bBit = Math.floor(b / bit) % 2;
        
        if (aBit === 1 && bBit === 1) {
            result = result + bit;
        }
        
        bit = bit * 2;
    }
    
    return result;
}

/**
 * Bitwise OR operation
 * @param a First operand
 * @param b Second operand
 * @returns Result of a | b
 */
export function bor(a: number, b: number): number {
    let result = 0;
    let bit = 1;
    
    // Process 32 bits
    for (let i = 0; i < 32; i++) {
        const aBit = Math.floor(a / bit) % 2;
        const bBit = Math.floor(b / bit) % 2;
        
        if (aBit === 1 || bBit === 1) {
            result = result + bit;
        }
        
        bit = bit * 2;
    }
    
    return result;
}

/**
 * Bitwise XOR operation
 * @param a First operand
 * @param b Second operand
 * @returns Result of a ^ b
 */
export function bxor(a: number, b: number): number {
    let result = 0;
    let bit = 1;
    
    // Process 32 bits
    for (let i = 0; i < 32; i++) {
        const aBit = Math.floor(a / bit) % 2;
        const bBit = Math.floor(b / bit) % 2;
        
        if (aBit !== bBit) {
            result = result + bit;
        }
        
        bit = bit * 2;
    }
    
    return result;
}

/**
 * Left shift operation
 * @param a Value to shift
 * @param n Number of bits to shift
 * @returns Result of a << n
 */
export function lshift(a: number, n: number): number {
    return Math.floor(a * Math.pow(2, n));
}

/**
 * Right shift operation (logical)
 * @param a Value to shift
 * @param n Number of bits to shift
 * @returns Result of a >>> n
 */
export function rshift(a: number, n: number): number {
    return Math.floor(a / Math.pow(2, n));
}

