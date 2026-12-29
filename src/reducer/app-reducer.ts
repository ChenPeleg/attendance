import {ActionType, AppAction} from '../models/AppAction.ts';
import {AttendanceStore } from '../models/AttendanceStore.ts';
import {PresentToday} from '../models/presentToday.ts';
import {StoreReducer} from '../store/factory/StoreFactory.ts';
import {HistoryModel} from '../models/HistoryModel.ts';
import {servicesProvider} from '../services/provider/ServicesProvider.ts';
import {TimeAndDateService} from '../services/TimeAndDate.service.ts';

import {SortOrder } from '../models/SortType.ts';
import {StoreService} from '../services/Store.service.ts';
import {SupersizeAnimationService} from '../services/SupersizeAnimation.service.ts';
import {RangedId} from '../models/RangedId.ts';

/**
 * Returns the next state for an action; the given state is never changed.
 *
 * Not every action is pure:
 * - `childAbsentFromDay`, `childPresentInDay` and `completeList` read the current time.
 * - `completeList` also starts the confetti animation.
 *
 * `changeSort` with the current sort type flips the order; another type starts ascending.
 * `clearAllData` keeps only the display preferences (sort and list or grid).
 */
export const appReducer:StoreReducer<AttendanceStore, AppAction> = (state: AttendanceStore, action: AppAction): AttendanceStore => {
    const getLastUpdateTimeStamp = () => {
       return  servicesProvider.getService(TimeAndDateService).createTimestamp();
    };

    switch (action.type) {
        case ActionType.checkInChild:
            return {
                ...state,
                attendance: state.attendance.map(child => child.id === action.payload.id ? {
                    ...child,
                    checkedIn: true
                } : child)
            }
        case ActionType.checkOutChild:
            return {
                ...state,
                attendance: state.attendance.map(child => child.id === action.payload.id ? {
                    ...child,
                    checkedIn: false
                } : child)
            }
        case ActionType.childAbsentFromDay:
            return {
                ...state,
                attendance: state.attendance.map(child => child.id === action.payload.id ? {
                    ...child,
                    presentToday: PresentToday.No
                } : child),
                lastUpdated: getLastUpdateTimeStamp()
            }
        case ActionType.childPresentInDay:

            return {
                ...state,
                attendance: state.attendance.map(child => child.id === action.payload.id ? {
                    ...child,
                    presentToday: PresentToday.Yes
                } : child),
                lastUpdated: getLastUpdateTimeStamp()
            }
        case ActionType.addChild:
            let childName = action.payload;
            if(state.attendance.find(child => child.name === childName)){
                childName = childName + ' (2)'
            }
            const maxId = state.attendance.reduce((max, child) => Math.max(max, child.id as number), 0);
            const newId = (maxId + 1) as RangedId;
            
            return {
                ...state,
                attendance: [...state.attendance, {
                    id: newId,
                    name: childName,
                    presentToday: PresentToday.Yes,
                    checkedIn: false,
                    manuallyAdded: true
                }]
            }

        case ActionType.changeDisplayedTab:
            return {
                ...state,
                display: action.payload
            }
        case ActionType.completeList:
            const newHistory : HistoryModel = {
                timestamp:  servicesProvider.getService(TimeAndDateService).createTimestamp(),
                attendance: state.attendance.filter(child => child.checkedIn)
            }
            const supersizeAnimationService = servicesProvider.getService(SupersizeAnimationService);
            supersizeAnimationService.showConfetti();
            return {
                ...state,
                history: [...state.history, newHistory],
                attendance: state.attendance.map(child => ({
                    ...child,
                    checkedIn: false
                }))
            }
        case ActionType.clearAllData:
            const initialStoreState = servicesProvider.getService(StoreService).initialState;
            const keepState = {
                sortType:  state.sortType,
                sortOrder: state.sortOrder,
                childrenDisplayType: state.childrenDisplayType
            }

            return {
                ...initialStoreState
                , ...keepState

            }

        case ActionType.changeSort:
            let sortOrder
            if (state.sortType === action.payload.sortType
            ) {
               sortOrder =   state.sortOrder === SortOrder.Ascending ? SortOrder.Descending : SortOrder.Ascending;

            } else  {
                sortOrder = SortOrder.Ascending;
            }


            return {
                ...state,
                sortType: action.payload.sortType,
                sortOrder: sortOrder
            }
        case ActionType.changeListOrGrid:
            return {
                ...state,
                childrenDisplayType: action.payload
            }
        case ActionType.removerAddedChild:
            const childId = action.payload;
            const child = state.attendance.find(child => child.id === childId);
            if (!child || !child.manuallyAdded) {
                return state;
            }
            return {
                ...state,
                attendance: state.attendance.filter(child => child.id !== childId)
            }
        case ActionType.loadStateFromUrl:
            return {
                ...state,
                ...action.payload
            }
        default:
            return state;
    }
}

