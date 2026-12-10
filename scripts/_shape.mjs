// @level kernel
// Roadkeeper — what the format checks share about a parsed JSON value's shape: a plain object, a non-blank text under
// a cap, an object holding exactly its fields, and a path's cap.

export const PATH_CAP = 260; // characters of a file's path: Windows' classic path length

// Whether `value` is an object, not null and not a list.
export const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// Whether `value` is a text holding more than blanks, at most `cap` characters.
export const isText = (value, cap) => typeof value === "string" && value.trim().length > 0 && value.length <= cap;

// Whether `value` is a plain object holding exactly the fields `fields`, plus those of `optional` it has.
export function hasFields(value, fields, optional = []) {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value).filter((k) => !optional.includes(k));
  return keys.length === fields.length && fields.every((f) => Object.hasOwn(value, f));
}
