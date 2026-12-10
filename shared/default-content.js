import { validateTweakcnTheme } from './tweakcn.js';
import { CATEGORY_VISIBILITIES } from './content-access.js';

const linksFor = (categoryId, rows) => rows.map((row) => {
  const [id, tabId, name, url, description, isPrivate = false] = row;
  return { id, categoryId, tabId, name, url, description, icon: '', isPrivate };
});

export function createDefaultContent() {
  return {
    revision: 1,
    site: {
      pageTitle: 'Monster Panel',
      brandName: 'Monster Panel',
      brandSub: '一个收藏各种网页的导航站',
      topLinks: [
        { id: 'top-github', label: '我的 GitHub', url: 'https://github.com/Jamny251314' },
        { id: 'top-repo', label: '项目仓库', url: 'https://github.com/Jamny251314/yunzhou-navigation' },
      ],
      hero: {
        accent: '团队常用服务',
        main: '一站汇总于此',
        description: '开发、设计与协作工具按用途整理，少记网址，查找更直接。',
      },
      search: {
        placeholder: '搜索站点、简介或分类',
        emptyTitle: '没有找到匹配的站点',
        emptyText: '换个关键词试试，或清空搜索浏览全部分类。',
      },
      recommendation: {
        eyebrow: '精选推荐',
        title: '最近值得看看',
        items: [
          { id: 'rec-weekly', badge: '每周更新', title: '开源项目趋势', description: '看看开发者社区最近在关注什么', url: 'https://github.com/trending', imageUrl: '' },
          { id: 'rec-design', badge: '设计参考', title: '界面灵感收集', description: '从成熟产品里寻找布局与细节参考', url: 'https://dribbble.com', imageUrl: '' },
          { id: 'rec-model', badge: '模型目录', title: '开放模型社区', description: '查找模型、数据集与示例项目', url: 'https://huggingface.co', imageUrl: '' },
        ],
      },
      footer: {
        brand: 'Monster Panel',
        copyright: '© 2026 Monster Panel · 常用入口，清楚好找',
        recordText: '',
        recordUrl: '',
        links: [
          { id: 'footer-github', label: 'GitHub', url: 'https://github.com/Jamny251314' },
          { id: 'footer-repo', label: '项目仓库', url: 'https://github.com/Jamny251314/yunzhou-navigation' },
        ],
      },
      labels: {
        all: '全部',
        uncategorized: '未分组',
        emptyCategory: '这个分类暂时没有站点',
        private: '私密',
        backToTop: '返回顶部',
        lightTheme: '明亮',
        darkTheme: '暗夜',
        systemTheme: '跟随系统',
        appearance: '外观模式',
        manage: '管理',
        clearSearch: '清空搜索',
      },
    },
    appearance: {
      type: 'preset',
      preset: 'blue',
      url: '',
      lightOverlay: 0.16,
      darkOverlay: 0.5,
      tweakcn: null,
    },
    categories: [
      {
        id: 'cat-dev', name: '开发技术', visibility: 'public', allowedRoles: [], tabs: [
          { id: 'tab-dev-tools', name: '开发工具' },
          { id: 'tab-dev-docs', name: '技术文档' },
          { id: 'tab-dev-community', name: '技术社区' },
        ],
      },
      {
        id: 'cat-ai', name: '人工智能', visibility: 'public', allowedRoles: [], tabs: [
          { id: 'tab-ai-chat', name: '智能助手' },
          { id: 'tab-ai-model', name: '模型平台' },
          { id: 'tab-ai-build', name: '应用开发' },
        ],
      },
      {
        id: 'cat-cloud', name: '云服务', visibility: 'public', allowedRoles: [], tabs: [
          { id: 'tab-cloud-platform', name: '云厂商' },
          { id: 'tab-cloud-deploy', name: '部署托管' },
          { id: 'tab-cloud-observe', name: '监控观测' },
        ],
      },
      {
        id: 'cat-dataops', name: '数据运维', visibility: 'public', allowedRoles: [], tabs: [
          { id: 'tab-dataops-db', name: '数据存储' },
          { id: 'tab-dataops-analysis', name: '数据分析' },
          { id: 'tab-dataops-ops', name: '运维工具' },
        ],
      },
      {
        id: 'cat-design', name: '设计资源', visibility: 'public', allowedRoles: [], tabs: [
          { id: 'tab-design-inspire', name: '灵感参考' },
          { id: 'tab-design-assets', name: '素材图标' },
          { id: 'tab-design-tool', name: '协作工具' },
        ],
      },
      {
        id: 'cat-work', name: '团队协作', visibility: 'public', allowedRoles: [], tabs: [
          { id: 'tab-work-doc', name: '文档知识' },
          { id: 'tab-work-project', name: '项目管理' },
          { id: 'tab-work-im', name: '即时沟通' },
        ],
      },
    ],
    links: [
      ...linksFor('cat-dev', [
        ['github', 'tab-dev-tools', 'GitHub', 'https://github.com', '代码托管、协作开发与开源项目社区'],
        ['gitlab', 'tab-dev-tools', 'GitLab', 'https://gitlab.com', '覆盖代码、CI/CD 与项目管理的一体化平台'],
        ['gitee', 'tab-dev-tools', 'Gitee', 'https://gitee.com', '国内代码托管与研发协作平台'],
        ['vscode', 'tab-dev-tools', 'Visual Studio Code', 'https://code.visualstudio.com', '轻量、扩展丰富的代码编辑器'],
        ['mdn', 'tab-dev-docs', 'MDN Web Docs', 'https://developer.mozilla.org/zh-CN/', 'Web 标准、HTML、CSS 与 JavaScript 文档'],
        ['nodejs', 'tab-dev-docs', 'Node.js', 'https://nodejs.org/zh-cn', 'Node.js 运行时、版本与使用文档'],
        ['vue', 'tab-dev-docs', 'Vue.js', 'https://cn.vuejs.org', '渐进式 JavaScript 框架中文文档'],
        ['stackoverflow', 'tab-dev-community', 'Stack Overflow', 'https://stackoverflow.com', '程序开发问题与技术答案社区'],
        ['juejin', 'tab-dev-community', '稀土掘金', 'https://juejin.cn', '技术文章、开源项目与开发者动态'],
        ['linuxdo', 'tab-dev-community', 'LINUX DO', 'https://linux.do', 'Linux、开源软件与技术生活社区'],
      ]),
      ...linksFor('cat-ai', [
        ['chatgpt', 'tab-ai-chat', 'ChatGPT', 'https://chatgpt.com', 'OpenAI 的通用人工智能助手'],
        ['claude', 'tab-ai-chat', 'Claude', 'https://claude.ai', 'Anthropic 推出的写作与编程助手'],
        ['gemini', 'tab-ai-chat', 'Gemini', 'https://gemini.google.com', 'Google 的多模态人工智能助手'],
        ['deepseek', 'tab-ai-chat', 'DeepSeek', 'https://chat.deepseek.com', '支持对话、推理与代码任务的人工智能助手'],
        ['qwen', 'tab-ai-chat', '通义千问', 'https://www.tongyi.com', '阿里云推出的知识问答与创作助手'],
        ['huggingface', 'tab-ai-model', 'Hugging Face', 'https://huggingface.co', '开源模型、数据集与 AI 应用社区'],
        ['modelscope', 'tab-ai-model', 'ModelScope', 'https://modelscope.cn', '国内开源模型、数据集与 AI 应用平台'],
        ['langchain', 'tab-ai-build', 'LangChain', 'https://www.langchain.com', '构建大模型应用与智能体的开发框架'],
        ['dify', 'tab-ai-build', 'Dify', 'https://dify.ai', '可视化搭建 AI 工作流与应用的平台'],
      ]),
      ...linksFor('cat-cloud', [
        ['aliyun', 'tab-cloud-platform', '阿里云', 'https://www.aliyun.com', '覆盖计算、存储、数据库与 AI 的云服务平台'],
        ['tencent-cloud', 'tab-cloud-platform', '腾讯云', 'https://cloud.tencent.com', '提供云服务器、数据库与企业应用服务'],
        ['aws', 'tab-cloud-platform', 'Amazon Web Services', 'https://aws.amazon.com', '全球化的云计算基础设施与服务平台'],
        ['vercel', 'tab-cloud-deploy', 'Vercel', 'https://vercel.com', '面向前端项目的部署与托管平台'],
        ['cloudflare', 'tab-cloud-deploy', 'Cloudflare', 'https://www.cloudflare.com', '提供 CDN、安全防护与边缘计算服务'],
        ['grafana', 'tab-cloud-observe', 'Grafana', 'https://grafana.com', '用于监控指标可视化与告警的观测平台'],
        ['prometheus', 'tab-cloud-observe', 'Prometheus', 'https://prometheus.io', '开源指标采集、存储与告警系统'],
      ]),
      ...linksFor('cat-dataops', [
        ['mysql', 'tab-dataops-db', 'MySQL', 'https://www.mysql.com', '广泛使用的开源关系型数据库'],
        ['postgresql', 'tab-dataops-db', 'PostgreSQL', 'https://www.postgresql.org', '功能完善的开源关系型数据库系统'],
        ['redis', 'tab-dataops-db', 'Redis', 'https://redis.io', '高性能缓存、消息与数据结构存储'],
        ['tableau', 'tab-dataops-analysis', 'Tableau', 'https://www.tableau.com', '面向业务与数据团队的可视化分析工具'],
        ['echarts', 'tab-dataops-analysis', 'Apache ECharts', 'https://echarts.apache.org', '开源的数据可视化图表库'],
        ['docker', 'tab-dataops-ops', 'Docker', 'https://www.docker.com', '用于构建、分发和运行容器应用的平台'],
        ['portainer', 'tab-dataops-ops', 'Portainer', 'https://www.portainer.io', '可视化管理 Docker 与 Kubernetes 环境'],
        ['uptimekuma', 'tab-dataops-ops', 'Uptime Kuma', 'https://github.com/louislam/uptime-kuma', '自托管的网站与服务可用性监控'],
      ]),
      ...linksFor('cat-design', [
        ['dribbble', 'tab-design-inspire', 'Dribbble', 'https://dribbble.com', '设计作品、灵感与创意社区'],
        ['behance', 'tab-design-inspire', 'Behance', 'https://www.behance.net', '展示创意作品与设计案例的平台'],
        ['awwwards', 'tab-design-inspire', 'Awwwards', 'https://www.awwwards.com', '发现优秀网页设计与交互体验'],
        ['unsplash', 'tab-design-assets', 'Unsplash', 'https://unsplash.com', '可用于设计项目的高质量摄影作品'],
        ['iconfont', 'tab-design-assets', 'iconfont', 'https://www.iconfont.cn', '阿里巴巴矢量图标与设计资源库'],
        ['pinterest', 'tab-design-assets', 'Pinterest', 'https://www.pinterest.com', '收集视觉灵感、图片与创意素材'],
        ['figma', 'tab-design-tool', 'Figma', 'https://www.figma.com', '多人实时协作的界面设计工具'],
        ['mastergo', 'tab-design-tool', 'MasterGo', 'https://mastergo.com', '国产界面设计与协作平台'],
      ]),
      ...linksFor('cat-work', [
        ['notion', 'tab-work-doc', 'Notion', 'https://www.notion.com', '文档、知识库与团队项目协作空间'],
        ['yuque', 'tab-work-doc', '语雀', 'https://www.yuque.com', '适合团队沉淀知识的在线文档工具'],
        ['feishu', 'tab-work-doc', '飞书', 'https://www.feishu.cn', '集成文档、会议与协作的办公平台'],
        ['jira', 'tab-work-project', 'Jira', 'https://www.atlassian.com/software/jira', '软件项目跟踪与敏捷协作平台'],
        ['trello', 'tab-work-project', 'Trello', 'https://trello.com', '使用看板组织任务和团队项目'],
        ['slack', 'tab-work-im', 'Slack', 'https://slack.com', '面向团队的即时沟通与协作工具'],
        ['dingtalk', 'tab-work-im', '钉钉', 'https://www.dingtalk.com', '企业消息、审批与协同办公平台'],
      ]),
    ],
  };
}

export function isHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeImageUrl(value) {
  if (value === '') return true;
  if (typeof value !== 'string') return false;
  if (value.startsWith('/uploads/')) return true;
  if (/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(value)) return value.length < 2_000_000;
  return isHttpUrl(value);
}

export function validateContent(content) {
  const errors = [];
  const requiredString = (value, path) => {
    if (typeof value !== 'string') errors.push(`${path} 必须是文字`);
  };
  if (!content || typeof content !== 'object' || Array.isArray(content)) return ['站点数据格式不正确'];
  if (!Number.isInteger(content.revision)) errors.push('数据版本号不正确');
  const site = content.site;
  if (!site || typeof site !== 'object') return ['缺少站点文案配置'];
  [
    'pageTitle', 'brandName', 'brandSub',
  ].forEach((key) => requiredString(site[key], `site.${key}`));
  ['hero', 'search', 'recommendation', 'footer', 'labels'].forEach((key) => {
    if (!site[key] || typeof site[key] !== 'object') errors.push(`缺少 site.${key}`);
  });
  if (site.hero) ['accent', 'main', 'description'].forEach((key) => requiredString(site.hero[key], `hero.${key}`));
  if (site.search) ['placeholder', 'emptyTitle', 'emptyText'].forEach((key) => requiredString(site.search[key], `search.${key}`));
  if (site.recommendation) ['eyebrow', 'title'].forEach((key) => requiredString(site.recommendation[key], `recommendation.${key}`));
  if (site.footer) ['brand', 'copyright', 'recordText', 'recordUrl'].forEach((key) => requiredString(site.footer[key], `footer.${key}`));
  if (site.labels) ['all', 'uncategorized', 'emptyCategory', 'private', 'backToTop', 'lightTheme', 'darkTheme', 'systemTheme', 'appearance', 'manage', 'clearSearch'].forEach((key) => requiredString(site.labels[key], `labels.${key}`));

  const checkLinks = (items, path, image = false) => {
    if (!Array.isArray(items)) {
      errors.push(`${path} 必须是列表`);
      return;
    }
    items.forEach((item, index) => {
      requiredString(item?.id, `${path}[${index}].id`);
      requiredString(item?.label, `${path}[${index}].label`);
      if (!isHttpUrl(item?.url)) errors.push(`${path}[${index}].url 不是有效的 HTTP/HTTPS 地址`);
    });
  };
  checkLinks(site.topLinks, 'topLinks');
  checkLinks(site.footer?.links, 'footer.links');
  if (site.footer?.recordUrl && !isHttpUrl(site.footer.recordUrl)) errors.push('备案链接不是有效的 HTTP/HTTPS 地址');
  if (!Array.isArray(site.recommendation?.items)) errors.push('推荐项必须是列表');
  else site.recommendation.items.forEach((item, index) => {
    ['id', 'badge', 'title', 'description'].forEach((key) => requiredString(item?.[key], `recommendation.items[${index}].${key}`));
    if (!isHttpUrl(item?.url)) errors.push(`推荐项 ${index + 1} 的链接无效`);
    if (!isSafeImageUrl(item?.imageUrl)) errors.push(`推荐项 ${index + 1} 的图片地址无效`);
  });

  const appearance = content.appearance;
  if (!appearance || !['preset', 'url', 'upload'].includes(appearance.type)) errors.push('背景设置不完整');
  if (appearance?.type === 'preset' && !['blue', 'violet', 'mist'].includes(appearance.preset)) errors.push('背景预设不存在');
  if (['url', 'upload'].includes(appearance?.type) && !isSafeImageUrl(appearance.url)) errors.push('背景图片地址无效');
  ['lightOverlay', 'darkOverlay'].forEach((key) => {
    if (typeof appearance?.[key] !== 'number' || appearance[key] < 0 || appearance[key] > 0.9) errors.push(`${key} 遮罩值应在 0 到 0.9 之间`);
  });
  const tweakcnError = validateTweakcnTheme(appearance?.tweakcn);
  if (tweakcnError) errors.push(tweakcnError);

  if (!Array.isArray(content.categories)) errors.push('分类必须是列表');
  if (!Array.isArray(content.links)) errors.push('书签必须是列表');
  const categoryIds = new Set();
  const categoryNames = new Set();
  const tabOwners = new Map();
  const linkIds = new Set();
  (content.categories || []).forEach((category, index) => {
    if (!category?.id || categoryIds.has(category.id)) errors.push(`分类 ${index + 1} 的 ID 缺失或重复`);
    categoryIds.add(category?.id);
    if (typeof category?.name !== 'string' || !category.name.trim()) errors.push(`分类 ${index + 1} 缺少名称`);
    else {
      const name = category.name.trim();
      if (categoryNames.has(name)) errors.push(`分类名称「${name}」重复`);
      categoryNames.add(name);
    }
    if (category?.visibility !== undefined && !CATEGORY_VISIBILITIES.includes(category.visibility)) {
      errors.push(`分类 ${index + 1} 的可见级别无效`);
    }
    if (category?.allowedRoles !== undefined && !Array.isArray(category.allowedRoles)) {
      errors.push(`分类 ${index + 1} 的允许角色必须是列表`);
    } else if (Array.isArray(category?.allowedRoles) && category.allowedRoles.some((role) => typeof role !== 'string' || !role.trim())) {
      errors.push(`分类 ${index + 1} 的允许角色格式不正确`);
    }
    if (!Array.isArray(category?.tabs)) errors.push(`分类 ${index + 1} 的标签格式不正确`);
    (category?.tabs || []).forEach((tab) => {
      if (!tab?.id || typeof tab?.name !== 'string' || !tab.name.trim()) errors.push(`分类 ${index + 1} 存在无效标签`);
      if (tabOwners.has(tab?.id)) errors.push(`标签 ID「${tab?.id}」重复`);
      tabOwners.set(tab?.id, category.id);
    });
  });
  (content.links || []).forEach((link, index) => {
    if (!link?.id || typeof link?.name !== 'string' || !link.name.trim()) errors.push(`书签 ${index + 1} 缺少 ID 或名称`);
    if (linkIds.has(link?.id)) errors.push(`书签 ID「${link?.id}」重复`);
    linkIds.add(link?.id);
    if (!isHttpUrl(link?.url)) errors.push(`links[${index}].url 不是有效的 HTTP/HTTPS 地址`);
    if (!categoryIds.has(link?.categoryId)) errors.push(`links[${index}] 所属分类不存在`);
    if (link?.tabId !== null && tabOwners.get(link?.tabId) !== link?.categoryId) errors.push(`links[${index}] 所属标签不存在`);
    if (typeof link?.description !== 'string') errors.push(`links[${index}].description 必须是文字`);
    if (!isSafeImageUrl(link?.icon)) errors.push(`links[${index}].icon 不是有效图片地址`);
    if (typeof link?.isPrivate !== 'boolean') errors.push(`links[${index}].isPrivate 必须是布尔值`);
  });
  return errors;
}
