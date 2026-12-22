import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME_CONFIG,
  DARK_NEUMORPHISM_VARS,
  LIGHT_NEUMORPHISM_VARS,
  formatCssVariablesExport,
  resolveThemeCssVariables,
} from '../dist/theme/tokens.js';

describe('@dfbridge/ui Theme Token System', () => {
  it('defaults to Neumorphism Light with Manrope 14px and 18px radius', () => {
    assert.equal(DEFAULT_THEME_CONFIG.mode, 'light');
    assert.equal(DEFAULT_THEME_CONFIG.style, 'neumorphism');
    assert.equal(DEFAULT_THEME_CONFIG.font, 'manrope');
    assert.equal(DEFAULT_THEME_CONFIG.fontSize, 14);
    assert.equal(DEFAULT_THEME_CONFIG.borderRadius, 18);
    assert.equal(DEFAULT_THEME_CONFIG.sidebarStyle, 'floating');
  });

  it('preserves exact Dark Neumorphism tokens and Light surface tokens', () => {
    const dark = resolveThemeCssVariables({ ...DEFAULT_THEME_CONFIG, mode: 'dark' });
    assert.equal(dark['--ft-canvas'], '#1B212E');
    assert.equal(dark['--ft-surface'], '#1B212E');
    assert.equal(dark['--ft-primary'], '#334155');
    assert.equal(dark['--ft-secondary'], '#D97706');
    assert.equal(dark['--ft-accent'], '#0D9488');
    assert.equal(dark['--ft-card-shadow'], DARK_NEUMORPHISM_VARS['--ft-card-shadow']);

    const light = resolveThemeCssVariables(DEFAULT_THEME_CONFIG);
    assert.equal(light['--ft-canvas'], LIGHT_NEUMORPHISM_VARS['--ft-canvas']);
    assert.equal(light['--ft-text'], '#0F172A');

    const css = formatCssVariablesExport({ ...DEFAULT_THEME_CONFIG, mode: 'dark' });
    assert.ok(css.includes(':root[data-theme="dark"]'));
    assert.ok(css.includes('--ft-canvas: #1B212E;'));
  });
});
