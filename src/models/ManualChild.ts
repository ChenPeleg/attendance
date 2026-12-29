import {RangedId} from './RangedId.ts';

/** A child added by hand, as it travels in a shared link. */
export type ManualChild = { id: RangedId; name: string; manuallyAdded: true };
