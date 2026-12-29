export function bytesToBase64(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes));
}

export function base64ToBytes(encoded: string): Uint8Array {
    return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
}

/** Base64 of the text's UTF-8 bytes, so that Hebrew survives (`btoa` alone takes Latin-1 only). */
export function textToBase64(text: string): string {
    return bytesToBase64(new TextEncoder().encode(text));
}

export function base64ToText(encoded: string): string {
    return new TextDecoder('utf-8', {fatal: true}).decode(base64ToBytes(encoded));
}
