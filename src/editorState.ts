import { DEFAULT_DEV, type DevState } from './engine';

export interface StackItem {
  instanceId: string;
  effectId: string;
  enabled: boolean;
  blendMode: string;
  opacity: number;
  params: Record<string, any>;
}

export interface EditorState {
  stack: StackItem[];
  dev: DevState;
}

export type EditorAction =
  | { type: 'stack'; updater: (stack: StackItem[]) => StackItem[] }
  | { type: 'dev'; patch: Partial<DevState> }
  | { type: 'replace'; state: EditorState };

export const createEmptyEditorState = (): EditorState => ({
  stack: [],
  dev: { ...DEFAULT_DEV },
});

export const initialEditorState: EditorState = createEmptyEditorState();

const MAX_HISTORY = 50;
const MERGE_WINDOW_MS = 600;

export interface HistoryState {
  past: EditorState[];
  present: EditorState;
  future: EditorState[];
  merge?: { key: string; time: number };
}

export type EditorHistoryAction =
  | { type: 'stack'; updater: (stack: StackItem[]) => StackItem[]; mergeKey?: string }
  | { type: 'dev'; patch: Partial<DevState>; mergeKey?: string }
  | { type: 'replace'; state: EditorState; mergeKey?: string }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; state: EditorState };

export const initialHistoryState: HistoryState = {
  past: [],
  present: initialEditorState,
  future: [],
};

export function historyReducer(state: HistoryState, action: EditorHistoryAction): HistoryState {
  switch (action.type) {
    case 'undo': {
      if (state.past.length === 0) return state;
      const present = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present,
        future: [state.present, ...state.future],
        merge: undefined,
      };
    }
    case 'redo': {
      if (state.future.length === 0) return state;
      const present = state.future[0];
      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present,
        future: state.future.slice(1),
        merge: undefined,
      };
    }
    case 'reset':
      return { past: [], present: action.state, future: [], merge: undefined };
    default: {
      const present = editorReducer(state.present, action);
      if (present === state.present) return state;

      const now = Date.now();
      const canMerge =
        !!action.mergeKey &&
        !!state.merge &&
        state.merge.key === action.mergeKey &&
        now - state.merge.time < MERGE_WINDOW_MS;

      if (canMerge) {
        return { ...state, present, merge: { key: action.mergeKey!, time: now } };
      }

      return {
        past: [...state.past, state.present].slice(-MAX_HISTORY),
        present,
        future: [],
        merge: action.mergeKey ? { key: action.mergeKey, time: now } : undefined,
      };
    }
  }
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'stack': {
      const stack = action.updater(state.stack);
      return stack === state.stack ? state : { ...state, stack };
    }
    case 'dev':
      return { ...state, dev: { ...state.dev, ...action.patch } };
    case 'replace':
      return action.state;
    default:
      return state;
  }
}
