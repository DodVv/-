export type FaceCaptureMethod = 'upload' | 'camera';

export type FaceMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export type FaceGenderHint = 'male' | 'female' | 'unspecified';

export interface FaceAnalyzeRequest {
  /** Base64 图像内容（支持纯 base64 或 data:image/...;base64,...） */
  imageBase64: string;
  mimeType?: FaceMimeType;
  captureMethod: FaceCaptureMethod;
  /** 可选关注点或想结合问策的方向 */
  question?: string;
  genderHint?: FaceGenderHint;
}

export interface FaceSectionObservation {
  label: string;
  scoreLabel: string;
  observation: string;
}

export interface FaceOfficerObservation {
  name: string;
  trait: string;
  interpretation: string;
}

export interface FaceAnalyzePayload {
  isValidFace: boolean;
  qualityNote: string;
  overallImpression: string;
  threeStops: {
    upper: FaceSectionObservation;
    middle: FaceSectionObservation;
    lower: FaceSectionObservation;
  };
  fiveOfficers: FaceOfficerObservation[];
  highlights: string[];
  suggestions: string[];
}

export interface FaceAnalyzeResponse {
  analysisId: string;
  captureMethod: FaceCaptureMethod;
  model: string;
  fallback: boolean;
  fallbackReason?: string;
  analyzedAt: string;
  imageMeta: {
    mimeType: FaceMimeType;
    bytes: number;
  };
  result: FaceAnalyzePayload;
  safety: {
    imageStored: false;
    disclaimer: string;
    warnings: string[];
  };
}

export interface FaceVisionStatus {
  ready: boolean;
  mode: 'mock' | 'openai';
  model: string;
  maxImageBytes: number;
  supportedMimeTypes: readonly FaceMimeType[];
}
