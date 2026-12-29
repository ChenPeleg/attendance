/**
 * Error strategy:
 * - Encoding and decoding shared data throws an `EncodingError`; the caller decides what the user sees.
 * - Saving to local storage is not critical: failures are logged as a `StorageError` and the app goes on.
 */
export class AttendanceError extends Error {
    name = 'AttendanceError';
    readonly code: string;
    readonly cause?: unknown;

    constructor(message: string, code: string, cause?: unknown) {
        super(message);
        this.code = code;
        this.cause = cause;
    }
}

export class EncodingError extends AttendanceError {
    name = 'EncodingError';

    constructor(message: string, cause?: unknown) {
        super(message, 'ENCODING_ERROR', cause);
    }
}

export class StorageError extends AttendanceError {
    name = 'StorageError';

    constructor(message: string, cause?: unknown) {
        super(message, 'STORAGE_ERROR', cause);
    }
}
