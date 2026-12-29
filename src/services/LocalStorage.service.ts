import {ServicesResolver} from './provider/ServiceResolverClass.ts';
import {AbstractBaseService} from './provider/AbstractBaseService.ts';
import {StorageError} from '../models/errors.ts';

export class LocalStorageService extends AbstractBaseService {
    public static readonly STORE_SETTINGS = 'attendance_Store_Settings_28';
    protected _localStorage: Storage;
    constructor(provider: ServicesResolver) {
        super(provider);
        this._localStorage = localStorage;
    }

    getItem(key: string) {
        return this._localStorage.getItem(key);
    }

    /**
     * Saves a value. A failure (full or blocked storage) is logged, not thrown, so the app keeps working.
     * @returns whether the value was saved
     */
    setItem(keyName: string, keyValue: string): boolean {
        try {
            this._localStorage.setItem(keyName, keyValue);
            return true;
        } catch (e) {
            console.error(new StorageError(`Failed to save "${keyName}"`, e));
            return false;
        }
    }

    /** Reads a JSON value; a missing or corrupt value gives null. */
    getObjectOrNull(key: string) {
        try {
            const item = this._localStorage.getItem(key);
            return item ? JSON.parse(item) : null;
        } catch (e) {
            console.error(new StorageError(`Failed to read "${key}"`, e));
            return null;
        }
    }

    /** Saves a value as JSON; see `setItem` for failures. */
    setObject(key: string, value: unknown): boolean {
        return this.setItem(key, JSON.stringify(value));
    }

    removeItem(key: string) {
        this._localStorage.removeItem(key);
    }
}
