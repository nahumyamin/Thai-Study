// Counts come from the data files at build time (scripts/contentCountsPlugin.mjs).
import counts from 'virtual:content-counts';

export const COUNTS = counts;
export const fmt = (n) => Number(n).toLocaleString('en-US');
