import {requireNativeComponent, type NativeSyntheticEvent, type ViewProps} from 'react-native';

export type InkPadStroke = {points: Array<{x: number; y: number}>};
export type InkPadChange = {
  strokes: InkPadStroke[];
  isDrawing: boolean;
  width: number;
  height: number;
};
export type PrettyInkPadProps = ViewProps & {
  initialStrokes?: InkPadStroke[];
  clearToken?: number;
  enabled?: boolean;
  inkColor?: string;
  onStrokesChange?: (event: NativeSyntheticEvent<InkPadChange>) => void;
};

/** Android owns rendering and pen capture; React only receives retained samples. */
export const PrettyInkPad = requireNativeComponent<PrettyInkPadProps>('SmartyNoteInkView');
