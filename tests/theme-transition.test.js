import test from 'node:test';
import assert from 'node:assert/strict';
import { startThemeTransition } from '../src/lib/theme-transition.js';

test('在没有 DOM 的环境调用主题过渡不会报错', () => {
  assert.doesNotThrow(() => startThemeTransition());
});
