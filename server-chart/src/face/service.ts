import { randomUUID } from 'node:crypto';
import type { VisionConfig } from '../config';
import { BadRequestError } from '../errors';
import { buildFaceUserPrompt, FACE_SYSTEM_PROMPT } from './prompt';
import { buildMockFacePayload, FACE_DISCLAIMER } from './rule';
import type {
  FaceAnalyzeRequest,
  FaceAnalyzeResponse,
  FaceMimeType,
  FaceVisionStatus,
} from './types';
import { parseAndValidateVisionJson } from './validate';
import type { VisionClient } from './vision-client';

export const SUPPORTED_FACE_MIME_TYPES: readonly FaceMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const DATA_URL_RE = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i;
const RAW_BASE64_RE = /^[A-Za-z0-9+/=\s]+$/;

interface DecodedImage {
  mimeType: FaceMimeType;
  bytes: number;
  dataUrl: string;
}

function isSupportedMime(mime: string): mime is FaceMimeType {
  return (SUPPORTED_FACE_MIME_TYPES as readonly string[]).includes(mime);
}

export function decodeFaceImage(
  imageBase64: string,
  declaredMime: FaceMimeType | undefined,
  maxImageBytes: number,
): DecodedImage {
  const raw = imageBase64.trim();
  if (!raw) {
    throw new BadRequestError('INVALID_IMAGE', '请先上传正面照片或抓拍一帧图像');
  }

  let mime: string = declaredMime ?? 'image/jpeg';
  let b64Body = raw;

  const dataUrlMatch = DATA_URL_RE.exec(raw);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1].toLowerCase();
    b64Body = dataUrlMatch[2];
  } else if (raw.startsWith('data:')) {
    throw new BadRequestError('INVALID_IMAGE_FORMAT', '仅支持 base64 编码的 JPEG / PNG / WEBP 图片');
  }

  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  if (!isSupportedMime(normalizedMime)) {
    throw new BadRequestError(
      'UNSUPPORTED_IMAGE_TYPE',
      `不支持的图片格式 ${mime}，请使用 JPEG、PNG 或 WEBP`,
    );
  }

  const compactB64 = b64Body.replace(/\s+/g, '');
  if (!compactB64 || compactB64.length % 4 === 1 || !RAW_BASE64_RE.test(compactB64)) {
    throw new BadRequestError('INVALID_BASE64', '图片 base64 编码格式无效');
  }

  const buf = Buffer.from(compactB64, 'base64');
  if (buf.byteLength === 0) {
    throw new BadRequestError('EMPTY_IMAGE', '图片内容为空');
  }
  if (buf.byteLength > maxImageBytes) {
    throw new BadRequestError(
      'IMAGE_TOO_LARGE',
      `图片体积 ${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB 超过上限 ${(maxImageBytes / (1024 * 1024)).toFixed(2)} MB，请压缩后重试`,
    );
  }

  return {
    mimeType: normalizedMime,
    bytes: buf.byteLength,
    dataUrl: `data:${normalizedMime};base64,${compactB64}`,
  };
}

export function getFaceVisionStatus(visionConfig: VisionConfig, vision: VisionClient): FaceVisionStatus {
  const configured = vision.isConfigured();
  return {
    ready: true,
    mode: configured ? 'openai' : 'mock',
    model: configured ? vision.model : 'mock',
    maxImageBytes: visionConfig.maxImageBytes,
    supportedMimeTypes: SUPPORTED_FACE_MIME_TYPES,
  };
}

export async function analyzeFace(
  req: FaceAnalyzeRequest,
  deps: { visionConfig: VisionConfig; vision: VisionClient },
): Promise<FaceAnalyzeResponse> {
  const decoded = decodeFaceImage(req.imageBase64, req.mimeType, deps.visionConfig.maxImageBytes);
  const analysisId = randomUUID();
  const analyzedAt = new Date().toISOString();

  if (!deps.vision.isConfigured()) {
    return {
      analysisId,
      captureMethod: req.captureMethod,
      model: 'mock',
      fallback: true,
      fallbackReason: 'VISION_NOT_CONFIGURED',
      analyzedAt,
      imageMeta: { mimeType: decoded.mimeType, bytes: decoded.bytes },
      result: buildMockFacePayload({
        captureMethod: req.captureMethod,
        question: req.question,
      }),
      safety: {
        imageStored: false,
        disclaimer: FACE_DISCLAIMER,
        warnings: ['当前为视觉大模型占位模式，尚未连接真实图像分析 API'],
      },
    };
  }

  const userPrompt = buildFaceUserPrompt({
    captureMethod: req.captureMethod,
    question: req.question,
    genderHint: req.genderHint,
  });

  try {
    const out = await deps.vision.analyzeFaceImage({
      dataUrl: decoded.dataUrl,
      systemPrompt: FACE_SYSTEM_PROMPT,
      userPrompt,
    });
    const validated = parseAndValidateVisionJson(out.rawText);

    return {
      analysisId,
      captureMethod: req.captureMethod,
      model: out.model,
      fallback: false,
      analyzedAt,
      imageMeta: { mimeType: decoded.mimeType, bytes: decoded.bytes },
      result: validated.payload,
      safety: {
        imageStored: false,
        disclaimer: FACE_DISCLAIMER,
        warnings: validated.warnings,
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : '视觉模型调用异常';
    return {
      analysisId,
      captureMethod: req.captureMethod,
      model: deps.vision.model,
      fallback: true,
      fallbackReason: reason,
      analyzedAt,
      imageMeta: { mimeType: decoded.mimeType, bytes: decoded.bytes },
      result: buildMockFacePayload({
        captureMethod: req.captureMethod,
        question: req.question,
      }),
      safety: {
        imageStored: false,
        disclaimer: FACE_DISCLAIMER,
        warnings: [`视觉推理降级为占位模式：${reason}`],
      },
    };
  }
}
