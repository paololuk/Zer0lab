import { describe, it, expect } from 'vitest';
import { editorReducer, initialEditorState, type StackItem } from './editorState';

const layer: StackItem = {
  instanceId: 'a',
  effectId: 'recolor',
  enabled: true,
  blendMode: 'normal',
  opacity: 1,
  params: {},
};

describe('editorReducer', () => {
  it('aggiunge un layer senza mutare lo stato iniziale', () => {
    const next = editorReducer(initialEditorState, {
      type: 'stack',
      updater: (stack) => [layer, ...stack],
    });
    expect(next.stack).toHaveLength(1);
    expect(initialEditorState.stack).toHaveLength(0);
    expect(next.stack[0]).toBe(layer);
  });

  it('aggiorna i dev senza mutare lo stato precedente', () => {
    const next = editorReducer(initialEditorState, {
      type: 'dev',
      patch: { exposure: 10, curve: 's-curve' },
    });
    expect(next.dev.exposure).toBe(10);
    expect(next.dev.curve).toBe('s-curve');
    expect(initialEditorState.dev.exposure).toBe(0);
    expect(initialEditorState.dev.curve).toBe('linear');
  });

  it('sostituisce lo stato con replace', () => {
    const target = { stack: [layer], dev: { ...initialEditorState.dev, contrast: 5 } };
    expect(editorReducer(initialEditorState, { type: 'replace', state: target })).toBe(target);
  });
});
