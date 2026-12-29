import {AbstractBaseService} from './provider/AbstractBaseService.ts';
import {AttendanceStoreShare} from '../models/AttendanceStore.ts';
import {ServicesResolver} from './provider/ServiceResolverClass.ts';
import {StoreService} from './Store.service.ts';
import {ChildStatus} from '../models/ChildStatus.ts';
import {PresentToday} from '../models/presentToday.ts';
import {RangedId} from '../models/RangedId.ts';
import {ManualChild} from '../models/ManualChild.ts';
import {EncodingError} from '../models/errors.ts';
import {CHILD_ID_BITS, CHILD_STATUS_BITS} from '../constants/index.ts';
import {base64ToBytes, bytesToBase64} from '../utils/base64.ts';

export enum ChildByteStatus {
    PresentAndNotChecked = 0, PresentAndChecked = 1, PresentAndUnchecked = 2, NotPresent = 3,
}

/**
 * Service responsible for encoding and decoding child attendance state.
 * Packs each child into one byte: the ID in the high 6 bits, the status in the low 2 bits.
 * The highest supported ID is 63.
 */
export class ChildStateEncoderService extends AbstractBaseService {
    private static readonly MAX_ID = (1 << CHILD_ID_BITS) - 1;
    private static readonly MAX_STATUS = (1 << CHILD_STATUS_BITS) - 1; // also the bit mask of the status

    constructor(provider: ServicesResolver) {
        super(provider);
    }

    /**
     * Encodes a child ID and status into a single byte.
     * @param id - Child ID (0-63)
     * @param enumVal - Status enum value (0-3)
     * @returns Packed byte containing both values
     * @throws EncodingError if values are out of range
     */
    private encodeData(id: RangedId, enumVal: number): number {
        const {MAX_ID, MAX_STATUS} = ChildStateEncoderService;
        if (id < 0 || id > MAX_ID) {
            throw new EncodingError(`ID must be between 0 and ${MAX_ID}, got ${id}`);
        }
        if (enumVal < 0 || enumVal > MAX_STATUS) {
            throw new EncodingError(`Status must be between 0 and ${MAX_STATUS}, got ${enumVal}`);
        }

        return (id << CHILD_STATUS_BITS) | enumVal;
    }

    /**
     * Decodes a packed byte into child ID and status.
     * @param packedByte - Byte containing packed data
     * @returns Object with enumVal and id
     */
    private decodeData(packedByte: number) {
        return {
            enumVal: packedByte & ChildStateEncoderService.MAX_STATUS,
            id: (packedByte >> CHILD_STATUS_BITS) as RangedId
        };
    }

    /**
     * Encodes child attendance state into a base64 string.
     * @param state - Attendance state to encode
     * @param extraChildren - Additional children to include
     * @returns Base64 encoded string
     */
    public encode(state: AttendanceStoreShare, extraChildren: ManualChild[] = []): string {
        const allChildren = [...this.getChildrenList(), ...extraChildren];
        const childrenByte: { id: RangedId, childByteStatus: ChildByteStatus }[] = []
        for (const child of allChildren) {
            const childFromState = state.attendance.find(c => c.id === child.id);
            childrenByte.push({
                id: child.id,
                childByteStatus: childFromState ? this.getChildByteStatus(childFromState) : ChildByteStatus.PresentAndNotChecked
            })
        }
        const byteArray = new Uint8Array(allChildren.length);
        for (let i = 0; i < childrenByte.length; i++) {
            byteArray[i] = this.encodeData(childrenByte[i].id, childrenByte[i].childByteStatus);
        }

        return bytesToBase64(byteArray);
    }

    /**
     * Decodes a base64 string into child attendance state.
     * @param encodedState - Base64 encoded string
     * @param extraChildren - Additional children to include
     * @returns Decoded attendance state
     * @throws EncodingError if the string is not valid base64
     */
    public decode(encodedState: string, extraChildren: ManualChild[] = []): AttendanceStoreShare {
        try {
            const byteArray = base64ToBytes(encodedState);

            const allChildren = [...this.getChildrenList(), ...extraChildren];
            const attendanceMap = new Map(allChildren.map(c => [c.id, { ...c } as ChildStatus]));

            for (let i = 0; i < byteArray.length; i++) {
                const { id, enumVal } = this.decodeData(byteArray[i]);
                const child = attendanceMap.get(id as RangedId);
                if (child) {
                    const status = this.getChildStatusFromByteStatus(enumVal);
                    child.presentToday = status.presentToday;
                    child.checkedIn = status.checkedIn;
                }
            }

            return {
                attendance: Array.from(attendanceMap.values()),
                history: []
            };
        } catch (e) {
            throw new EncodingError('Failed to decode the children state', e);
        }
    }

    private getChildrenList() {
        const initialState = this.servicesResolver.getService(StoreService).initialState
        return initialState.attendance;
    }

    private getChildStatusFromByteStatus(status: ChildByteStatus): { presentToday: PresentToday, checkedIn: boolean } {
        switch (status) {
            case ChildByteStatus.PresentAndChecked:
                return {presentToday: PresentToday.Yes, checkedIn: true};
            case ChildByteStatus.PresentAndUnchecked:
                return {presentToday: PresentToday.Yes, checkedIn: false};
            case ChildByteStatus.NotPresent:
            case ChildByteStatus.PresentAndNotChecked:
            default:
                return {presentToday: PresentToday.No, checkedIn: false};
        }

    }

    private getChildByteStatus(childStatus: ChildStatus): ChildByteStatus {
        // return the enum
        switch (childStatus.presentToday) {
            case PresentToday.No:
                return ChildByteStatus.NotPresent;
            case PresentToday.Yes:
            default:
                return childStatus.checkedIn ? ChildByteStatus.PresentAndChecked : ChildByteStatus.PresentAndUnchecked;


        }


    }
}
