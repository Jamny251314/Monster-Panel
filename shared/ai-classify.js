const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_MODEL = 'llama-3.1-8b-instant';

function normalizeBaseUrl(value) {
  const raw = (value || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  return raw;
}

function pickEnv(platformEnv) {
  const env = platformEnv || globalThis.process?.env || {};
  return {
    apiKey: (env.AI_API_KEY || env.GROQ_API_KEY || '').trim(),
    baseUrl: normalizeBaseUrl(env.AI_BASE_URL || (env.GROQ_API_KEY && !env.AI_API_KEY ? DEFAULT_BASE_URL : DEFAULT_BASE_URL)),
    model: (env.AI_MODEL || DEFAULT_MODEL).trim(),
  };
}

function hostnameOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

function heuristicClassify({ name = '', url = '', description = '' }, categories = []) {
  const host = hostnameOf(url);
  const text = `${name} ${description} ${host}`.toLowerCase();
  const rules = [
    { test: /github|gitlab|gitee|bitbucket|stackoverflow|npmjs|pnpm|yarn|vite|nodejs|react|vue|typescript|eslint|docker|kubernetes/, names: ['开发', '编程', '代码', '前端', '后端'] },
    { test: /figma|dribbble|behance|iconfont|font|color|palette|unsplash|pexels|design|ui|ux|canva/, names: ['设计', '素材', '灵感', '图标'] },
    { test: /notion|feishu|dingtalk|slack|jira|trello|linear|docs|sheet|office|calendar|zoom|meeting/, names: ['协作', '办公', '效率', '项目'] },
    { test: /chatgpt|openai|claude|gemini|deepseek|qwen|huggingface|ollama|langchain|dify|ai|模型/, names: ['AI', '人工智能', '智能'] },
    { test: /aliyun|aws|cloudflare|tencentcloud|huaweicloud|vercel|netlify|server|vps/, names: ['云', '运维', '服务器', '部署'] },
    { test: /bilibili|youtube|music|spotify|video|movie|game|steam/, names: ['娱乐', '视频', '音乐', '游戏'] },
    { test: /news|blog|weekly|rss|medium|zhihu|juejin/, names: ['资讯', '社区', '博客', '阅读'] },
  ];
  for (const rule of rules) {
    if (!rule.test.test(text)) continue;
    const matched = categories.find((cat) => rule.names.some((keyword) => cat.name.includes(keyword)));
    if (matched) return { categoryId: matched.id, tabId: null, confidence: 0.45, reason: `根据网址/关键词规则匹配到「${matched.name}」`, source: 'heuristic' };
  }
  return null;
}

function extractJsonObject(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch {}
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try { return JSON.parse(fenced[1].trim()); } catch {}
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(trimmed.slice(start, end + 1)); } catch {}
  }
  return null;
}

function normalizeResult(result, categories) {
  if (!result || typeof result !== 'object') return null;
  const categoryId = typeof result.categoryId === 'string' ? result.categoryId : '';
  const category = categories.find((item) => item.id === categoryId);
  if (!category) return null;
  const tabId = typeof result.tabId === 'string' && category.tabs.some((tab) => tab.id === result.tabId)
    ? result.tabId
    : null;
  const confidence = typeof result.confidence === 'number' && Number.isFinite(result.confidence)
    ? Math.max(0, Math.min(1, result.confidence))
    : 0.6;
  const reason = typeof result.reason === 'string' ? result.reason.trim().slice(0, 120) : '';
  return { categoryId: category.id, tabId, confidence, reason, source: 'ai' };
}

export async function classifyLink({ name, url, description, categories }, options = {}) {
  const safeCategories = Array.isArray(categories) ? categories.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string') : [];
  if (!safeCategories.length) {
    throw Object.assign(new Error('请先创建至少一个分类'), { status: 400 });
  }

  const { apiKey, baseUrl, model } = pickEnv(options.env);
  const heuristic = heuristicClassify({ name, url, description }, safeCategories);

  if (!apiKey) {
    if (heuristic) return heuristic;
    return {
      categoryId: safeCategories[0].id,
      tabId: null,
      confidence: 0.2,
      reason: '未配置 AI_API_KEY，已回退为默认分类（可在环境变量中配置免费 Groq API Key）',
      source: 'fallback',
    };
  }

  const payload = {
    model,
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: '你是网站导航分类助手。你只能从用户提供的分类/标签中选择。只输出 JSON 对象，不要输出其他文字。JSON 格式：{"categoryId":"...","tabId":"..."或null,"confidence":0到1的小数,"reason":"简短中文原因"}。'
      },
      {
        role: 'user',
        content: JSON.stringify({
          task: '根据网站信息选择最合适的分类和可选的二级标签',
          site: {
            name: String(name || '').slice(0, 120),
            url: String(url || '').slice(0, 500),
            description: String(description || '').slice(0, 300),
            hostname: hostnameOf(String(url || '')),
          },
          categories: safeCategories.map((cat) => ({
            id: cat.id,
            name: cat.name,
            tabs: Array.isArray(cat.tabs) ? cat.tabs.map((tab) => ({ id: tab.id, name: tab.name })) : [],
          })),
        })
      }
    ],
  };

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    if (heuristic) return { ...heuristic, reason: `${heuristic.reason}（AI 请求失败，已使用规则兜底）` };
    const error = new Error(`AI 分类请求失败 (${response.status})${detail ? `: ${detail.slice(0, 120)}` : ''}`);
    error.status = 502;
    throw error;
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const text = typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((part) => part?.text || '').join('')
      : '';
  const parsed = extractJsonObject(text);
  const normalized = normalizeResult(parsed, safeCategories);
  if (normalized) return normalized;
  if (heuristic) return { ...heuristic, reason: `${heuristic.reason}（AI 返回格式不可用，已使用规则兜底）` };
  return {
    categoryId: safeCategories[0].id,
    tabId: null,
    confidence: 0.2,
    reason: 'AI 未返回可用分类结果，已回退为默认分类',
    source: 'fallback',
  };
}
