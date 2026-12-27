import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Minimal parser for the flat cron.yaml structure used in this repo:
// a top-level `cron:` list of entries with description/url/schedule and
// an optional timezone. Avoids adding a YAML dependency just for tests.
function parseCronYaml(text) {
    const entries = [];
    let current = null;
    for (const line of text.split('\n')) {
        const entryStart = line.match(/^- description:\s*(.+)$/);
        if (entryStart) {
            current = { description: entryStart[1].trim() };
            entries.push(current);
            continue;
        }
        const field = line.match(/^\s+(url|schedule|timezone):\s*(.+)$/);
        if (field && current) {
            current[field[1]] = field[2].trim();
        }
    }
    return entries;
}

const cronYaml = readFileSync(new URL('../../cron.yaml', import.meta.url), 'utf8');
const entries = parseCronYaml(cronYaml);
const dailyEmailEntries = entries
    .map((entry) => {
        const match = entry.url?.match(/^\/dailyemail\/(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
        return match
            ? { ...entry, year: Number(match[1]), startMonth: Number(match[2]), endMonth: Number(match[3]) }
            : null;
    })
    .filter(Boolean);

describe('cron.yaml', () => {
    it('parses into entries that each have a description, url, and schedule', () => {
        expect(entries.length).toBeGreaterThan(0);
        for (const entry of entries) {
            expect(entry.description, JSON.stringify(entry)).toBeTruthy();
            expect(entry.url, JSON.stringify(entry)).toMatch(/^\//);
            expect(entry.schedule, JSON.stringify(entry)).toBeTruthy();
        }
    });

    it('has no duplicate urls', () => {
        const urls = entries.map((entry) => entry.url);
        expect(new Set(urls).size).toBe(urls.length);
    });

    it('daily APOD entries have valid month ranges, times, and timezone', () => {
        expect(dailyEmailEntries.length).toBeGreaterThan(0);
        for (const entry of dailyEmailEntries) {
            expect(entry.startMonth, entry.url).toBeGreaterThanOrEqual(1);
            expect(entry.endMonth, entry.url).toBeLessThanOrEqual(12);
            expect(entry.startMonth, entry.url).toBeLessThanOrEqual(entry.endMonth);
            expect(entry.schedule, entry.url).toMatch(/^every day ([01]\d|2[0-3]):[0-5]\d$/);
            expect(entry.timezone, entry.url).toBe('America/Chicago');
        }
    });

    it('covers every month exactly once for each year, through 2027', () => {
        const years = [...new Set(dailyEmailEntries.map((entry) => entry.year))].sort();
        expect(Math.max(...years)).toBe(2027);
        for (const year of years) {
            const months = dailyEmailEntries
                .filter((entry) => entry.year === year)
                .flatMap((entry) =>
                    Array.from(
                        { length: entry.endMonth - entry.startMonth + 1 },
                        (_, i) => entry.startMonth + i
                    )
                )
                .sort((a, b) => a - b);
            expect(months, `year ${year}`).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
        }
    });

    it('schedules the 2027 entries continuing the 2-minute stagger after 2026', () => {
        const entries2027 = dailyEmailEntries
            .filter((entry) => entry.year === 2027)
            .map((entry) => [entry.url, entry.schedule]);
        expect(entries2027).toEqual([
            ['/dailyemail/2027/1/3', 'every day 12:06'],
            ['/dailyemail/2027/4/7', 'every day 12:08'],
            ['/dailyemail/2027/8/10', 'every day 12:10'],
            ['/dailyemail/2027/11/12', 'every day 12:12'],
        ]);
    });
});
