/** 面相视觉分析接口回归：/api/face/status 与 /api/face/analyze */
import assert from 'node:assert/strict';
import { buildApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import type { VisionAnalyzeInput, VisionAnalyzeOutput, VisionClient } from '../../src/face/vision-client';
import { MemoryRepo } from '../../src/repo/memory';
import { createLlm } from '../../src/services/llm';
import { makeTestApp } from '../helpers';

// 1x1 透明 PNG
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const TINY_JPEG_DATA_URL = `data:image/jpeg;base64,${TINY_PNG_B64}`;

// ── 1. 默认 mock 模式（未配置视觉大模型 API）──
{
  const baseConfig = loadConfig({} as NodeJS.ProcessEnv);
  const { app } = makeTestApp({
    vision: {
      ...baseConfig.vision,
      mode: 'mock',
      apiKey: undefined,
    },
  });

  const statusRes = await app.inject({ method: 'GET', url: '/api/face/status' });
  assert.equal(statusRes.statusCode, 200);
  const statusBody = statusRes.json();
  assert.equal(statusBody.ready, true);
  assert.equal(statusBody.mode, 'mock');
  assert.equal(statusBody.model, 'mock');
  assert.ok(Array.isArray(statusBody.supportedMimeTypes));

  // 上传入口
  const uploadRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: {
      imageBase64: TINY_JPEG_DATA_URL,
      captureMethod: 'upload',
      question: '近期工作表达与沟通节奏',
    },
  });
  assert.equal(uploadRes.statusCode, 200, uploadRes.body);
  const uploadBody = uploadRes.json();
  assert.equal(uploadBody.captureMethod, 'upload');
  assert.equal(uploadBody.fallback, true);
  assert.equal(uploadBody.fallbackReason, 'VISION_NOT_CONFIGURED');
  assert.equal(uploadBody.safety.imageStored, false);
  assert.equal(uploadBody.imageMeta.mimeType, 'image/jpeg');
  assert.equal(uploadBody.result.fiveOfficers.length, 5);
  assert.ok(uploadBody.result.threeStops.upper.observation);

  // 实时取景抓拍入口（传纯 base64 + mimeType）
  const camRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: {
      imageBase64: TINY_PNG_B64,
      mimeType: 'image/png',
      captureMethod: 'camera',
    },
  });
  assert.equal(camRes.statusCode, 200, camRes.body);
  const camBody = camRes.json();
  assert.equal(camBody.captureMethod, 'camera');
  assert.equal(camBody.imageMeta.mimeType, 'image/png');
  assert.equal(camBody.safety.imageStored, false);
}

// ── 2. 参数与大小校验（400）──
{
  const baseConfig = loadConfig({} as NodeJS.ProcessEnv);
  const { app } = makeTestApp({
    vision: {
      ...baseConfig.vision,
      mode: 'mock',
      maxImageBytes: 16,
    },
  });

  // 超出体积限制
  const largeRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: {
      imageBase64: TINY_PNG_B64,
      mimeType: 'image/png',
      captureMethod: 'upload',
    },
  });
  assert.equal(largeRes.statusCode, 400);
  assert.equal(largeRes.json().error.code, 'IMAGE_TOO_LARGE');

  // 不支持的图片格式
  const badMimeRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: {
      imageBase64: `data:image/gif;base64,${TINY_PNG_B64}`,
      captureMethod: 'upload',
    },
  });
  assert.equal(badMimeRes.statusCode, 400);
  assert.equal(badMimeRes.json().error.code, 'UNSUPPORTED_IMAGE_TYPE');
}

// ── 3. 真实视觉模型客户端契约 + 合规词过滤 + 异常降级 ──
{
  let mode: 'valid' | 'invalidFace' | 'throwErr' = 'valid';
  let capturedInput: VisionAnalyzeInput | undefined;

  const stubVision: VisionClient = {
    mode: 'openai',
    model: 'stub-vision-v1',
    isConfigured: () => true,
    async analyzeFaceImage(input: VisionAnalyzeInput): Promise<VisionAnalyzeOutput> {
      capturedInput = input;
      if (mode === 'throwErr') {
        throw new Error('upstream timeout');
      }
      if (mode === 'invalidFace') {
        return {
          model: 'stub-vision-v1',
          rawText: JSON.stringify({
            isValidFace: false,
            qualityNote: '照片逆光过暗，面部轮廓无法清晰辨认，请正对光源重拍。',
            overallImpression: '未能识别到清晰正面人脸。',
          }),
        };
      }
      return {
        model: 'stub-vision-v1',
        rawText: [
          '```json',
          JSON.stringify({
            isValidFace: true,
            qualityNote: '正面光线均匀，五官轮廓清晰。',
            overallImpression: '神态温和，必定具备极强执行力，并非疾病诊断表现。',
            threeStops: {
              upper: { label: '上停（天庭/额相）', scoreLabel: '开阔舒展', observation: '额部饱满无明显紧锁。' },
              middle: { label: '中停（眉眼鼻颧）', scoreLabel: '神气稳定', observation: '目光平和，鼻梁端直。' },
              lower: { label: '下停（口唇人中下颌）', scoreLabel: '厚重收敛', observation: '下颌轮廓稳重。' },
            },
            fiveOfficers: [
              { name: '耳（采听官）', trait: '双耳可见度一般', interpretation: '宜保持开放倾听' },
              { name: '眉（保寿官）', trait: '眉形顺畅', interpretation: '思虑有度' },
              { name: '眼（监察官）', trait: '眼神定静', interpretation: '专注力较强' },
              { name: '鼻（审辨官）', trait: '山根平顺', interpretation: '行事有主张' },
              { name: '口（出纳官）', trait: '唇线自然', interpretation: '表达讲究分寸' },
            ],
            highlights: ['三停比例匀称', '目光专注沉稳'],
            suggestions: ['保持规律作息，重要沟通前先列出三点提纲'],
          }),
          '```',
        ].join('\n'),
      };
    },
  };

  const config = loadConfig({} as NodeJS.ProcessEnv);
  const app = buildApp({
    config: {
      ...config,
      vision: { ...config.vision, mode: 'openai', apiKey: 'sk-test', model: 'stub-vision-v1' },
    },
    repo: new MemoryRepo(),
    llm: createLlm(config.llm),
    vision: stubVision,
  });

  const statusRes = await app.inject({ method: 'GET', url: '/api/face/status' });
  assert.equal(statusRes.json().mode, 'openai');
  assert.equal(statusRes.json().model, 'stub-vision-v1');

  // 正常识别 + 敏感词过滤
  mode = 'valid';
  const okRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: { imageBase64: TINY_JPEG_DATA_URL, captureMethod: 'camera', question: '最近状态' },
  });
  assert.equal(okRes.statusCode, 200);
  const okBody = okRes.json();
  assert.equal(okBody.fallback, false);
  assert.equal(okBody.model, 'stub-vision-v1');
  assert.equal(okBody.result.isValidFace, true);
  assert.ok(!okBody.result.overallImpression.includes('必定'), '应过滤绝对化词语');
  assert.ok(!okBody.result.overallImpression.includes('疾病'), '应过滤医疗诊断词语');
  assert.ok(okBody.safety.warnings.length >= 2);
  assert.ok(capturedInput && capturedInput.dataUrl.startsWith('data:image/jpeg;base64,'));

  // 非清晰正面人脸判定
  mode = 'invalidFace';
  const invalidFaceRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: { imageBase64: TINY_JPEG_DATA_URL, captureMethod: 'upload' },
  });
  assert.equal(invalidFaceRes.statusCode, 200);
  assert.equal(invalidFaceRes.json().result.isValidFace, false);

  // 上游异常时平滑回退 mock，不让前端崩掉
  mode = 'throwErr';
  const errRes = await app.inject({
    method: 'POST',
    url: '/api/face/analyze',
    payload: { imageBase64: TINY_JPEG_DATA_URL, captureMethod: 'upload' },
  });
  assert.equal(errRes.statusCode, 200);
  assert.equal(errRes.json().fallback, true);
  assert.match(errRes.json().fallbackReason, /upstream timeout/);
}

console.log('[face.test.ts] ok');
