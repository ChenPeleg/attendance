import {AbstractBaseService} from './provider/AbstractBaseService.ts';
import {AttendanceStore, AttendanceStoreShare} from '../models/AttendanceStore.ts';
import {ServicesResolver} from './provider/ServiceResolverClass.ts';
import {StateDecoderEncoderService} from './StateDecoderEncoder.service.ts';
import {SearchParamsService} from './SearchParams.service.ts';
import {ManualChild} from '../models/ManualChild.ts';
import {base64ToText, textToBase64} from '../utils/base64.ts';

export class DataShareService extends AbstractBaseService {
    constructor(provider: ServicesResolver) {
        super(provider);
    }

    public encodeChildrenData(state: AttendanceStoreShare, manualChildren: ManualChild[] = []): string {
        return this.servicesResolver.getService(StateDecoderEncoderService).encode(state, manualChildren);
    }

    public decodeChildrenData(encodedState: string, manualChildren: ManualChild[] = []): AttendanceStoreShare {
        return this.servicesResolver.getService(StateDecoderEncoderService).decode(encodedState, manualChildren);
    }

    /**
     * Builds a link that carries the current list.
     * @throws EncodingError if the list cannot be encoded
     */
    public getShareUrl(state: AttendanceStore): string {
        const shareableState: AttendanceStoreShare = {
            attendance: state.attendance,
            history: state.history,
            lastUpdated: state.lastUpdated
        };

        const manualChildren = state.attendance.filter(c => c.manuallyAdded).map((c): ManualChild => ({
            id: c.id,
            name: c.name,
            manuallyAdded: true
        }));

        const encodedState = this.encodeChildrenData(shareableState, manualChildren);
        const encodedTime = this.servicesResolver.getService(StateDecoderEncoderService).encodeTime(
            state.lastUpdated,
            state.history.map(h => h.timestamp)
        );

        const searchParamsService = this.servicesResolver.getService(SearchParamsService);
        const params = searchParamsService.getParams();
        params.set(SearchParamsService.DATA_QUERY_PARAM, encodedState);
        params.set(SearchParamsService.TIME_QUERY_PARAM, encodedTime);

        if (manualChildren.length > 0) {
            const encodedManual = textToBase64(JSON.stringify(manualChildren));
            params.set(SearchParamsService.MANUAL_CHILDREN_QUERY_PARAM, encodedManual);
        }

        return searchParamsService.constructUrl(params);
    }

    /**
     * Reads the shared list from the page's URL.
     * @returns The shared state, or null when the URL has none or it cannot be decoded (logged)
     */
    public getStoreFromUrl(): AttendanceStoreShare | null {
        try {
            const searchParamsService = this.servicesResolver.getService(SearchParamsService);
            const encodedState = searchParamsService.getParams().get(SearchParamsService.DATA_QUERY_PARAM);
            const encodedTime = searchParamsService.getParams().get(SearchParamsService.TIME_QUERY_PARAM);
            const encodedManual = searchParamsService.getParams().get(SearchParamsService.MANUAL_CHILDREN_QUERY_PARAM);

            let manualChildren: ManualChild[] = [];
            if (encodedManual) {
                try {
                    manualChildren = JSON.parse(base64ToText(encodedManual));
                } catch (e) {
                    console.error('Failed to parse manual children', e);
                }
            }

            let store: AttendanceStoreShare | null = null;
            if (encodedState) {
                store = this.decodeChildrenData(encodedState, manualChildren);
            }

            if (store && encodedTime) {
                 const timeData = this.servicesResolver.getService(StateDecoderEncoderService).decodeTime(encodedTime);
                 store.lastUpdated = timeData.current;
                 store.history = timeData.history.map(timestamp => ({
                     timestamp: timestamp,
                     attendance: []
                 }));
            }
            return store;
        } catch (e) {
            console.error('Failed to decode state', e);
            return null;
        }
    }
}
