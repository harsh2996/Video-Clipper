
export interface Clip {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
}

export enum ClipStyle {
  FUNNY = 'Funny',
  ACTION = 'Action',
  DRAMATIC = 'Dramatic',
  AESTHETIC = 'Aesthetic',
}

export enum AppView {
  VIDEO_UPLOAD = 'VIDEO_UPLOAD',
  CLIP_GENERATOR = 'CLIP_GENERATOR',
  CLIP_RESULTS = 'CLIP_RESULTS',
  AUDIO_TRANSCRIBER = 'AUDIO_TRANSCRIBER',
  SAVED_CLIPS = 'SAVED_CLIPS',
}