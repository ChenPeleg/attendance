import {AbstractBaseService} from './provider/AbstractBaseService.ts';
import {DataShareService} from './DataShare.service.ts';
import {ServicesResolver} from './provider/ServiceResolverClass.ts';
import {Txt} from '../translations/translations.ts';
import {StoreService} from './Store.service.ts';
import {ActionType} from '../models/AppAction.ts';
import {AttendanceStoreShare} from '../models/AttendanceStore.ts';
import {SearchParamsService} from './SearchParams.service.ts';

export class ShareUrlService extends AbstractBaseService {
    constructor(provider: ServicesResolver) {
        super(provider);
    }

    async shareStateUrl(): Promise<void> {
        const state = this.servicesResolver.getService(StoreService).store.getState();
        const dataShareService = this.servicesResolver.getService(DataShareService);
        let url: string;
        try {
            url = dataShareService.getShareUrl(state);
        } catch (e) {
            console.error('Failed to build the share link', e);
            alert(Txt.shareFailed);
            return;
        }

        if (navigator.share) {
            try {
                await navigator.share({
                    title: Txt.shareList,
                    text: 'Attendance Data',
                    url: url
                });
            } catch (error) {
                console.error('Error sharing:', error);
                await this.copyUrl(url);
            }
        } else if (!await this.copyUrl(url)) {
            alert(Txt.shareFailed);
        }
    }

    private async copyUrl(url: string): Promise<boolean> {
        try {
            await navigator.clipboard.writeText(url);
            alert(Txt.copyContent);
            return true;
        } catch (err) {
            console.error('Failed to copy: ', err);
            return false;
        }
    }

    public getSharedDataFromUrl(): AttendanceStoreShare | null {
        const dataShareService = this.servicesResolver.getService(DataShareService);
        return dataShareService.getStoreFromUrl();
    }

    public loadSharedData(sharedState: AttendanceStoreShare) {
        const storeService = this.servicesResolver.getService(StoreService);
        storeService.store.dispatch({
            type: ActionType.loadStateFromUrl,
            payload: sharedState
        });

        const searchParamsService = this.servicesResolver.getService(SearchParamsService);
        searchParamsService.patchParams({
            [SearchParamsService.DATA_QUERY_PARAM]: null,
            [SearchParamsService.TIME_QUERY_PARAM]: null,
            [SearchParamsService.MANUAL_CHILDREN_QUERY_PARAM]: null
        }, true);
    }
}
