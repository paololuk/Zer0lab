import { describe, it, expect } from 'vitest';
import {
  editorReducer,
  historyReducer,
  initialEditorState,
  initialHistoryState,
  createEmptyEditorState,
  type StackItem,
} from './editorState';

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

const addLayer = (id: string) => ({
  type: 'stack' as const,
  updater: (stack: StackItem[]) => [{ ...layer, instanceId: id }, ...stack],
});

describe('historyReducer', () => {
  it('fa undo e redo sugli stati', () => {
    let s = historyReducer(initialHistoryState, addLayer('a'));
    expect(s.present.stack).toHaveLength(1);
    s = historyReducer(s, addLayer('b'));
    expect(s.present.stack).toHaveLength(2);

    s = historyReducer(s, { type: 'undo' });
    expect(s.present.stack.map((x) => x.instanceId)).toEqual(['a']);
    s = historyReducer(s, { type: 'undo' });
    expect(s.present.stack).toHaveLength(0);

    s = historyReducer(s, { type: 'redo' });
    expect(s.present.stack).toHaveLength(1);
    s = historyReducer(s, { type: 'redo' });
    expect(s.present.stack).toHaveLength(2);
  });

  it('fonde le modifiche consecutive con la stessa mergeKey', () => {
    let s = historyReducer(initialHistoryState, {
      type: 'dev',
      patch: { exposure: 1 },
      mergeKey: 'dev:exposure',
    });
    expect(s.past).toHaveLength(1);

    s = historyReducer(s, {
      type: 'dev',
      patch: { exposure: 2 },
      mergeKey: 'dev:exposure',
    });
    expect(s.past).toHaveLength(1);
    expect(s.present.dev.exposure).toBe(2);

    s = historyReducer(s, { type: 'undo' });
    expect(s.present.dev.exposure).toBe(0);
  });

  it('reset azzera passato e futuro', () => {
    let s = historyReducer(initialHistoryState, addLayer('a'));
    s = historyReducer(s, { type: 'reset', state: createEmptyEditorState() });
    expect(s.past).toHaveLength(0);
    expect(s.future).toHaveLength(0);
    expect(s.present.stack).toHaveLength(0);
  });
});
