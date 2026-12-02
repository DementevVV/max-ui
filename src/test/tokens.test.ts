import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC_DIR = join(__dirname, '..');

const collectScssFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => {
    const path = join(dir, entry.name);

    if (entry.isDirectory()) return collectScssFiles(path);

    return entry.name.endsWith('.scss') ? [path] : [];
  });

// Комментарии вырезаем, чтобы примеры в них не считались использованием
const stripComments = (source: string): string => source
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:])\/\/.*$/gm, '$1');

const files = collectScssFiles(SRC_DIR).map((path) => ({
  path: relative(SRC_DIR, path),
  source: stripComments(readFileSync(path, 'utf8'))
}));

const defined = new Set(
  files.flatMap(({ source }) => [...source.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((match) => match[1]))
);

// --MaxUi-* — внутренние переменные компонентов: часть из них собирается
// интерполяцией в билдерах или задаётся из TS через style
const isInternal = (name: string): boolean => name.startsWith('--MaxUi-');

describe('CSS-переменные', () => {
  it('каждая var(--…) в стилях объявлена в токенах или в самом компоненте', () => {
    const undefinedUsages = files.flatMap(({ path, source }) =>
      [...source.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)]
        .map((match) => match[1])
        .filter((name) => !isInternal(name) && !defined.has(name))
        .map((name) => `${path}: ${name}`)
    );

    expect([...new Set(undefinedUsages)]).toEqual([]);
  });
});
