// Milestone-1 stand-in for the files normally produced by `npx convex dev`.
// `anyApi` keeps the scaffold type-checking before a Convex deployment exists.
// Running `npx convex dev` in milestone 2 replaces this with a fully typed API.
import { anyApi } from "convex/server";

export const api = anyApi;
export const internal = anyApi;
export const components = {};
