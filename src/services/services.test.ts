import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {servicesProvider} from './provider/ServicesProvider.ts';
import {StoreService} from './Store.service.ts';
import {ChildStateEncoderService} from './ChildStateEncoder.service.ts';
import {TimestampEncoderService} from './TimestampEncoder.service.ts';
import {ChildrenListFormat, ChildrenListFormatterService} from './ChildrenListFormatter.service.ts';
import {SortService} from './SortService.service.ts';
import {ChildrenFilterService} from './ChildrenFilter.service.ts';
import {LocalStorageService} from './LocalStorage.service.ts';
import {DataShareService} from './DataShare.service.ts';
import {ShareUrlService} from './ShareUrl.service.ts';
import {HistoryService} from './History.service.ts';
import {DevModeService} from './DevMode.service.ts';
import {ActionType} from '../models/AppAction.ts';
import {ChildStatus} from '../models/ChildStatus.ts';
import {DisplayType} from '../models/AttendanceStore.ts';
import {EncodingError} from '../models/errors.ts';
import {Gender} from '../models/Gender.ts';
import {ManualChild} from '../models/ManualChild.ts';
import {PresentToday} from '../models/presentToday.ts';
import {RangedId} from '../models/RangedId.ts';
import {SchoolClass} from '../models/schoolClass.ts';
import {SchoolType} from '../models/schoolType.ts';
import {SortOrder, SortType} from '../models/SortType.ts';
import {Txt} from '../translations/translations.ts';

const storeService = servicesProvider.getService(StoreService);
const store = storeService.store;

const child = (id: number, name: string, schoolClass = SchoolClass.First, more: object = {}): ChildStatus => ({
    id: id as RangedId, name, schoolClass, school: SchoolType.Nitzanim, boyOrGirl: Gender.Boy,
    presentToday: PresentToday.Yes, checkedIn: false, ...more
});
const manual = (id: number, name: string): ManualChild => ({id: id as RangedId, name, manuallyAdded: true});
const names = (children: ChildStatus[]) => children.map(c => c.name);

beforeEach(() => {
    store.setState(storeService.initialState);
    history.replaceState({}, '', '/');
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('ChildStateEncoderService', () => {
    const encoder = servicesProvider.getService(ChildStateEncoderService);
    const status = (children: ChildStatus[]) => children.map(({id, presentToday, checkedIn}) => ({id, presentToday, checkedIn}));

    it('round-trips present, checked in and absent children', () => {
        const attendance = storeService.initialState.attendance.map((c, i) => ({
            ...c, presentToday: i === 1 ? PresentToday.No : PresentToday.Yes, checkedIn: i === 0
        }));
        const decoded = encoder.decode(encoder.encode({attendance, history: []}));
        expect(status(decoded.attendance)).toEqual(status(attendance));
    });

    it('keeps the format of links that were already sent: id in the high bits, status in the low two', () => {
        const first = {...storeService.initialState.attendance[0], checkedIn: true};
        const bytes = atob(encoder.encode({attendance: [first], history: []}));
        expect(bytes.charCodeAt(0)).toBe(first.id << 2 | 1);
    });

    it('encodes ids up to 63 and rejects higher ones', () => {
        const encode = (id: number) => encoder.encode({attendance: [], history: []}, [manual(id, 'x')]);
        expect(encoder.decode(encode(63), [manual(63, 'x')]).attendance.slice(-1)[0]).toMatchObject({id: 63, name: 'x'});
        expect(() => encode(64)).toThrow(EncodingError);
    });

    it('rejects a string that is not base64', () => {
        expect(() => encoder.decode('%%%')).toThrow(EncodingError);
    });
});

describe('TimestampEncoderService', () => {
    const encoder = servicesProvider.getService(TimestampEncoderService);
    const FIVE_MINUTES = 5 * 60 * 1000;
    const CYCLE = 0x10000 * FIVE_MINUTES;

    it('round-trips times at a five-minute resolution', () => {
        vi.useFakeTimers({now: new Date('2026-05-04T10:00:00Z')});
        const now = Date.now();
        const {current, history: past} = encoder.decodeTime(encoder.encodeTime(now, [now - 60 * 60 * 1000]));
        expect(Math.abs(current - now)).toBeLessThanOrEqual(FIVE_MINUTES / 2);
        expect(Math.abs(past[0] - (now - 60 * 60 * 1000))).toBeLessThanOrEqual(FIVE_MINUTES / 2);
    });

    it('decodes a time from just before the 16-bit counter wrapped', () => {
        const wrap = 45 * CYCLE;
        const encoded = encoder.encodeTime(wrap - FIVE_MINUTES, []);
        vi.useFakeTimers({now: wrap + FIVE_MINUTES});
        expect(encoder.decodeTime(encoded).current).toBe(wrap - FIVE_MINUTES);
    });

    it('accepts a sender whose clock is a little ahead', () => {
        const now = 45 * CYCLE + 100 * FIVE_MINUTES;
        vi.useFakeTimers({now});
        expect(encoder.decodeTime(encoder.encodeTime(now + 2 * FIVE_MINUTES, [])).current).toBe(now + 2 * FIVE_MINUTES);
    });

    it('handles an empty string and rejects a broken one', () => {
        expect(encoder.decodeTime('')).toEqual({current: 0, history: []});
        expect(() => encoder.decodeTime('%%%')).toThrow(EncodingError);
        expect(() => encoder.decodeTime(btoa('abc'))).toThrow(EncodingError);
    });
});

describe('ChildrenListFormatterService', () => {
    const formatter = servicesProvider.getService(ChildrenListFormatterService);
    const five = ['A', 'B', 'C', 'D', 'E'].map((name, i) => child(i + 1, name));

    it('formats numbers and commas', () => {
        expect(formatter.format(five.slice(0, 2), ChildrenListFormat.Numbers)).toBe('1. A\n2. B');
        expect(formatter.format(five.slice(0, 2), ChildrenListFormat.Commas)).toBe('A, B');
    });

    it('groups by class in class order, with manual children last', () => {
        const children: ChildStatus[] = [
            {...manual(9, 'M'), presentToday: PresentToday.Yes, checkedIn: false},
            child(1, 'B', SchoolClass.Second), child(2, 'A', SchoolClass.First), child(3, 'C', SchoolClass.Second)];
        expect(formatter.format(children, ChildrenListFormat.Groups)).toBe('א: A\nב: B, C\nאחר: M');
    });

    it('splits into numbered groups', () => {
        expect(formatter.format(five, ChildrenListFormat.TwoGroups))
            .toBe('--- קבוצה 1 ---\n1. A\n2. B\n3. C\n\n--- קבוצה 2 ---\n1. D\n2. E');
        expect(formatter.format(five, ChildrenListFormat.ThreeGroups).match(/קבוצה/g)).toHaveLength(3);
    });

    it('gives an empty text for an empty list in every format', () => {
        for (const format of Object.values(ChildrenListFormat)) {
            expect(formatter.format([], format)).toBe('');
        }
    });
});

describe('SortService', () => {
    const sorter = servicesProvider.getService(SortService);
    const children = [
        child(1, 'ג', SchoolClass.Second, {boyOrGirl: Gender.Girl}),
        child(2, 'א', SchoolClass.Third),
        child(3, 'ב', SchoolClass.First)];
    const sorted = (sortType: SortType, sortOrder: SortOrder) => {
        store.setState({...store.getState(), sortType, sortOrder});
        return names(sorter.sortChildren(children));
    };

    it('sorts by name and by class, both ways', () => {
        expect(sorted(SortType.Name, SortOrder.Ascending)).toEqual(['א', 'ב', 'ג']);
        expect(sorted(SortType.Name, SortOrder.Descending)).toEqual(['ג', 'ב', 'א']);
        expect(sorted(SortType.Class, SortOrder.Ascending)).toEqual(['ב', 'ג', 'א']);
        expect(sorted(SortType.Class, SortOrder.Descending)).toEqual(['א', 'ג', 'ב']);
    });

    it('sorts girls first, then boys first, and does not change the given list', () => {
        expect(sorted(SortType.Gender, SortOrder.Ascending)[0]).toBe('ג');
        expect(sorted(SortType.Gender, SortOrder.Descending)[2]).toBe('ג');
        expect(names(children)).toEqual(['ג', 'א', 'ב']);
    });
});

describe('ChildrenFilterService', () => {
    const filter = servicesProvider.getService(ChildrenFilterService);
    const children = [
        child(1, 'first'),
        child(2, 'absent', SchoolClass.First, {presentToday: PresentToday.No}),
        child(3, 'fourth', SchoolClass.Fourth),
        child(4, 'bus only', SchoolClass.Fourth, {onlySchoolBus: true})];

    it('filters by the shown tab', () => {
        expect(names(filter.applyFilters(children, DisplayType.Attendance))).toEqual(['first', 'fourth']);
        expect(names(filter.applyFilters(children, DisplayType.SchoolBus))).toEqual(['first', 'bus only']);
        expect(filter.applyFilters(children, DisplayType.DaySettings)).toEqual(children);
    });
});

describe('LocalStorageService', () => {
    const storage = servicesProvider.getService(LocalStorageService);

    it('round-trips objects and gives null for missing or corrupt ones', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(storage.setObject('k', {a: 1})).toBe(true);
        expect(storage.getObjectOrNull('k')).toEqual({a: 1});
        expect(storage.getObjectOrNull('missing')).toBeNull();
        expect(error).not.toHaveBeenCalled();
        storage.setItem('k', '{broken');
        expect(storage.getObjectOrNull('k')).toBeNull();
        expect(error).toHaveBeenCalledOnce();
    });

    it('logs a full storage and goes on', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('localStorage', {
            setItem: () => {
                throw new DOMException('full', 'QuotaExceededError');
            }
        });
        const fullStorage = new LocalStorageService(servicesProvider);
        expect(fullStorage.setItem('k', 'v')).toBe(false);
        expect(error.mock.calls[0][0]).toMatchObject({name: 'StorageError', code: 'STORAGE_ERROR'});
    });
});

describe('sharing', () => {
    const share = servicesProvider.getService(DataShareService);
    const addChildren = (count: number) => {
        for (let i = 0; i < count; i++) {
            store.dispatch({type: ActionType.addChild, payload: `ילד ${i}`});
        }
    };

    it('reads back a link with manual children', () => {
        addChildren(2);
        const first = store.getState().attendance[0];
        store.dispatch({type: ActionType.checkInChild, payload: first});
        history.replaceState({}, '', new URL(share.getShareUrl(store.getState())).search);

        const loaded = share.getStoreFromUrl();
        expect(loaded?.attendance.find(c => c.id === first.id)?.checkedIn).toBe(true);
        expect(names(loaded?.attendance.filter(c => c.manuallyAdded) ?? [])).toEqual(['ילד 0', 'ילד 1']);
    });

    it('gives null for a page without data and for a broken link', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(share.getStoreFromUrl()).toBeNull();
        history.replaceState({}, '', '/?data=%25%25');
        expect(share.getStoreFromUrl()).toBeNull();
    });

    it('tells the user when the list is too long for a link, and shares nothing', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const alert = vi.fn();
        vi.stubGlobal('alert', alert);
        const copy = vi.spyOn(navigator.clipboard, 'writeText');
        addChildren(64);
        await servicesProvider.getService(ShareUrlService).shareStateUrl();
        expect(alert).toHaveBeenCalledExactlyOnceWith(Txt.shareFailed);
        expect(copy).not.toHaveBeenCalled();
    });
});

describe('HistoryService', () => {
    it("shows today's last four different times, newest first", () => {
        const at = (h: number, m: number) => ({timestamp: new Date(2026, 4, 4, h, m).getTime(), attendance: []});
        vi.useFakeTimers({now: new Date(2026, 4, 4, 18)});
        const yesterday = {timestamp: new Date(2026, 4, 3, 12).getTime(), attendance: []};
        const hours = servicesProvider.getService(HistoryService)
            .lastAttendanceHours([yesterday, at(8, 0), at(9, 5), at(9, 5), at(10, 0), at(11, 0), at(12, 30)]);
        expect(hours).toEqual(['12:30', '11:00', '10:00', '9:05']);
    });
});

describe('DevModeService', () => {
    it('needs three clicks within a second', () => {
        const devMode = servicesProvider.getService(DevModeService);
        vi.useFakeTimers({now: 1_000_000});
        expect([devMode.registerClick(), devMode.registerClick()]).toEqual([false, false]);
        vi.advanceTimersByTime(1000);
        expect([devMode.registerClick(), devMode.registerClick(), devMode.registerClick()]).toEqual([false, false, true]);
        expect(devMode.isDevModeEnabled()).toBe(true);
        devMode.disableDevMode();
        expect(devMode.isDevModeEnabled()).toBe(false);
    });
});
