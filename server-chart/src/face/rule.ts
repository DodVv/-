import type { FaceAnalyzePayload, FaceCaptureMethod } from './types';

export const FACE_DISCLAIMER =
  '面相分析仅作传统相学文化科普与个人仪态气色自我观察参考，不构成医疗诊断、招聘录用、投资或人生重大决策依据；原始影像仅用于本次即时推理，不在服务端落盘保存。';

export function buildMockFacePayload(opts: {
  captureMethod: FaceCaptureMethod;
  question?: string;
}): FaceAnalyzePayload {
  const sourceLabel = opts.captureMethod === 'camera' ? '实时取景抓拍帧' : '正面上传人像';
  const focusNote = opts.question?.trim()
    ? `结合你关注的「${opts.question.trim()}」，建议重点留意沟通节奏与近期休息状态。`
    : '当前结果由本地占位框架生成，接入视觉大模型 API 后将依据真实面部特征输出定制解读。';

  return {
    isValidFace: true,
    qualityNote: `当前处于视觉模型离线占位模式（来源：${sourceLabel}），尚未启用真实图像像素推理。`,
    overallImpression: `框架联调占位解读：整体神态以平和沉稳为基调，适合作为前后端通道及后续「实事问策」联动测试样本。${focusNote}`,
    threeStops: {
      upper: {
        label: '上停（天庭/额相）',
        scoreLabel: '架构占位 · 待实测',
        observation: '接入真实视觉模型后，将根据额部开阔度、眉宇舒展度与光线清晰度生成客观描述。',
      },
      middle: {
        label: '中停（眉眼鼻颧）',
        scoreLabel: '架构占位 · 待实测',
        observation: '将综合眉形走向、目光聚焦感、鼻梁与颧部立体比例呈现传统相学文化观察。',
      },
      lower: {
        label: '下停（口唇人中下颌）',
        scoreLabel: '架构占位 · 待实测',
        observation: '将观察口唇轮廓、下颌收束线条与面部下半区整体承托感，避免主观臆断。',
      },
    },
    fiveOfficers: [
      {
        name: '耳（采听官）',
        trait: '占位样本：双耳轮廓可见度待视觉模型核验',
        interpretation: '传统相学重耳廓分明与倾听定力，若正面照双耳被长发遮挡，真实模型会如实标注可见局限。',
      },
      {
        name: '眉（保寿官）',
        trait: '占位样本：眉宇间距与走势待实测',
        interpretation: '常用于观察情绪张弛与思虑习惯，重在眉心舒展不紧蹙。',
      },
      {
        name: '眼（监察官）',
        trait: '占位样本：眼神聚散与神采待实测',
        interpretation: '面相向来以「眼神藏神、平视从容」为贵，亦直观反映当下精力充沛程度。',
      },
      {
        name: '鼻（审辨官）',
        trait: '占位样本：准头与鼻翼比例待实测',
        interpretation: '在传统文化意象中象征主见、执行尺度与资源统筹意识。',
      },
      {
        name: '口（出纳官）',
        trait: '占位样本：唇角神态与闭合感待实测',
        interpretation: '关联日常言语分寸、表达节奏与待人接物的亲和力。',
      },
    ],
    highlights: [
      '当前为 mock 占位结果：前后端接口与结构化渲染链路已就绪。',
      '真实视觉模型接入后，若画面过暗、遮挡或侧脸偏大，会自动提示重拍而非硬编结论。',
      '支持将提取到的面相观察摘要一键带入右掌「实事问策」，结合现实处境给出行动建议。',
    ],
    suggestions: [
      '配置 VISION_API_KEY 与 VISION_BASE_URL、VISION_MODEL 后，重启服务端即可切换为真实视觉大模型分析。',
      '正式采图时建议正对自然光、摘除反光眼镜并保持平视镜头，可显著提升分析细腻度。',
    ],
  };
}
