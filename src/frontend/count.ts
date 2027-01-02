// 2027-01-02: one place that counts in words: "1 record", "2 records", "1,204 records". Use it in place of `${n} records`.
// Tested in tests/namecase.test.mts.
export const counted = (n: number | string, one: string, more = `${one}s`): string => `${Number(n || 0).toLocaleString("en-US")} ${Number(n) === 1 ? one : more}`;
