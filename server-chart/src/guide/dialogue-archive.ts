import {buildRuleOnlyGuide} from './rule';
import {checkAction} from './confirmation';
import type {Repo} from '../repo/types';

export async function archiveDialogue(repo: Repo, userId: string, input: unknown) {
  const {id, topic, action, messages} = (input ?? {}) as Record<string, unknown>;
  if (userId==='anonymous' || !/^[\w-]{1,64}$/.test(userId)
      || typeof id!=='string' || !/^[a-f0-9-]{36}$/.test(id)
      || typeof topic!=='string' || !topic.trim() || topic.length>300
      || typeof action!=='string' || !action.trim() || action.length>220
      || !Array.isArray(messages) || messages.length<1 || messages.length>21
      || messages.some(row=>!Array.isArray(row)||row.length!==2||!['user','assistant'].includes(row[0])
        ||typeof row[1]!=='string'||row[1].length>500)
      || messages[0][0]!=='user' || messages[0][1]!==topic) {
    return {status:400,body:{error:'这条对话无法存档，请检查行动和对话内容。'}};
  }
  const req={userQuestion:topic,context:{userId}};
  const base=buildRuleOnlyGuide(req,{promptVersion:'dialogue-preview-v1',model:'deepseek-dialogue'});
  base.guideId=id;
  base.actionPlan.mainAction.what=action.trim();
  const checked=checkAction(req,base);
  const response={...checked,dialogueMessages:messages};
  const record={
    id,userId,createdAt:response.createdAt,inputJson:JSON.stringify(req),
    outputJson:JSON.stringify(response),mainAction:response.actionPlan.mainAction.what,
    promptVersion:response.meta.promptVersion,model:response.meta.model,cacheHit:false,
  };
  const existing=await repo.getGuide(id,userId);
  if (!existing) {
    try { await repo.saveGuide(record); }
    catch (error) { if (!(await repo.getGuide(id,userId))) throw error; }
  }
  const saved=await repo.getGuide(id,userId);
  if (!saved) throw Error('Archive unavailable');
  return {status:200,body:{id,action:saved.mainAction}};
}
