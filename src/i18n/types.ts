import type { Dict } from './locales/en';
/** A locale has every English key; plural forms beyond one/other (two, few, many, zero) are extra keys. */
export type Locale = Dict & Partial<Record<`n_${string}`, string>>;
