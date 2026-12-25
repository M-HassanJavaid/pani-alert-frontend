/** Puts the API's per-field messages next to the matching inputs. Returns true if any matched. */
export function applyFieldErrors(error, setError, names) {
  const fields = error?.details?.fields ?? {};
  const matched = names.filter((n) => fields[n]);
  matched.forEach((n, i) => setError(n, { message: fields[n] }, { shouldFocus: i === 0 }));
  return matched.length > 0;
}

/** For numeric inputs: empty stays undefined so the schema can say "Enter ...". */
export const toNumber = (v) =>
  v === '' || v == null ? undefined : Number(String(v).replace(/,/g, ''));
