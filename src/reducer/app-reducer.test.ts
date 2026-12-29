import {beforeEach, describe, expect, it, vi} from 'vitest';
import {servicesProvider} from '../services/provider/ServicesProvider.ts';
import {StoreService} from '../services/Store.service.ts';
import {SupersizeAnimationService} from '../services/SupersizeAnimation.service.ts';
import {appReducer} from './app-reducer.ts';
import {ActionType, AppAction} from '../models/AppAction.ts';
import {AttendanceStore, ChildrenDisplayType, DisplayType} from '../models/AttendanceStore.ts';
import {PresentToday} from '../models/presentToday.ts';
import {SortOrder, SortType} from '../models/SortType.ts';

const initial = servicesProvider.getService(StoreService).initialState;
const run = (...actions: AppAction[]) =>
    actions.reduce<AttendanceStore>((state, action) => appReducer(state, action) as AttendanceStore, initial);
const first = initial.attendance[0];
const showConfetti = vi.spyOn(servicesProvider.getService(SupersizeAnimationService), 'showConfetti')
    .mockImplementation(() => {});

beforeEach(() => showConfetti.mockClear());

describe('appReducer', () => {
    it('checks one child in and out, without changing the given state', () => {
        const before = structuredClone(initial);
        const checked = run({type: ActionType.checkInChild, payload: first});
        expect(checked.attendance.filter(c => c.checkedIn).map(c => c.id)).toEqual([first.id]);
        expect(appReducer(checked, {type: ActionType.checkOutChild, payload: first}).attendance).toEqual(initial.attendance);
        expect(initial).toEqual(before);
    });

    it('marks a child absent and present, and notes the time', () => {
        const absent = run({type: ActionType.childAbsentFromDay, payload: first});
        expect(absent.attendance[0].presentToday).toBe(PresentToday.No);
        expect(absent.lastUpdated).toBeGreaterThan(0);
        const present = appReducer(absent, {type: ActionType.childPresentInDay, payload: first});
        expect(present.attendance[0].presentToday).toBe(PresentToday.Yes);
    });

    it('adds a child with the next id, and renames a duplicate', () => {
        const state = run({type: ActionType.addChild, payload: 'חדש'}, {type: ActionType.addChild, payload: 'חדש'});
        const [a, b] = state.attendance.slice(-2);
        expect([a.name, b.name]).toEqual(['חדש', 'חדש (2)']);
        expect(a.id).toBe(Math.max(...initial.attendance.map(c => c.id)) + 1);
        expect(b.id).toBe(a.id + 1);
    });

    it('removes only children that were added by hand', () => {
        const added = run({type: ActionType.addChild, payload: 'חדש'});
        const id = added.attendance.slice(-1)[0].id;
        expect(appReducer(added, {type: ActionType.removerAddedChild, payload: id}).attendance).toEqual(initial.attendance);
        expect(run({type: ActionType.removerAddedChild, payload: first.id})).toBe(initial);
    });

    it('completes a list: saves who was there, clears the marks and celebrates', () => {
        const state = run({type: ActionType.checkInChild, payload: first}, {type: ActionType.completeList, payload: null});
        expect(state.history).toHaveLength(1);
        expect(state.history[0].attendance.map((c: {id: number}) => c.id)).toEqual([first.id]);
        expect(state.attendance.some(c => c.checkedIn)).toBe(false);
        expect(showConfetti).toHaveBeenCalledOnce();
    });

    it('flips the order on the same sort type, and starts ascending on another', () => {
        const sort = (sortType: SortType): AppAction => ({type: ActionType.changeSort, payload: {sortType}});
        const byName = run(sort(SortType.Name));
        expect(byName).toMatchObject({sortType: SortType.Name, sortOrder: SortOrder.Ascending});
        const flipped = appReducer(byName, sort(SortType.Name)) as AttendanceStore;
        expect(flipped.sortOrder).toBe(SortOrder.Descending);
        expect(appReducer(flipped, sort(SortType.Class))).toMatchObject({sortType: SortType.Class, sortOrder: SortOrder.Ascending});
    });

    it('resets the data but keeps the display preferences', () => {
        const state = run(
            {type: ActionType.changeListOrGrid, payload: ChildrenDisplayType.Grid},
            {type: ActionType.changeDisplayedTab, payload: DisplayType.DaySettings},
            {type: ActionType.changeSort, payload: {sortType: SortType.Name}},
            {type: ActionType.addChild, payload: 'חדש'},
            {type: ActionType.clearAllData, payload: null});
        expect(state).toEqual({...initial, childrenDisplayType: ChildrenDisplayType.Grid, sortType: SortType.Name});
    });

    it('loads a shared state over the current one', () => {
        const state = run({type: ActionType.loadStateFromUrl, payload: {attendance: [first], history: []}});
        expect(state).toEqual({...initial, attendance: [first]});
    });
});
