import { createHash } from 'crypto';

//
// A blocker's "Permanent ID" for CSV exports: the same value for the same
// blocker in every scan, unlike `short_id`, which is new each time a scan
// stores its blockers.
//
// "The same blocker" means the same rule(s) failing on the same code
// (content_hash_id: the normalized HTML, as used to carry ignores forward)
// on the same URL. If any of those change, it's a different blocker and gets
// a different ID.
//
// Identical rows (the same code failing the same rule twice on one page) get
// "-2", "-3", ... so every row's ID is unique. Within such a group, rows are
// numbered in order of their raw code, then their position in the export.
//

export interface PermanentIdSource {
    url: string;
    content_hash_id: string;
    /** Rule ids (messages.category) of the row's messages */
    categories: string[];
    /** Raw code, used only to number identical rows the same way each scan */
    content?: string | null;
}

export const permanentBlockerKey = ({ url, content_hash_id, categories }: PermanentIdSource) =>
    createHash('sha256')
        .update([url, content_hash_id, [...new Set(categories)].sort().join(',')].join('\n'))
        .digest('hex')
        .slice(0, 12)
        .toUpperCase();

/** One ID per row, in the rows' order */
export const permanentBlockerIds = (rows: PermanentIdSource[]): string[] => {
    const keys = rows.map(permanentBlockerKey);
    const groups = new Map<string, number[]>();
    keys.forEach((key, index) => groups.set(key, [...(groups.get(key) ?? []), index]));

    const ids = [...keys];
    for (const [key, indexes] of groups) {
        if (indexes.length < 2) continue;
        [...indexes]
            .sort((a, b) => {
                const x = rows[a].content ?? '', y = rows[b].content ?? '';
                return x < y ? -1 : x > y ? 1 : a - b;
            })
            .forEach((index, n) => { ids[index] = n === 0 ? key : `${key}-${n + 1}`; });
    }
    return ids;
};
