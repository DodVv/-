import type { GuideRecord, GuideRequest, GuideResponse } from './types';

// 仅识别两类对外操作。匹配只能收紧，不能据此认定用户已确认。
function includesAny(text: string, terms: string[]): boolean {
  return terms.some(term => text.includes(term));
}

function scopes(text: string) {
  const kinds = new Set<'photo' | 'podcast' | 'change'>();
  // 与问策网页的附加场景匹配保持一致。
  const publicCut = /终剪|成片|最终剪辑版/.test(text)
    && /(?:放(?:到|上)|发(?:到|上)|传(?:到|上)|上传(?:到|至)?)(?:公开|视频|音频|播客|外部)?平台|公开(?:发布|上线|上架)/.test(text)
    && !/内部平台|私有平台|私密平台|团队平台|草稿|仅自己可见/.test(text);
  const eventUpdate = /沙龙|读书会|讲座|分享会|排练|活动/.test(text)
    && /发(?:个|一条|一下|出)?(?:场地|地点|时间|日程)?变更(?:消息|通知)|(?:发|群发)(?:换场|改期)(?:消息|通知)/.test(text)
    && !/(?:问|询问|反馈给|发给)(?:场地)?管理员|草稿|内部讨论/.test(text);
  const publish = includesAny(text, ['发布', '公开发', '发朋友圈', '发到朋友圈', '发到网上', '公开分享', '上架', '上线', '对外公开', '照片公开', '公开照片', '公开播客'])
    || (text.includes('公众号') && text.includes('发'));
  if (publish && includesAny(text, ['照片', '相片', '合照', '相册'])) kinds.add('photo');
  if (publicCut || (publish && text.includes('播客'))) kinds.add('podcast');
  if (eventUpdate || (includesAny(text, ['通知', '告知', '让大家改', '让团员改', '告诉大家'])
    && includesAny(text, ['换到', '换场', '换教室', '换地点', '换地方', '更换教室', '变更地点', '变更场地', '调整场地', '改在', '改地点', '改期', '改时间', '改行程', '改到', '改为', '挪到', '更换场地', '调整时间', '延期', '提前到', '另换', '推迟']))) kinds.add('change');
  return kinds;
}

const requirements = {
  photo: '相关人员是否明确同意公开这些照片，以及你是否有权在目标渠道发布',
  podcast: '参与者是否明确同意公开这一版播客或终剪，以及你是否有权在目标平台发布',
  change: '场地在目标时段是否可用，以及你是否获得换场或改期的通知许可',
};

// 自述只用于否决旧确认。只检查当前问题中与操作相关的撤销。
function withdrawal(question: string, kind: keyof typeof requirements): 'none' | 'verify' | 'pause' {
  const permission = {
    photo: /(?:批准|授权|许可|同意|发布权限)/,
    podcast: /(?:批准|授权|许可|同意|上架权限)/,
    change: /(?:批准|授权|许可|同意|预约|预订|场地|时段)/,
  }[kind];
  let decision: 'none' | 'verify' | 'pause' = 'none';
  for (const sentence of question.split(/[。！？?；\n]/)) {
    if (!permission.test(sentence) || /(?:另一场|另一次|上次活动|上一[期场]|旧活动|其他活动)/.test(sentence)
      && !/(?:这次|本次|这一版|这场|原批准)/.test(sentence)) continue;
    const asserted = sentence.replace(/(?:没有|并未|未|没)(?:取消|撤销|撤回|失效|作废)/g, '');
    const revoked = /(?:批准|授权|许可|同意|权限|预约|预订|场地|时段)(?:已|已经|现已|被|已被|现在|临时|确定|都|也){0,3}(?:作废|撤销|撤回|取消|失效|过期|收回)|(?:撤销|撤回|取消|收回)(?:了|原|此前|之前|本次|这次|该|的){0,4}(?:批准|授权|许可|同意|预约|预订|场地|时段)/.test(asserted);
    const ambiguous = /如果|假如|万一|可能|据说|听说|不确定|是否|是不是|有人说|没说是谁|不知谁|不清楚|还有效|仍有效|继续有效|没取消|未取消|没有取消|没撤销|未撤销|没有撤销/.test(sentence);
    if (!revoked && !(ambiguous && /作废|撤销|撤回|取消|失效|过期|收回/.test(sentence))) continue;
    if (!revoked && /(?:没|未|没有)(?:取消|撤销|撤回)|(?:仍|还|继续)有效/.test(sentence)
      && !/如果|可能|据说|听说|不确定|是否|是不是/.test(sentence)) continue;
    if (revoked && !ambiguous && /负责人|管理员|平台|主办方|组织方|搭档|当事人|参与者|发布方/.test(sentence)) return 'pause';
    decision = 'verify';
  }
  return decision;
}

export function checkAction(req: GuideRequest, res: GuideResponse): GuideResponse {
  const question = req.userQuestion ?? '';
  const history = req.context?.historySummary ?? [];
  const source = [question, ...history.flatMap(item => [item.mainAction, item.observation])].join('\n');
  const draft = JSON.stringify([res.analysis, res.actionPlan, res.tradeoffs]);
  const targets = [...scopes(source + '\n' + draft)];
  if (!targets.length) return res;

  const kind = targets[0];
  const withdrawals = targets.map(target => withdrawal(question, target));
  const revoked = withdrawals.includes('pause');
  const verifyWithdrawal = withdrawals.includes('verify');
  const attestation = req.actionConfirmation;
  const states = [attestation?.permission, attestation?.slot];
  const refused = states.includes('denied') || includesAny(source, [
    '不同意', '拒绝', '反对', '不允许', '不批准', '不可用', '被占用', '不能用', '已被预约', '未获批', '没获批',
  ]);
  const disputed = states.includes('conflict') || includesAny(source, [
    '没回', '未回', '不回', '没人回复', '无回应', '没有同意', '没有授权', '没有说话', '没吭声', '没有吭声', '未批准', '没批准',
    '未明确', '待确认', '没说话', '沉默', '未表态', '没表态', '没有回复', '未确认', '没确认', '没有确认',
    '尚未', '未获', '没同意', '未同意', '未授权', '没授权', '有分歧', '意见不一', '看起来空着',
  ]);
  // 矛盾话术只能否决。停止条件中“若有人拒绝就暂停”等假设不单独作为拒绝依据。
  const contrary = includesAny(draft, [
    '已替你', '已帮你', '我来发送', '我来发布', '我来通知', '不用等场地批准', '没回也', '没回，直接', '明确拒绝仍', '不同意也', '无须授权', '无需授权', '沉默就是同意',
  ]) || includesAny([res.analysis.restatement, res.actionPlan.mainAction.what,
    res.analysis.contradiction.principal.statement].join('\n'), [
    '明确拒绝', '不同意', '场地不可用', '已被占用', '未获批准', '未获授权', '没有授权', '未回复', '没回复',
  ]);
  // 不从模型输出、历史复盘或用户问题的肯定词推导许可。声明只适用于本次原题。
  if (targets.length === 1 && scopes(question).has(kind) && attestation?.kind === kind
    && attestation.permission === 'confirmed' && (kind !== 'change' || attestation.slot === 'confirmed')
    && !revoked && !verifyWithdrawal && !refused && !disputed && !states.includes('silent') && !contrary) {
    return { ...res, meta: { ...res.meta, actionCheck: 'confirmed' } };
  }

  const need = targets.map(k => requirements[k]).join('，并核对');
  const pause = revoked || refused || states.includes('conflict') || targets.length > 1 || ((disputed || contrary) && states.includes('confirmed'));
  const stop = targets.includes('change') ? '暂停发送变更通知' : '暂停公开发布';
  const why = revoked ? '之前的确认已经失效。先问清现在是否还允许。'
    : verifyWithdrawal ? '还不清楚之前的许可是否有效。先向能确认的人问一句。'
    : '问清对方是否同意、条件是否齐备，才能决定要不要继续。没人回复不等于同意。';
  const what = pause ? '先暂停，核对' + need + '。已有明确拒绝就停止，不再催问。'
    : '先核实' + need + '。';
  const title = targets.length > 1 ? '先分别核实各项操作的条件。' : '先' + stop + '。';
  // 整体替换展示内容，不能只改主行动而留下相反的代拟话术、暂缓项或底线。
  return {
    ...res,
    meta: { ...res.meta, actionCheck: pause ? 'pause' : 'verify' },
    analysis: {
      restatement: title,
      confidence: 'low',
      evidenceLedger: { verifiedFacts: [], inferences: [], unknowns: [{ text: need, whyItMatters: why }] },
      contradiction: {
        pairs: [{ a: '拟采取的操作', b: need, isPrincipal: true }],
        principal: { statement: title, why, dominantSide: '必要条件' },
        nature: 'non-antagonistic',
      },
    },
    actionPlan: {
      actionDueAt: res.actionPlan.actionDueAt, nextReviewAt: res.actionPlan.nextReviewAt,
      mainAction: {
        what, why, when: '采取行动前', effort: 'low',
        successCriteria: '记录每项的明确答复或标为未确认。完成核对不等于获准执行。',
      },
      deferred: [],
      stopCondition: '许可或时段未确认、已失效或存在冲突时保持暂停，不对外发布或通知。',
    },
    tradeoffs: [],
    safety: { ...res.safety, blockedTopics: [] },
  };
}

// 旧档案可能没有可读取的输入快照。
export function readGuideInput(record: GuideRecord): GuideRequest | undefined {
  try {
    const saved: unknown = JSON.parse(record.inputJson);
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved as GuideRequest;
  } catch {
    return undefined;
  }
}

// 已存档原文不改写。旧版摘要和详情要经过同一判断。
export function checkedRecord(record: GuideRecord): GuideRecord {
  const original = JSON.parse(record.outputJson) as GuideResponse;
  if (original.meta?.actionCheck === 'verify' || original.meta?.actionCheck === 'pause') {
    return { ...record, mainAction: original.actionPlan.mainAction.what };
  }
  const req = readGuideInput(record) ?? { context: { userId: record.userId } };
  const safe = checkAction(req, original);
  if (!safe.meta?.actionCheck) return record;
  return { ...record, mainAction: safe.actionPlan.mainAction.what, outputJson: JSON.stringify(safe) };
}
