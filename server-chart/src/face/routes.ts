import type { FastifyInstance } from 'fastify';
import type { AppConfig } from '../config';
import { analyzeFace, getFaceVisionStatus, SUPPORTED_FACE_MIME_TYPES } from './service';
import type { FaceAnalyzeRequest } from './types';
import { createVisionClient, type VisionClient } from './vision-client';

const analyzeBodySchema = {
  type: 'object',
  required: ['imageBase64', 'captureMethod'],
  additionalProperties: false,
  properties: {
    imageBase64: { type: 'string', minLength: 1, maxLength: 6 * 1024 * 1024 },
    mimeType: { type: 'string', enum: [...SUPPORTED_FACE_MIME_TYPES] },
    captureMethod: { type: 'string', enum: ['upload', 'camera'] },
    question: { type: 'string', maxLength: 200 },
    genderHint: { type: 'string', enum: ['male', 'female', 'unspecified'] },
  },
} as const;

export interface FaceRoutesDeps {
  config: AppConfig;
  vision?: VisionClient;
}

export function faceRoutes(app: FastifyInstance, deps: FaceRoutesDeps): void {
  const vision = deps.vision ?? createVisionClient(deps.config.vision);

  app.get('/api/face/status', async () => {
    return getFaceVisionStatus(deps.config.vision, vision);
  });

  app.post<{ Body: FaceAnalyzeRequest }>(
    '/api/face/analyze',
    {
      bodyLimit: Math.max(deps.config.bodyLimit, 6 * 1024 * 1024),
      schema: { body: analyzeBodySchema },
    },
    async (req) => {
      return analyzeFace(req.body, {
        visionConfig: deps.config.vision,
        vision,
      });
    },
  );
}
