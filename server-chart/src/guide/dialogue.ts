import type { LlmClient } from '../services/llm';

const system = `你是实事问策里的对话助手，用自然、简短的中文聊天。你只能对话、拟稿和规划，不具备发送消息、打电话或联系第三方的能力。用户请你代为联系时，先直说“我不能替你发送，但可以帮你拟一条消息”，然后只问一条拟稿所需的信息。选项和行动必须明确是拟稿或由用户亲自发送，禁止暗示你能转达、联系或执行。读完完整对话，优先回应用户最新的一句。只问一个能改变下一步的问题，给2至4个贴合处境、彼此不同的短选项，用户也能自填。不要机械复述，不假定用户没说过的动机、权限或事实。信息不足就接着澄清。最新回答已给出明确可做的一步时，直接输出 action 草案让用户确认，尤其是用户说“先把这个做成一步”时，无需再问他选哪个方向。否则在信息足够时，建议一个具体、低成本、可执行的行动，涉及对外公开或通知先核实权限和时段。用户没明确确认前只当草案。
只输出一个 JSON 对象。追问格式 {"question":"唯一一个问题？","options":["短选项","短选项"],"action":null}。提出行动时用 {"question":"要把这一步定下来吗？","options":[],"action":"具体行动"}。用户表示不方便或有新限制时，调整建议或追问，不重复旧方案。不要输出 Markdown。`;

export async function dialogue(input: unknown, client: LlmClient) {
  const messages = (input as {messages?: unknown})?.messages;
  if(!Array.isArray(messages) || messages.length<1 || messages.length>17 || messages.length%2!==1
    || messages.some((m,i)=>!m || m.role!==(i%2?'assistant':'user') || typeof m.content!=='string' || !m.content.trim() || m.content.length>500))
    return {status:400,body:{error:'对话太长或格式无效，请开始新问策。'}};
  const latest = messages.at(-1).content.trim();
  const asksToRelay = /(?:帮我|替我|你能不能|你能|你可以).{0,24}(?:转达|转告|说一声|说一下|发(?:条|个|一条)?消息|打(?:个)?电话|通知|联系)/.test(latest)
    && !/(?:帮我|替我)(?:写|拟|想|改|润色)/.test(latest);
  if (asksToRelay) return {status:200,body:{
    question:'我不能替你发送，但可以帮你拟一条消息。你想让对方知道什么？',
    action:null, options:['只说我现在的想法','顺便说一下我的安排'],
  }};
  if(client.mode!=='deepseek') return {status:503,body:{error:'当前问策后端还未连接 DeepSeek。'}};
  try {
    const response = await client.complete([{role:'system',content:system},...messages], {maxTokens:420,temperature:0.3,timeoutMs:19000});
    const data = JSON.parse(response.text.trim().replace(/^```(?:json)?\s*|\s*```$/g,''));
    const question = typeof data.question==='string' ? data.question.trim() : '';
    if (/(?:我|助手)(?:帮你|替你|可以帮你|可以替你)(?:发送|转发|转达|转告|通知|联系|打电话)|(?:帮你把|替你把).{0,24}(?:转给|发给|转达给)|我已经.{0,12}(?:发给|通知|联系|转达)/.test(JSON.stringify(data))) throw Error();
    if (!question || question.length>160 || !/^[^？?\r\n]+[？?]$/.test(question)) throw Error();
    if (typeof data.action==='string' && data.action.trim() && data.action.length<=220 && !/[？?\r\n]/.test(data.action))
      return {status:200,body:{question:'要把这一步定下来吗？',action:data.action.trim(),options:[],model:response.model}};
    const options = Array.isArray(data.options) ? [...new Set(data.options
      .filter((x:unknown):x is string => typeof x==='string' && x.trim().length>0 && x.trim().length<=42 && !/[？?\r\n]/.test(x))
      .map((x:string)=>x.trim()))].slice(0,4) : [];
    if(options.length<2 || data.action!==null) throw Error();
    return {status:200,body:{question,action:null,options,model:response.model}};
  } catch {
    return {status:502,body:{error:'这轮没能生成可用的追问。你可以重试。'}};
  }
}
