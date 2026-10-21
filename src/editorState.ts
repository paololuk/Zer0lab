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

export const initialEditorState: EditorState = {
  stack: [],
  dev: { ...DEFAULT_DEV },
};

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
