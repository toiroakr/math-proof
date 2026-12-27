import type { ComputedRef, InjectionKey, Ref } from 'vue';
import type { Slot, Status } from '../core/proof';

export interface Play {
  sel: Ref<Slot | null>;
  status: ComputedRef<Status>;
  select(id: number, part: Slot['part']): void;
  look(st: string | null): void;
  remove(): void;
}

export const PLAY: InjectionKey<Play> = Symbol('play');
