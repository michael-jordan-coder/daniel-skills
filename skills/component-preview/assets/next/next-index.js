// Copy to previews/next-index.js.
// For Next only: each preview's `source`, for the index. require.context works on every Turbopack
// and webpack version (import.meta.glob came to Turbopack only in Next 16.3, and ignores ?raw on a
// .jsx file anyway), so `source` is read as the export it is. The route (app/previews/Previews.jsx)
// imports this.
const context = require.context("./", false, /\.preview\.[jt]sx$/);
export const sources = Object.fromEntries(context.keys().filter((k) => k.startsWith("./")).map((k) => [k, context(k).source]));
