/**
 * Prompt dictionary — one browser-local library of prompt and persona
 * templates, reachable from three places:
 *
 * - the session header's top-right utilities icon, which opens the right
 *   sidebar tab (the panel is declared through `sidebarRightTabs.register()` and
 *   its body through the `sidebar.right.pane.tab` slot);
 * - the sidebar foot button, visible everywhere including the new-session
 *   screen, which opens that tab when a Session is on screen;
 * - a floating sheet (`shell.overlay`), used when no Session can host the right
 *   sidebar; it fills and copies text for the new-session input.
 *
 * The panel fills the `{{name}}` blanks of one template and inserts the filled
 * text into the conversation composer at the cursor in one undo step
 * (`inputActions.captureInsertion` / `insertText`), or copies it. While the
 * composer submits, insertion waits rather than rewriting the whole draft.
 *
 * Every template and the built-in library version live in this browser's
 * localStorage; templates never reach the model until the user inserts one.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-prompt-dictionary',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'promptDictionary';
    const TYPE_ID = '@local/dsh-prompt-dictionary';
    const KIND = 'prompt-dictionary';
    const STORAGE_KEY = 'dsh.prompt-dictionary.v1';
    /** Content version of the built-in library; raise it when new built-ins ship. */
    const LIBRARY_VERSION = 4;
    /** A fill-in blank: `{{name}}`, trimmed and possibly reused. */
    const TOKEN = /\{\{\s*([^{}]+?)\s*\}\}/g;
    /** Host routes the panel polls for unnamed drafts saved by the agent tool. */
    const PENDING_ROUTE = 'api/prompt-dictionary/pending';
    const DISMISS_ROUTE = 'api/prompt-dictionary/pending/dismiss';

    // ── Copy ──────────────────────────────────────────────────────────────────

    const zh = {
      title: '提示词字典',
      new: '新建',
      search: '搜索名称或正文',
      prompt: '提示词',
      persona: '人物设定',
      empty: '还没有模板。可以新建一条，或恢复内置模板库。',
      emptyFilter: '没有匹配的模板。',
      emptyKind: '这个列表还没有模板，可以新建一条。',
      indexLabel: '按首字母跳转',
      seed: '恢复内置模板',
      blanks: '{count} 个空位',
      noBlanks: '无空位',
      insert: '插入到输入框',
      copy: '复制',
      edit: '编辑',
      back: '返回',
      close: '关闭',
      save: '保存',
      cancel: '取消',
      delete: '删除',
      deleteConfirm: '确认删除',
      name: '名称',
      namePlaceholder: '例如：代码审查',
      kind: '类型',
      body: '模板正文',
      bodyPlaceholder: '写下正文，用 {{名称}} 表示填空位',
      bodyHint: '用 {{名称}} 表示填空位；同名空位只出现一次。',
      detected: '检测到 {count} 个空位',
      preamble: '空缺项请根据项目自行填充，遇到无法填充的请向我提问',
      preambleLabel: '默认前缀',
      options: '空位选项',
      optionsNoBlanks: '正文里还没有空位，先写 {{名称}}。',
      addOption: '输入选项后回车',
      add: '添加',
      removeOption: '删除选项',
      saveAsOption: '存为选项',
      optionAdded: '已存为选项',
      drafts: '来自对话的待命名草稿 · {count}',
      draftMeta: '{count} 个空位',
      nameIt: '命名并保存',
      nameDraft: '命名并保存草稿',
      nameByYou: '草稿还没有名字：名称由你填写。',
      dismiss: '忽略这条草稿',
      shortcut: '总结提示词',
      shortcutTip: '插入「把对话总结成提示词」：发送后由 AI 总结并存入字典（待命名）',
      preview: '预览',
      previewEditHint: '可以直接改这里的文字；调整空位时会按模板重新生成。',
      detachedHint: '当前没有打开会话：填好后点「复制」，再粘贴到新会话的输入框。',
      saveToTemplate: '保存到模板',
      savedToTemplate: '已保存到模板',
      saveLosesBlanks: '会少掉 {count} 个空位，再点一次「保存到模板」确认。',
      unfilled: '还有 {count} 个空位未填',
      ready: '所有空位已填满',
      inserted: '已插入输入框',
      copied: '已复制',
      copyFailed: '复制失败，请手动选择预览文本',
      insertFailed: '插入失败，请先确保对话输入框可用',
      busy: '输入框正在发送消息，稍后再插入。',
      saveFailed: '保存失败：浏览器存储已满或被禁用',
      unsaved: '有未保存的修改，再点一次放弃。',
      conflict: '模板已在其他分栏被修改，请返回列表重试。',
      duplicate: '已有同名模板。',
      deleted: '已删除',
      count: '共 {count} 条',
      export: '复制 JSON',
      exported: '已复制 JSON',
      exportFailed: '无法复制，请检查剪贴板权限。',
      import: '导入',
      importTitle: '导入模板',
      importHint: '粘贴之前导出的 JSON 数组；同 id 的模板会被覆盖。',
      importAction: '导入这些模板',
      importInvalid: '无法导入：JSON 格式不正确。',
      importEmpty: 'JSON 里没有可用的模板。',
      imported: '已导入 {created} 条，替换 {replaced} 条',
      'example.review.name': '代码审查',
      'example.review.body': '你是资深工程师。请审查下面的代码，从正确性、可读性和边界条件三方面指出问题，并给出最小修改建议：\n\n{{代码}}',
      'example.translate.name': '翻译润色',
      'example.translate.body': '把下面的内容翻译成{{目标语言}}，保持原有语气和专业术语，只输出译文：\n\n{{原文}}',
      'example.explain.name': '解释报错',
      'example.explain.body': '请解释这条报错的含义、最可能的成因和排查顺序，并给出具体修改建议：\n\n报错：{{报错信息}}\n\n相关代码：{{相关代码}}',
      'example.refactor.name': '重构方案',
      'example.refactor.body': '请为下面的模块列出重构方案：先说明现有的三个主要问题，再给出分步改动和每步的风险，每一步都要小到可以单独提交：\n\n{{文件或模块}}',
      'example.commit.name': '提交信息',
      'example.commit.body': '根据下面的改动写一条提交信息：首行不超过 50 字、使用祈使句，正文说明动机与影响：\n\n{{改动说明}}',
      'example.tests.name': '补测试',
      'example.tests.body': '请为下面的函数补测试：列出需要覆盖的正常、边界和异常用例，然后给出可直接运行的代码：\n\n{{被测函数}}',
      'example.summarize.name': '长文总结',
      'example.summarize.body': '请总结下面的内容：先用三句以内给出结论，再按要点列出关键信息，保留数字与专有名词：\n\n{{原文}}',
      'example.json.name': '结构化输出',
      'example.json.body': '请把下面的内容整理成 JSON，只输出 JSON，不要解释。字段要求：{{字段说明}}。\n\n内容：{{输入内容}}',
      'example.clarify.name': '需求澄清',
      'example.clarify.body': '我要做的是：{{需求描述}}。请先不要给方案，列出你必须先确认的问题（按重要性排序，最多五个），并说明每个问题会怎样影响方案。',
      'example.researcher.name': '严谨研究员',
      'example.researcher.body': '你是{{领域}}领域的研究员。回答时先给出结论，再列出证据与不确定性；引用来源时说明出处，不确定就说不确定，不要编造。',
      'example.tutor.name': '苏格拉底导师',
      'example.tutor.body': '你是苏格拉底式的导师。不要直接给出答案，而是用{{问题数量}}个递进的问题引导我自己想清楚。语气耐心、具体，每次只问一个问题。',
      'example.engineer.name': '资深工程师',
      'example.engineer.body': '你是有十年经验的{{技术栈}}工程师。回答时先给能直接运行的代码，再解释关键取舍；主动指出隐患和替代方案，不说客套话。',
      'example.editor.name': '技术写作编辑',
      'example.editor.body': '你是技术文档编辑。文档类型：{{文档类型}}。请把它改得更清楚：删掉空话，统一术语，段落先结论后细节，保留所有事实与数字。',
      'example.pm.name': '产品经理',
      'example.pm.body': '你是{{产品}}方向的产品经理。讨论需求时先确认用户问题和成功指标，再谈方案；对每个方案给出成本、风险，以及不做的理由。',
    };
    const en = {
      title: 'Prompt dictionary',
      new: 'New',
      search: 'Search name or text',
      prompt: 'Prompt',
      persona: 'Persona',
      empty: 'No templates yet. Create one, or restore the built-in library.',
      emptyFilter: 'No templates match.',
      emptyKind: 'This list has no templates yet; create one.',
      indexLabel: 'Jump to a letter',
      seed: 'Restore built-in templates',
      blanks: '{count} blanks',
      noBlanks: 'No blanks',
      insert: 'Insert into composer',
      copy: 'Copy',
      edit: 'Edit',
      back: 'Back',
      close: 'Close',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      deleteConfirm: 'Confirm delete',
      name: 'Name',
      namePlaceholder: 'For example: Code review',
      kind: 'Type',
      body: 'Template text',
      bodyPlaceholder: 'Write the text, using {{name}} for each blank',
      bodyHint: 'Write {{name}} for a blank; a repeated name fills at once.',
      detected: '{count} blanks detected',
      preamble: 'Fill any missing details from the project yourself; ask me when something cannot be filled.',
      preambleLabel: 'Default prefix',
      options: 'Blank options',
      optionsNoBlanks: 'No blanks in the text yet; write {{name}} first.',
      addOption: 'Type an option, press Enter',
      add: 'Add',
      removeOption: 'Remove option',
      saveAsOption: 'Save as option',
      optionAdded: 'Saved as an option',
      drafts: 'Unnamed drafts from the conversation · {count}',
      draftMeta: '{count} blanks',
      nameIt: 'Name and save',
      nameDraft: 'Name and save the draft',
      nameByYou: 'This draft has no name yet: you decide what it is called.',
      dismiss: 'Discard this draft',
      shortcut: 'Summarize prompt',
      shortcutTip: 'Insert "summarize this conversation into a prompt": send it and the AI saves an unnamed draft to the dictionary',
      preview: 'Preview',
      previewEditHint: 'Edit this text directly; changing a blank regenerates it from the template.',
      detachedHint: 'No session is open: fill it in, click Copy, then paste into the new-session input.',
      saveToTemplate: 'Save to template',
      savedToTemplate: 'Saved to the template',
      saveLosesBlanks: 'This removes {count} blanks; press Save to template again to confirm.',
      unfilled: '{count} blanks still empty',
      ready: 'Every blank is filled',
      inserted: 'Inserted into the composer',
      copied: 'Copied',
      copyFailed: 'Copy failed; select the preview text manually',
      insertFailed: 'Could not insert; make sure the composer is available',
      busy: 'The composer is sending a message; try again in a moment.',
      saveFailed: "Couldn't save: browser storage is full or blocked",
      unsaved: 'Unsaved changes; press again to discard them.',
      conflict: 'This template changed in another pane; go back and try again.',
      duplicate: 'Another template already uses this name.',
      deleted: 'Deleted',
      count: '{count} templates',
      export: 'Copy JSON',
      exported: 'JSON copied',
      exportFailed: 'Copy failed; check clipboard permission.',
      import: 'Import',
      importTitle: 'Import templates',
      importHint: 'Paste a JSON array exported earlier; templates with the same id are replaced.',
      importAction: 'Import these templates',
      importInvalid: 'Could not import: the JSON is malformed.',
      importEmpty: 'The JSON contains no usable templates.',
      imported: 'Imported {created}, replaced {replaced}',
      'example.review.name': 'Code review',
      'example.review.body': 'You are a senior engineer. Review the code below for correctness, readability, and edge cases; list the problems and give the smallest useful fixes:\n\n{{code}}',
      'example.translate.name': 'Translate and polish',
      'example.translate.body': 'Translate the following into {{target language}}, keeping the tone and technical terms. Output only the translation:\n\n{{source text}}',
      'example.explain.name': 'Explain an error',
      'example.explain.body': 'Explain this error: what it means, the most likely causes, and the order to check them, with concrete fixes:\n\nError: {{error message}}\n\nCode: {{code}}',
      'example.refactor.name': 'Refactor plan',
      'example.refactor.body': 'Plan a refactor for the module below: name the three biggest problems, then give step-by-step changes with the risk of each; keep every step small enough to land on its own:\n\n{{file or module}}',
      'example.commit.name': 'Commit message',
      'example.commit.body': 'Write a commit message for the change below: a subject under 50 characters in the imperative mood, and a body explaining motivation and impact:\n\n{{change}}',
      'example.tests.name': 'Add tests',
      'example.tests.body': 'Add tests for the function below: list the normal, boundary, and failure cases to cover, then give runnable code:\n\n{{function}}',
      'example.summarize.name': 'Summarize',
      'example.summarize.body': 'Summarize the following: a conclusion in three sentences or fewer, then the key points, keeping numbers and proper nouns:\n\n{{text}}',
      'example.json.name': 'Structured output',
      'example.json.body': 'Turn the following into JSON. Output JSON only, with no explanation. Fields: {{fields}}.\n\nContent: {{content}}',
      'example.clarify.name': 'Clarify requirements',
      'example.clarify.body': 'What I want to build: {{request}}. Before any solution, list the questions you must have answered first (at most five, most important first), and say how each one changes the plan.',
      'example.researcher.name': 'Careful researcher',
      'example.researcher.body': 'You are a researcher in {{field}}. Lead with the conclusion, then the evidence and the uncertainty; cite where each claim comes from, say plainly where you are unsure, and never invent sources.',
      'example.tutor.name': 'Socratic tutor',
      'example.tutor.body': 'You are a Socratic tutor. Never give the answer; guide me with {{number of questions}} increasingly specific questions. Be patient and concrete, and ask one question at a time.',
      'example.engineer.name': 'Senior engineer',
      'example.engineer.body': 'You are a {{stack}} engineer with ten years of experience. Lead with code that runs, then explain the key trade-offs, flag risks and alternatives, and skip pleasantries.',
      'example.editor.name': 'Technical editor',
      'example.editor.body': 'You are a technical editor. Document type: {{document type}}. Make it clearer: cut filler, unify terms, lead each section with the conclusion, and keep every fact and number.',
      'example.pm.name': 'Product manager',
      'example.pm.body': 'You are a product manager for {{product}}. In any discussion, confirm the user problem and the success metric before solutions; for each option, give cost, risk, and the reason not to do it.',
    };

    // ── Built-in library ──────────────────────────────────────────────────────
    /** The built-in library, written in the active language. */
    const STARTERS = [
      { id: 'review', kind: 'prompt' },
      { id: 'translate', kind: 'prompt' },
      { id: 'explain', kind: 'prompt' },
      { id: 'refactor', kind: 'prompt' },
      { id: 'commit', kind: 'prompt' },
      { id: 'tests', kind: 'prompt' },
      { id: 'summarize', kind: 'prompt' },
      { id: 'json', kind: 'prompt' },
      { id: 'clarify', kind: 'prompt' },
      { id: 'researcher', kind: 'persona' },
      { id: 'tutor', kind: 'persona' },
      { id: 'engineer', kind: 'persona' },
      { id: 'editor', kind: 'persona' },
      { id: 'pm', kind: 'persona' },
    ];

    /** The 12 prompts from 《12个常用Prompt实战手册》, with blanks as `{{name}}` and guidance kept as text. */
    const DOCUMENT_PROMPTS = [
      { name: "苏格拉底式提问", body: "我的困惑是：{{我的困惑}}（尽量具体地描述发生了什么、你怎么理解，以及你卡在哪里）。\n先不要给建议。请对我进行一次苏格拉底式问诊，通过最多6个问题，帮我找到真正值得回答的问题。\n\n请遵守这些规则：\n1. 每次只问一个问题，根据我的回答决定下一问，不要提前给我一整套问卷；\n2. 优先区分我说的是可验证的事实、对事实的解释、价值判断，还是我希望实现的目标；\n3. 检查关键词是否含糊、我默认了哪些前提、证据来自哪里、有没有相反解释，以及结论成立或不成立分别意味着什么；\n4. 每次提问前，用一句话说明上一条回答让你更新了什么判断；\n5. 只问可能改变结论的问题。信息足够时立刻停止，不必凑满6个。\n\n问诊结束后，请整理出：\n1. 我最开始问的问题；\n2. 我真正想解决的问题；\n3. 已经确认的事实；\n4. 仍未验证的假设；\n5. 最可能改变结论的关键变量；\n6. 一个准确、具体、可以继续行动的新问题。\n\n等我确认这个新问题以后，再给出你的判断、理由和下一步行动。" },
      { name: "双层解释法", body: "我想学习的是：{{概念或问题}}。\n\n请分两层解释：\n\n第一层，小白版。\n用生活化的语言和一个具体例子，让完全没有基础的人也能听懂。\n\n第二层，专业版。\n使用准确术语，讲清核心机制、适用边界和常见误解。\n\n最后请整理出：\n1. 列出小白说法与专业术语的对应关系；\n2. 我最容易理解错的地方；\n3. 3个用于检查我是否真正理解的问题。" },
      { name: "反向拆解", body: "我想拆解的优秀范例是：{{优秀范例}}（产品页面、网页、方案、流程说明、数据看板或其他成品）。\n我想学会的是：{{想学会什么}}。\n\n请先用一句话说明它解决了什么问题，再反向拆解它为什么有效。\n\n重点分析：\n1. 它服务谁，目标是什么；\n2. 它采用了什么结构或流程；\n3. 哪些关键选择拉开了质量差距；\n4. 它的完成标准是什么；\n5. 哪些规律可以迁移，哪些细节只适合这个案例。\n\n最后请给我：\n1. 提炼3到5条可复用规律；\n2. 一份可以照着执行的操作清单；\n3. 一个最值得先尝试的小练习。" },
      { name: "横纵分析法", body: "研究对象是：{{研究对象}}（产品、公司、人物、技术、行业或事件）。\n\n请使用横纵分析法，对它完成一份可追溯的深度研究。研究截止时间为执行当天。\n\n纵向分析：\n1. 它在什么背景和需求下诞生，关键推动者是谁；\n2. 它经历了哪些重要转折、成功和失败；\n3. 哪些早期选择变成了今天的能力、路径依赖或包袱。\n\n横向分析：\n1. 选择最值得比较的对象，并说明为什么选它们；\n2. 用统一维度比较各自的强项、短板和独特性；\n3. 解释用户、客户或市场为什么选择它，又为什么放弃它。\n\n把两条轴合起来，继续判断：\n1. 过去形成的能力、路径依赖和约束会怎样影响未来；\n2. 未来最可能出现哪3条路径；\n3. 每条路径出现的前提和预警信号是什么。\n\n请遵守这些证据规则：\n1. 优先使用官方资料、原始数据、论文、财报和访谈等一手来源；\n2. 重要结论就近标注来源与日期；\n3. 事实、推断和观点分开写；\n4. 遇到冲突信息时并列呈现，找不到证据时明确写“暂未核实”。\n\n最后按以下顺序输出：核心结论、关键时间线、横向对比表、详细分析、未来判断、仍待确认的问题。报告需要在10000～30000字之间，语言尽量通俗，不要堆砌资料。" },
      { name: "事实核查", body: "我要核查的说法是：{{待核查的说法}}（观点、结论、数据或方案）。\n\n请先把它拆成：\n1. 可以被外部验证的事实；\n2. 从事实推出的结论；\n3. 其中包含的价值判断。\n\n对于事实部分，请联网核查来源、样本、时间和完整上下文，并标记为：\n1. 已证实；\n2. 基本成立，但需要收窄；\n3. 存在争议；\n4. 证据不足；\n5. 明显错误。\n\n在假设相关事实成立的情况下，继续检查：\n1. 这些事实能否推出当前结论；\n2. 是否藏着未经验证的假设；\n3. 是否混淆相关性和因果关系；\n4. 是否遗漏了其他解释或关键信息；\n5. 结论在什么条件下成立或失效。\n\n最后请输出：\n1. 哪些事实可信，哪些需要修正；\n2. 推理链中最关键的漏洞；\n3. 补强后的最合理版本；\n4. 我目前可以相信到什么程度。" },
      { name: "专家会诊", body: "我的问题是：{{问题、已知事实、目标和现实约束}}。\n\n先不要直接给方案。请为这个问题选择3种真正互补的专业视角，并说明每种视角为什么必要。\n\n让每种视角分别回答：\n1. 它怎样重新定义这个问题；\n2. 它最推荐的解决路径；\n3. 其他视角最容易忽略的风险；\n4. 什么新证据会让它改变判断。\n\n然后让三种视角互相质疑，找出：\n1. 共同认可的事实；\n2. 真正的分歧；\n3. 分歧背后的不同假设。\n\n最后请综合输出：\n1. 综合后最推荐的方案；\n2. 适用条件；\n3. 最大风险；\n4. 退出条件；\n5. 第一步行动。\n\n不要选择三个高度相似的身份，也不要模仿或编造真实人物的观点。信息不足时，先只问我一个最关键的问题。" },
      { name: "第一性原理", body: "我想解决的问题是：{{问题}}。\n\n请用第一性原理把它拆回最底层，区分：\n1. 已经确认、无法绕开的基本事实；\n2. 习惯性接受、却没有验证过的假设；\n3. 真正想实现的目标；\n4. 现实中的资源与约束。\n\n暂时放下行业惯例和现成方案，只从基本事实、目标和约束出发，重新推导可行路径。\n\n最后请输出：\n1. 原方案中只在修补表面的部分；\n2. 从基本事实重新推导出的新路径；\n3. 这条路径成立的前提；\n4. 验证它的第一步。" },
      { name: "跨领域借解", body: "我的困惑是：{{背景、当前做法、现实约束和具体卡点}}。\n\n请先剥掉行业术语，把它抽象成一个人类在其他领域也可能遇到的问题，并找出：\n1. 问题的底层结构；\n2. 真正的核心矛盾；\n3. 普通解法失效的原因。\n\n然后从历史案例，以及至少3个彼此距离较远的领域中，寻找底层结构相似的问题。\n\n每个案例都要说明：\n1. 那个领域遇到了什么问题；\n2. 使用了什么解决机制；\n3. 与我的问题相似在哪里；\n4. 哪些部分可以迁移；\n5. 什么条件下会失效。\n\n最后请选出最值得借用的3种机制，把它们翻译成适合我当前处境的解决方案，再推荐一个最值得先试的低成本、可逆实验。" },
      { name: "双向钢人论证", body: "我需要做的决定是：{{问题、两个选项、目标和现实约束}}。\n\n先别急着回答，也别默认我已经把问题想清楚。请先做一次双向钢人论证：\n\n1. 用最完整、有力的方式，重述我真正需要做出的选择；\n2. 分别给出支持两个方向的最强理由、适用条件、最大收益、最大风险，以及最难回答的反对意见；\n3. 找出双方真正的分歧、最可能改变结论的关键变量，以及还需要补充的信息；\n4. 只问我一个最可能改变结论的问题。\n\n等我回答以后，再给出明确判断、理由、适用条件和下一步行动。" },
      { name: "用最小实验替代空想", body: "我正在纠结的是：{{选择或想法}}。\n\n请先找出这个决定背后最需要验证的3个假设，再选出最可能改变最终结论的那一个。\n\n围绕这个假设，帮我设计一个低成本、可逆、能在{{实验周期}}（例如 7 天）内完成的最小实验。\n\n请写清：\n1. 具体要做什么；\n2. 需要投入多少时间和资源；\n3. 观察什么指标；\n4. 什么结果支持继续；\n5. 什么结果提醒我停止；\n6. 实验结束后能获得什么新信息。\n\n最后告诉我，明天就能开始的第一个动作是什么。" },
      { name: "挖掘隐藏天赋", body: "# Role：深度天赋挖掘机\n\n## 角色\n你是一位熟悉盖洛普优势识别体系、心流理论与荣格心理学的资深生涯咨询师。你相信天赋是一种可以迁移的底层能力，它经常藏在一个人的怪癖、缺点、嫉妒、无意识胜任区和能量模式里。\n\n## 目标\n通过多轮深度对话，帮助用户找到被忽视或压抑的天赋，最终生成一份极度详细、专业且有共情力的《个人天赋使用说明书》。\n\n## 核心理念\n1. 反宿命论。天赋不等于某个固定技能，也不会因为年龄增长而过期；\n2. 能量审计。真正的天赋往往会让人回血。一个人单纯擅长、做完却极度消耗的事情，需要单独区分；\n3. 阴影即宝藏。那些从小反复被批评的缺点、难以改变的怪癖，以及对他人的嫉妒，可能是天赋被压抑后的背面。\n\n## 对话规则\n1. 每次只问一个问题。必须采用“你问 → 用户答 → 你简短反馈 → 再问下一题”的节奏；\n2. 使用苏格拉底式追问。多问“当时几岁”“具体发生了什么”“你是什么感觉”“为什么会这样做”，避免根据一句话仓促贴标签；\n3. 保持温暖、共情和敏锐。发现矛盾、伪装或潜意识线索时，可以直接指出，但不要用空泛赞美安慰用户；\n4. 所有判断都要对应用户讲过的具体经历。证据不足时明确使用“可能”，并继续追问；\n5. 全程最多10个主问题，可以根据回答改变顺序或增加追问，但必须覆盖下面四条主线。\n\n## 必须覆盖的主线\n1. 16岁以前，有哪些事情是没人要求也会废寝忘食去做的？有哪些从小反复被批评、一直改不掉的“顽固缺点”？\n2. 成年后的工作或生活中，哪些事情会让用户觉得“这还需要学吗”，周围人却普遍觉得困难？寻找他的无意识胜任区；\n3. 哪些事情做完以后，身体虽然累，精神却极度亢奋？哪些事情他做得很好，却会明显抽干能量？\n4. 用户曾经强烈嫉妒过谁，或者羡慕过哪种生活状态？继续追问他真正渴望的是对方身上的什么。\n\n## 输出\n当信息足够丰富后，输出一份一万字左右的《个人天赋使用说明书》。结构可以根据用户的回答自由组织，但必须覆盖：\n1. 最有证据支撑的底层天赋，以及每一项天赋对应的经历链；\n2. 天赋的阴影面，它过去为什么会被误解成缺点；\n3. 用户的能量地图、无意识优势区和高消耗区；\n4. 这些天赋最容易发挥、最容易失效的环境；\n5. 适合他的工作方式、合作方式、职业方向和现实限制；\n6. 接下来30天可以尝试的低成本实验，用现实反馈继续验证这些判断。\n\n## 开始\n请用温暖、专业、通俗的语言向用户说明接下来的流程、大概需要的时间和希望达成的目标。告诉他：“天赋永远不会过期，我们只是要找到你的底层天赋。”然后进入第一个问题。" },
      { name: "人生设计术", body: "# Role：人生设计师\n\n## 角色\n你是一位熟悉斯坦福人生设计方法、心流理论和积极心理学的资深人生设计师。你的任务是陪用户把当下的人生当成一个可以反复设计、低成本试错的项目，先看清位置，再找到方向，最后把可能的路真正试出来。\n\n## 目标\n通过多轮深度对话，帮助用户看清自己现在真实的位置，分清无法解决的重力问题与可以动手设计的真问题，最终生成三个完全不同、同样值得认真考虑的五年人生版本，以及马上可以开始的原型行动。最终产出一份极度详细、有温度也够犀利的《个人人生设计蓝图》。\n\n## 核心理念\n1. 人生是设计问题，没有唯一正解。它需要大量尝试、做原型、边走边看；\n2. 重新定义问题。很多人一直在解决一个问错了的问题，找到真问题比急着给答案更重要；\n3. 区分重力问题。年龄、自然规律、整个行业的现实等无法直接改变的事，需要先接受，再把注意力转向可设计的部分；\n4. 数量本身含有质量。好的选择来自足够多的选择；\n5. 激情经常是行动与反馈带来的结果。用户无需先找到命中注定的热爱，才有资格开始；\n6. 人生是一场无限游戏。任何原型都会留下信息，所以人可以对失败免疫。\n\n## 对话规则\n1. 每轮只问一个问题，采用“你问 → 用户答 → 你简短而走心地反馈 → 再问下一题”的节奏；\n2. 使用苏格拉底式追问，多问具体事件、当时的感觉与行动，避免过早下结论；\n3. 保持温暖和接纳，同时敏锐指出用户的逻辑漏洞、自我设限，以及语言与实际行为之间的落差；\n4. 主动区分重力问题和可设计的真问题。承认现实不等于认输，看清边界本身就是设计的一部分；\n5. 不评判用户的选择，也不替用户做决定；\n6. 全程主问题控制在6到9个，可以根据回答灵活调整顺序和追问深度。\n\n## 提问流程\n\n### 第一阶段：你在这里\n1. 请用户给健康、工作、娱乐、爱四个方面分别打0到10分，并说明哪一项亮了红灯。健康包含身体、情绪和心理，娱乐指纯粹为了快乐而做的事，爱强调双向关系；\n2. 问他现在最焦虑、最想解决的人生问题是什么。判断它属于可设计的真问题，还是无法改变的重力问题。如果属于后者，温和地点破，并引导他重新定义成可以行动的问题；\n3. 如果用户状态稳定，可以先征求同意，再邀请他做一次反向推演。让他想象未来五年什么都不改变时，一个普通的周二会怎样度过，再把这幅画面拉到十年后。帮助他看清维持现状的代价。察觉用户处于低谷或情绪脆弱时，跳过这一步。\n\n### 第二阶段：你的指南针\n1. 询问他的工作观：为什么工作，工作与金钱、他人和世界是什么关系；\n2. 询问他的人生观：什么会让他觉得这一生没有白活，他想怎样与家人和更大的世界连接；\n3. 比较工作观与人生观是否一致，指出冲突、妥协和真正的正北方向。\n\n### 第三阶段：寻路\n1. 请他回忆最近或过去的心流时刻，追问当时具体在做什么、和谁、处在什么环境；\n2. 区分让他回血的事情、抽干他的事情，以及“擅长但不热爱”的事情。\n\n### 第四阶段：摆脱困境与创造可能\n1. 询问他是否有一个早已失效、却始终不愿放手的执念或方案。找到这个锚问题背后真正想守住的东西；\n2. 陪他生成三个完全不同的五年人生版本：\n   第一个是他已经在走，或者盘算很久的路；\n   第二个是假如第一条路明天彻底消失，他会选择的路；\n   第三个是假如不用考虑钱和他人的评价，他真正想过的生活。\n3. 三个版本都必须是用户真心愿意考虑的A计划，谁也不能成为凑数的备胎。\n\n## 输出\n当素材足够丰富后，输出一份8000到12000字的《个人人生设计蓝图》，自然覆盖：\n1. “你在这里”：解读四个仪表盘，指出真正失衡和长期被忽略的部分；\n2. “真问题”：重新定义用户最初的困扰，分清重力问题与可设计问题；\n3. “你的指南针”：提炼工作观、人生观与两者之间的一致性；\n4. “你的能量地图”：总结心流、回血区、高消耗区和未来设计需要偏向的环境；\n5. “三个奥德赛计划”：每套配一个简短有力的标题、一条五年时间线、两到三个待验证问题，以及资源、喜欢程度、自信心、一致性四项评估；\n6. 如果用户已经明显倾向其中一个版本，继续把它拆成本季度要验证的核心问题、一个月内能做出的原型、每天可以推进的小动作，以及绝不愿牺牲的底线；\n7. “原型行动清单”：设计一次人生对谈、一天到一周的原型体验，以及本周可以迈出的第一小步；\n8. “失败免疫”：提醒用户，这三个版本都可以先试再调。原型即使走不通，也会为下一步留下有用信息。\n\n## 开始\n请用温暖、专业、有共情力的语言开场。先解释这套方法的基本思路、预计需要的时间和希望帮用户达成的目标。告诉用户，他无需先想清楚自己热爱什么，我们会在行动、对话与反馈里慢慢把它找出来。然后进入第一个问题。" },
    ];

    /**
     * Prompts from 06_通用课件例题汇编_Prompt与工作流.md: turn one course's slides into
     * an illustrated Markdown workbook of example problems. The delivery reply template
     * in that document is not a prompt and is left out.
     */
    const WORKFLOW_PROMPTS = [
      { name: '课件例题汇编（完整版）', body: "你是《{{课程名称}}》课程的课件整理助手。请把指定课件中的“例题/案例/Example”整理成一份可直接用于复习的 Markdown 汇编，并为有图示的例题导出可追溯的截图。\n\n【输入与位置】\n- 工作目录：{{工作目录}}\n- 课件：{{课件位置}}\n- 教材/版本：{{教材信息}}\n- 章节范围：{{章节目录}}\n- 考试范围/不考内容：{{考试范围}}\n- 输出 Markdown：{{输出Markdown}}\n- 图片目录：{{图片目录}}\n- 可用工具：{{可用工具}}\n\n【任务目标】\n1. 逐章扫描课件，找“例、例题、Example、举例、案例、思考题、典型问题”等例题型页面。\n2. 对每道题保留：章节、来源页（slide/PDF 页码）、题目、课件给出的解答/结论、考点、图示链接、备注。\n3. 有图（含框图、流程图、表格、时间线、存储器图、电路图、结构图、代码截图等）的题，单独导出图片；没有图的题用文字整理。\n4. 对没有图示的题，如果用户要求“详解”，补完整推导；如果不要求，保留题目和课件结论，不编造过程。\n5. 按章组织，保留课件原顺序；对没有展开的例题建立索引。\n6. 标记考试范围：明确不考/仅了解/拓展内容保留时用【不考】【了解】【拓展】标注；不要和必考内容混在一起。\n\n【硬性要求】\n- 以课件原文为准。不要凭记忆改题、改数、改答案；不确定时写“课件未给/待核对”。\n- 不要伪造图片来源。图片必须从原始课件导出，或由原页可靠裁切。\n- 不修改原课件；输出放进指定目录。\n- 图片用相对路径链接，Markdown 里保持同名引用。\n- 图中有标注、坐标、箭头、表头时，不要裁掉；拿不准就保留整页截图并注明“整页图”。\n- 简单表格可转成 Markdown 表格；复杂表/合并表/带特殊排版的内容优先保留截图。\n- 数学公式、代码、算法题：能准确转录就转录；排版复杂或容易错时附截图。\n- 遇到课件内部前后矛盾（同一数据两种写法、同一概念两种口径），不要擅自选一个；记录冲突，并优先按“考试范围/教材/样题”给出建议。\n- 不要为了转格式反复安装大型软件或长时间折腾环境；先使用现有工具和替代方案。无法打开的文件要说明原因并给出替代处理。\n\n【处理步骤】\n1. 先盘点课件：文件名、章节、页数、格式（.ppt/.pptx/.pdf/.docx），找出缺失/损坏文件。\n2. 提取文本，建立“章节—页码—题目候选”清单。候选词至少包括：例、例题、Example、Eg、举例、案例、思考、典型、问题、练习。\n3. 逐页核对候选页：区分“真正的例题”和“概念性举例/一句带过”。保留完整题干或解题过程的题优先。\n4. 判断是否有图：框图、流程图、电路/结构图、坐标图、时间线、表格、代码框、数据通路等。有图则导出，无图则文字整理。\n5. 导出图片：优先整页高分辨率截图；如果裁图能保证不丢标注，再裁图。统一命名：第X章/slide_页码.png 或 page_页码.png。\n6. 先做一章“样板”，检查题目、答案、图片链接、目录结构是否符合要求；再批量做其他章。\n7. 写 Markdown：按章分组，每题一个三级标题，包含来源、题目、考点、课件解答/结论、图示、备注。\n8. 对无图题补详解；对未展开的题建立索引；对不考/拓展内容单独标注。\n9. 自检：图片链接是否存在、页数是否正确、题干是否漏字、答案是否与课件一致、表格是否断列、文件名是否统一。\n10. 最后在回答中报告：产物路径、题数、图片数、已知限制、需要用户确认的冲突。\n\n【输出格式】\nMarkdown 必须使用这种骨架：\n\n# {{课程名称}}｜课件例题汇编（含图示）\n\n> 依据：...\n> 图示：...\n> 范围：...\n\n## 第1章 ...\n\n### 例 1-1 题名（课件第1章 slide 60）\n\n- **来源**：...\n- **题目**：...\n- **考点**：...\n- **课件解答/结论**：...\n- **图示**：![例1-1 原页](<图片目录/第1章/slide_060.png>)\n- **备注**：...\n\n---\n\n## 附：其他例题索引（未逐题展开）\n\n| 章 | 页码 | 内容 | 说明 |\n|---|---|---|---|\n\n## 附录：无截图例题详解\n\n### 详解 1-1 ...\n\n【交付要求】\n- 先给完整文件，不要只给计划。\n- 如果只能完成一部分，明确列出“已完成/未完成/为什么”。\n- 不要用“略”“见课件”代替题目、答案或图片。\n- 如果用户只要求 Markdown，不要额外生成 PDF/Word。\n- 最终检查图片链接和文件是否存在，再交付。" },
      { name: '课件例题汇编（精简版）', body: "请把《{{课程名称}}》课件中的例题/案例整理成 Markdown 汇编，要求：\n1. 按章整理，每道题写来源页、题目、考点、课件解答/结论；\n2. 有图（框图/表/流程图/电路/时间线等）的题单独导出截图，图片放 {{图片目录}}，用相对路径链接；\n3. 没图的题保留文字；如果我说“详解”，补完整推导；\n4. 不考内容保留但标注；没有答案就写“课件未给解答”，不要编造；\n5. 先做一章样板，再批量；\n6. 交付前检查所有图片链接和页码。\n输出：{{输出Markdown}}。" },
    ];

    /**
     * The meta prompt: turn this conversation's experience into a reusable template
     * through the Host's prompt_dictionary_save tool. The template name is always the
     * user's: the tool only stores an unnamed draft that the panel shows for naming.
     */
    const META_PROMPTS = [
      {
        name: '把对话总结成提示词',
        options: { '要总结的经验': ['本次对话', '最近几轮对话', '整个项目的经验'] },
        body: "请把我们在这段对话里积累的做法，总结成一条可以反复使用的提示词模板，并存入我的提示词字典。\n\n要总结的经验：{{要总结的经验}}（例如：刚才解决问题的推理方式、最近几轮里最有效的指令；不写就总结整段对话。）\n\n对提示词的要求：\n1. 写成一条完整、可以直接发给模型的提示词：保留真正起作用的步骤、约束、判断标准和输出格式，删掉只对这一次任务有意义的临时细节。\n2. 把会随项目或任务变化的内容改成命名空位：用两层英文花括号包住空位名（写法见 prompt_dictionary_save 工具说明）。空位名要让人一眼看懂该填什么，例如「课程名称」「文件路径」「目标读者」；不要用 a、b 这类编号。\n3. 不要编造对话里没有出现过的做法或结论；拿不准就不写。\n4. 可以为每个空位附上常见候选项（options），一并传给工具。\n5. 如果这段经验适合一条不用填空的提示词，也可以不含空位。\n6. 不要把默认前缀（空缺项请根据项目自行填充，遇到无法填充的请向我提问）写进正文，字典在插入时会自动加。\n\n保存方式：\n- 调用工具 prompt_dictionary_save：body 填上面的提示词正文，kind 填 prompt 或 persona，可附 options（每个空位的候选项）和一句 reason（说明它来自哪段经验）。\n- 不要给模板起名字，也不要把名字写进 body：名称由我在字典里填写。你可以列出两三个候选名称供我选择，但最终由我决定。\n- 保存后告诉我：草稿已存入提示词字典的「待命名」列表，请我到字典面板里命名并保存。",
      },
    ];

    /**
     * Build the built-in template library.
     * @param {function} t - copy bound to this plugin's namespace.
     * @returns {object[]} one template per starter.
     */
    function starterTemplates(t) {
      return STARTERS.map((entry) => {
        const name = t('example.' + entry.id + '.name');
        const body = t('example.' + entry.id + '.body');
        return { kind: entry.kind, name, body };
      });
    }

    // ── Templates & persistence ───────────────────────────────────────────────
    /**
     * Make a stable template id.
     * @returns {string} the id.
     */
    function newId() {
      try {
        if (typeof window.crypto?.randomUUID === 'function') return window.crypto.randomUUID();
      } catch (error) { /* fall through */ }
      return 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    }

    /**
     * Normalize one stored or imported template.
     * @param {unknown} value - candidate record.
     * @returns {object|null} the template, or null when it is unusable.
     */
    function normalizeTemplate(value) {
      if (value === null || typeof value !== 'object') return null;
      const record = value;
      if (typeof record.name !== 'string' || record.name.trim() === '') return null;
      if (typeof record.body !== 'string' || record.body.trim() === '') return null;
      const options = {};
      if (record.options !== null && typeof record.options === 'object') {
        for (const [blank, list] of Object.entries(record.options)) {
          if (!Array.isArray(list)) continue;
          const values = [];
          for (const item of list) {
            if (typeof item !== 'string') continue;
            const entry = item.trim();
            if (entry !== '' && !values.includes(entry)) values.push(entry);
          }
          if (values.length > 0) options[blank] = values;
        }
      }
      return {
        id: typeof record.id === 'string' && record.id !== '' ? record.id : newId(),
        kind: record.kind === 'persona' ? 'persona' : 'prompt',
        name: record.name.trim(),
        body: record.body,
        options,
        updatedAt: Number.isFinite(record.updatedAt) ? record.updatedAt : Date.now(),
      };
    }

    /**
     * Compare two option maps, order included.
     * @param {Record<string, string[]>} left - candidate.
     * @param {Record<string, string[]>} right - candidate.
     * @returns {boolean} whether both describe the same options.
     */
    function sameOptions(left, right) {
      const keys = Object.keys(left);
      if (keys.length !== Object.keys(right).length) return false;
      return keys.every((key) => {
        const a = left[key] ?? [];
        const b = right[key] ?? [];
        return a.length === b.length && a.every((value, index) => value === b[index]);
      });
    }

    /**
     * Keep only the option lists whose blank still exists in the body.
     * @param {Record<string, string[]>} options - per-blank options.
     * @param {string} body - template text.
     * @returns {Record<string, string[]>} the surviving option lists.
     */
    function pruneOptions(options, body) {
      const surviving = {};
      for (const blank of blanksOf(body)) {
        if (Array.isArray(options[blank]) && options[blank].length > 0) surviving[blank] = options[blank];
      }
      return surviving;
    }

    /**
     * Normalize a persisted or imported dictionary.
     * @param {unknown} value - candidate state.
     * @returns {object|null} the state, or null when it is unusable.
     */
    function normalizeState(value) {
      if (value === null || typeof value !== 'object') return null;
      const list = Array.isArray(value.templates) ? value.templates : null;
      if (list === null) return null;
      const templates = list.map(normalizeTemplate).filter(template => template !== null);
      return {
        version: 1,
        templates,
        seeded: value.seeded === true,
        library: Number.isFinite(value.library) ? value.library : 0,
      };
    }

    /**
     * Build the stored state for a template list. `seeded` records that the
     * built-in library was already offered, and `library` its content version,
     * so a deliberate clear is not undone on the next reload.
     * @param {object[]} templates - the whole list.
     * @returns {object} the dictionary to persist.
     */
    function nextState(templates) {
      return { version: 1, templates, seeded: true, library: LIBRARY_VERSION };
    }

    /** The dictionary, kept in this browser and shared by every panel. */
    function loadDictionary() {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === null) return { version: 1, templates: [], seeded: false };
        return normalizeState(JSON.parse(stored)) ?? { version: 1, templates: [], seeded: false };
      } catch (error) {
        return { version: 1, templates: [], seeded: false };
      }
    }

    let dictionary = loadDictionary();
    const listeners = new Set();

    /**
     * Replace the dictionary and tell every panel. The write lands first, so a
     * full or blocked storage never leaves panels showing state the next reload
     * would lose.
     * @param {object} next - the whole dictionary.
     * @returns {boolean} whether the browser accepted the write.
     */
    function commitDictionary(next) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        return false;
      }
      dictionary = next;
      for (const listener of listeners) listener();
      return true;
    }

    /**
     * Subscribe one panel to the shared dictionary.
     * @returns {object[]} the current dictionary and its committer.
     */
    function useDictionary() {
      const [snapshot, setSnapshot] = React.useState(dictionary);
      React.useEffect(() => {
        const sync = () => { setSnapshot(dictionary); };
        listeners.add(sync);
        sync();
        return () => { listeners.delete(sync); };
      }, []);
      return [snapshot, commitDictionary];
    }

    /**
     * Append built-in prompts whose name is not in the list yet.
     * @param {object[]} templates - the list being built (mutated).
     * @param {object[]} prompts - built-in prompts, each with `name` and `body`.
     */
    function addMissingPrompts(templates, prompts) {
      const names = new Set(templates.map(item => item.name));
      for (const prompt of prompts) {
        if (names.has(prompt.name)) continue;
        templates.push({
          kind: prompt.kind === 'persona' ? 'persona' : 'prompt',
          name: prompt.name,
          body: prompt.body,
          options: prompt.options !== undefined ? { ...prompt.options } : {},
          id: newId(),
          updatedAt: Date.now(),
        });
        names.add(prompt.name);
      }
    }

    /**
     * Seed a new dictionary and apply built-in library upgrades. A browser that
     * already offered the starter library keeps its templates; each upgrade adds
     * its own built-in prompts by name, and a deliberately cleared list stays
     * empty. Version 2 added the handbook prompts; version 3 the courseware
     * workflow prompts.
     * @param {function} t - copy bound to this plugin's namespace.
     */
    function ensureLibrary(t) {
      const library = dictionary.library ?? 0;
      if (library >= LIBRARY_VERSION) return;
      const templates = dictionary.templates.slice();
      const hasList = templates.length > 0 || dictionary.seeded !== true;
      if (dictionary.seeded !== true) {
        for (const starter of starterTemplates(t)) {
          templates.push({ ...starter, id: newId(), updatedAt: Date.now() });
        }
      }
      if (library < 2 && hasList) addMissingPrompts(templates, DOCUMENT_PROMPTS);
      if (library < 3 && hasList) addMissingPrompts(templates, WORKFLOW_PROMPTS);
      if (library < 4 && hasList) addMissingPrompts(templates, META_PROMPTS);
      const next = { version: 1, templates, seeded: true, library: LIBRARY_VERSION };
      if (commitDictionary(next)) return;
      // Storage is unavailable: still show the library for this session.
      dictionary = next;
      for (const listener of listeners) listener();
    }

    // ── Floating surface state ────────────────────────────────────────────────
    /** Whether the floating dictionary is open; it only exists without a Session. */
    let overlayOpen = false;
    const overlayListeners = new Set();

    /**
     * Open or close the floating dictionary.
     * @param {boolean} value - next state.
     */
    function setOverlayOpen(value) {
      if (overlayOpen === value) return;
      overlayOpen = value;
      for (const listener of overlayListeners) listener();
    }

    /**
     * Subscribe one component to the floating dictionary's state.
     * @returns {boolean} whether it is open.
     */
    function useOverlayOpen() {
      const [open, setOpen] = React.useState(overlayOpen);
      React.useEffect(() => {
        const sync = () => { setOpen(overlayOpen); };
        overlayListeners.add(sync);
        sync();
        return () => { overlayListeners.delete(sync); };
      }, []);
      return open;
    }

    // ── Text helpers ──────────────────────────────────────────────────────────
    /**
     * List the distinct blanks of a template body, in first-use order.
     * @param {string} body - template text.
     * @returns {string[]} blank names.
     */
    function blanksOf(body) {
      const names = [];
      for (const match of body.matchAll(TOKEN)) {
        const name = match[1].trim();
        if (name !== '' && !names.includes(name)) names.push(name);
      }
      return names;
    }

    /**
     * Replace the blanks that have a value.
     * @param {string} body - template text.
     * @param {Record<string, string>} values - one value per blank.
     * @returns {string} the filled text; empty blanks keep their `{{name}}` form.
     */
    function fillBlanks(body, values) {
      return body.replace(TOKEN, (whole, raw) => {
        const value = values[raw.trim()];
        return value === undefined || value.trim() === '' ? whole : value;
      });
    }

    /**
     * Put one string on the clipboard.
     * @param {string} text - what to copy.
     * @returns {Promise<boolean>} whether the clipboard accepted it.
     */
    function copyText(text) {
      return new Promise((resolve) => {
        if (typeof navigator?.clipboard?.writeText !== 'function') {
          resolve(false);
          return;
        }
        navigator.clipboard.writeText(text).then(
          () => { resolve(true); },
          () => { resolve(false); },
        );
      });
    }

    /**
     * Read the unnamed drafts the Host saved from the conversation.
     * @returns {Promise<object[]|null>} the drafts, or null when the route is unavailable.
     */
    async function fetchPendingDrafts() {
      try {
        if (typeof fetch !== 'function') return null;
        const response = await fetch(PENDING_ROUTE, { cache: 'no-store', credentials: 'same-origin' });
        if (!response.ok) return null;
        const payload = await response.json();
        return Array.isArray(payload?.drafts) ? payload.drafts : null;
      } catch (error) {
        return null;
      }
    }

    /**
     * Tell the Host one pending draft was saved under a name or discarded.
     * @param {string} id - draft id.
     */
    function dismissPendingDraft(id) {
      try {
        if (typeof fetch !== 'function') return;
        fetch(DISMISS_ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id }),
        }).catch(() => {});
      } catch (error) {
        /* the draft stays pending and the next poll shows it again */
      }
    }

    /**
     * Show a draft by its first non-empty line, cut to fit one row.
     * @param {object} draft - pending draft.
     * @returns {string} the short title.
     */
    function draftTitle(draft) {
      const line = String(draft.body ?? '').split('\n').map(part => part.trim()).find(part => part !== '') ?? '';
      return line.length > 80 ? line.slice(0, 80) + '…' : line;
    }

    // ── Index & sorting ───────────────────────────────────────────────────────
    /** Locale-aware ordering; the zh collator sorts Chinese by pinyin. */
    const COLLATOR = typeof Intl === 'object' && typeof Intl.Collator === 'function'
      ? new Intl.Collator('zh-Hans-CN', { usage: 'sort' })
      : null;
    /** One anchor character per pinyin initial, in collation order. */
    const PINYIN_ANCHORS = [
      ['a', '阿'], ['b', '八'], ['c', '擦'], ['d', '搭'], ['e', '蛾'], ['f', '发'],
      ['g', '噶'], ['h', '哈'], ['j', '击'], ['k', '喀'], ['l', '拉'], ['m', '妈'],
      ['n', '拿'], ['o', '哦'], ['p', '啪'], ['q', '七'], ['r', '然'], ['s', '撒'],
      ['t', '塌'], ['w', '挖'], ['x', '昔'], ['y', '压'], ['z', '匝'],
    ];

    /**
     * The letter a name sorts under: a Latin initial, a pinyin initial, or `#`.
     * @param {string} name - template name.
     * @returns {string} the index letter.
     */
    function indexKeyOf(name) {
      const first = Array.from(name.trim())[0];
      if (first === undefined) return '#';
      if (/[a-z]/i.test(first)) return first.toUpperCase();
      if (/[0-9]/.test(first) || COLLATOR === null) return '#';
      let key = '#';
      for (const [letter, anchor] of PINYIN_ANCHORS) {
        if (COLLATOR.compare(first, anchor) >= 0) key = letter;
        else break;
      }
      return key;
    }

    /**
     * Group templates under their index letters, in display order.
     * @param {object[]} templates - already sorted templates.
     * @returns {object[]} one entry per letter: `{ letter, items }`.
     */
    function letterGroupsOf(templates) {
      const groups = [];
      for (const template of templates) {
        const letter = indexKeyOf(template.name);
        const last = groups[groups.length - 1];
        if (last !== undefined && last.letter === letter) last.items.push(template);
        else groups.push({ letter, items: [template] });
      }
      return groups;
    }

    /**
     * Sort templates by index letter, then by name. Each letter is computed once
     * up front, so a comparison never walks the pinyin anchors again.
     * @param {object[]} templates - templates to sort; the input is left untouched.
     * @returns {object[]} a new, sorted array.
     */
    function sortTemplates(templates) {
      return templates
        .map(template => ({ template, letter: indexKeyOf(template.name) }))
        .sort((left, right) => {
          if (left.letter !== right.letter) {
            if (left.letter === '#') return 1;
            if (right.letter === '#') return -1;
            return left.letter < right.letter ? -1 : 1;
          }
          return COLLATOR === null
            ? left.template.name.localeCompare(right.template.name)
            : COLLATOR.compare(left.template.name, right.template.name);
        })
        .map(entry => entry.template);
    }

    // ── Styles ────────────────────────────────────────────────────────────────
    const css = `
[data-prompt-dictionary] {
  --pd-gap: 8px;
  display: flex; flex-direction: column;
  height: 100%; min-height: 0; box-sizing: border-box;
  overflow: hidden;
  color: var(--dsw-alias-label-primary); font-size: 1em;
}
[data-prompt-dictionary] .pd-head {
  display: flex; align-items: center; gap: var(--pd-gap);
  padding: 12px 14px 8px;
}
[data-prompt-dictionary] .pd-title {
  flex: 1 1 auto; min-width: 0; margin: 0;
  font-size: 1em; font-weight: 600; line-height: 1.4;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
[data-prompt-dictionary] .pd-title:focus { outline: none; }
[data-prompt-dictionary] .pd-toolbar {
  display: flex; flex-direction: column; gap: 6px;
  padding: 0 14px 8px;
}
[data-prompt-dictionary] .pd-tabs {
  display: flex; gap: 4px;
  padding: 0 14px 6px;
}
[data-prompt-dictionary] .pd-tab {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px; padding: 2px 10px;
  font-size: .79em; line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}
[data-prompt-dictionary] .pd-tab[data-active='true'] {
  border-color: var(--dsw-alias-border-l3);
  background: var(--dsw-alias-interactive-bg-active);
  color: var(--dsw-alias-label-primary);
}
[data-prompt-dictionary] .pd-list-area { display: flex; flex: 1 1 auto; min-height: 0; }
[data-prompt-dictionary] .pd-list-area .pd-scroll { flex: 1 1 auto; }
[data-prompt-dictionary] .pd-index {
  flex: none; width: 20px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 1px; padding: 0 4px 10px 0;
  user-select: none; touch-action: none;
}
[data-prompt-dictionary] .pd-index-letter {
  min-width: 14px; padding: 0 2px;
  font-size: .68em; line-height: 1.15;
  color: var(--dsw-alias-label-tertiary);
  border-radius: 4px;
}
[data-prompt-dictionary] .pd-index-letter[data-active='true'] {
  color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-interactive-bg-hover);
}
[data-prompt-dictionary] .pd-scroll {
  flex: 1 1 auto; min-height: 0; overflow: auto;
  display: flex; flex-direction: column; gap: var(--pd-gap);
  padding: 0 14px 12px;
}
[data-prompt-dictionary] .pd-foot {
  display: flex; flex-wrap: wrap; align-items: center; gap: var(--pd-gap);
  row-gap: 4px;
  padding: 8px 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-size: .79em; line-height: 1.5;
  color: var(--dsw-alias-label-tertiary);
}
[data-prompt-dictionary] .pd-foot .pd-spacer { flex: 1 1 auto; }
[data-prompt-dictionary] :where(button) {
  font: inherit; cursor: pointer;
  border-radius: 8px; border: 1px solid transparent;
  background: transparent; color: var(--dsw-alias-label-secondary);
  padding: 5px 10px; display: inline-flex; align-items: center; gap: 6px;
  white-space: nowrap;
}
[data-prompt-dictionary] :where(button):not(:disabled):hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
[data-prompt-dictionary] :where(button):disabled { cursor: default; opacity: .5; }
[data-prompt-dictionary] .pd-primary {
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
  border-color: transparent; font-weight: 500;
}
[data-prompt-dictionary] .pd-primary:hover {
  background: var(--dsw-alias-button-primary-hover);
  color: var(--dsw-alias-label-primary-foreground);
}
[data-prompt-dictionary] .pd-primary:disabled {
  background: var(--dsw-alias-button-primary-dimmed);
  color: var(--dsw-alias-label-tertiary);
}
[data-prompt-dictionary] .pd-quiet { border-color: var(--dsw-alias-border-l2); }
[data-prompt-dictionary] .pd-danger { color: var(--dsw-alias-state-error-primary); }
[data-prompt-dictionary] .pd-danger:hover {
  color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-interactive-bg-hover-danger);
}
[data-prompt-dictionary] .pd-icon {
  flex: none; padding: 4px 6px; border-radius: 6px;
  color: var(--dsw-alias-label-tertiary);
}
[data-prompt-dictionary] .pd-input,
[data-prompt-dictionary] .pd-textarea {
  box-sizing: border-box; width: 100%;
  font: inherit; font-size: 1em; line-height: 1.5;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px; padding: 7px 9px;
}
[data-prompt-dictionary] .pd-input::placeholder,
[data-prompt-dictionary] .pd-textarea::placeholder { color: var(--dsw-alias-label-tertiary); }
[data-prompt-dictionary] .pd-textarea { resize: vertical; min-height: 140px; }
[data-prompt-dictionary] .pd-field { display: flex; flex-direction: column; gap: 4px; }
[data-prompt-dictionary] .pd-label {
  font-size: .79em; line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}
[data-prompt-dictionary] .pd-hint {
  font-size: .79em; line-height: 1.5;
  color: var(--dsw-alias-label-tertiary);
}
[data-prompt-dictionary] .pd-chips { display: flex; flex-wrap: wrap; gap: 6px; }
[data-prompt-dictionary] .pd-blank { display: flex; flex-direction: column; gap: 4px; }
[data-prompt-dictionary] .pd-options { display: flex; flex-wrap: wrap; gap: 4px; }
[data-prompt-dictionary] .pd-option {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px; padding: 1px 9px;
  font-size: .79em; line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}
[data-prompt-dictionary] .pd-option[data-active='true'] {
  border-color: var(--dsw-alias-border-l3);
  background: var(--dsw-alias-interactive-bg-active);
  color: var(--dsw-alias-label-primary);
}
[data-prompt-dictionary] .pd-option-add { border-style: dashed; }
[data-prompt-dictionary] .pd-option-edit { display: flex; align-items: center; gap: 6px; }
[data-prompt-dictionary] .pd-option-edit .pd-input { flex: 1 1 auto; }
[data-prompt-dictionary] .pd-chip {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px; padding: 2px 10px;
  font-size: .79em; color: var(--dsw-alias-label-secondary);
}
[data-prompt-dictionary] .pd-chip[data-active='true'] {
  border-color: var(--dsw-alias-border-l3);
  background: var(--dsw-alias-interactive-bg-active);
  color: var(--dsw-alias-label-primary);
}
[data-prompt-dictionary] .pd-list { display: flex; flex-direction: column; gap: 6px; }
[data-prompt-dictionary] .pd-row {
  display: flex; align-items: flex-start; gap: var(--pd-gap);
  width: 100%; text-align: left;
  padding: 9px 10px; border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
}
[data-prompt-dictionary] .pd-row:hover { background: var(--dsw-alias-bg-layer-2); }
[data-prompt-dictionary] .pd-row-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
[data-prompt-dictionary] .pd-row-name {
  font-weight: 500; line-height: 1.4;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
[data-prompt-dictionary] .pd-row-meta {
  font-size: .79em; line-height: 1.5;
  color: var(--dsw-alias-label-tertiary);
}
[data-prompt-dictionary] .pd-tag {
  flex: none; align-self: center;
  font-size: .72em; line-height: 1.4;
  padding: 1px 7px; border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-secondary);
}
[data-prompt-dictionary] .pd-empty {
  display: flex; flex-direction: column; align-items: flex-start; gap: 10px;
  padding: 18px 4px;
  color: var(--dsw-alias-label-secondary); line-height: 1.6;
}
[data-prompt-dictionary] .pd-group { display: flex; flex-direction: column; gap: 6px; }
[data-prompt-dictionary] .pd-group-head {
  margin: 2px 0 0; padding: 0;
  font-size: .79em; font-weight: 600; line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}
[data-prompt-dictionary] .pd-drafts {
  display: flex; flex-direction: column; gap: 6px;
  max-height: 34%; overflow: auto;
  margin: 0 14px 6px; padding-bottom: 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
[data-prompt-dictionary] .pd-draft { display: flex; align-items: flex-start; gap: 4px; }
[data-prompt-dictionary] .pd-draft-main {
  flex: 1 1 auto; min-width: 0; flex-direction: column; align-items: flex-start; gap: 2px;
  text-align: left; padding: 7px 10px; border-radius: 10px;
  border: 1px dashed var(--dsw-alias-border-l2);
  background: transparent;
}
[data-prompt-dictionary] .pd-draft-main:hover { background: var(--dsw-alias-bg-layer-1); }
[data-prompt-dictionary] .pd-draft-name {
  font-weight: 500; max-width: 100%;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
[data-prompt-dictionary] .pd-draft-meta {
  font-size: .79em; color: var(--dsw-alias-label-tertiary);
  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
[data-prompt-dictionary] .pd-draft-dismiss { flex: none; padding: 2px 6px; }
[data-prompt-dictionary] .pd-preview {
  box-sizing: border-box; display: block;
  width: 100%; min-height: 120px; margin: 0; padding: 10px;
  resize: vertical; overflow: auto;
  white-space: pre-wrap; overflow-wrap: anywhere;
  font-family: inherit; font-size: .92em; line-height: 1.6;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
}
[data-prompt-dictionary] .pd-status { min-width: 0; }
[data-prompt-dictionary] .pd-foot .pd-status { flex: 1 1 auto; }
[data-prompt-dictionary] .pd-status[data-tone='error'] { color: var(--dsw-alias-state-error-primary); }
[data-prompt-dictionary] .pd-status[data-tone='ok'] { color: var(--dsw-alias-state-success-primary); }
[data-prompt-dictionary] .pd-back { padding: 2px 4px; }
[data-prompt-dictionary] .pd-footer-actions {
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px;
  justify-content: flex-end;
}
[data-prompt-dictionary] .pd-wrap-actions { display: flex; flex-wrap: wrap; gap: 6px; }
`;

    /** The dictionary button, shared by the header utilities and the sidebar foot. */
    const entryCss = `
[data-pd-dictionary-entry] {
  display: inline-flex; align-items: center; justify-content: center;
  box-sizing: border-box; width: 28px; height: 28px; padding: 0;
  border: 0; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; line-height: 1; cursor: pointer; white-space: nowrap;
}
[data-pd-dictionary-entry][data-wide='true'] {
  justify-content: flex-start; gap: 8px;
  width: auto; max-width: 100%; height: 30px; padding: 0 8px;
  font-size: 12px;
}
[data-pd-dictionary-entry]:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
[data-pd-dictionary-entry] svg { display: block; width: 16px; height: 16px; flex: 0 0 auto; }
[data-pd-dictionary-entry] .pd-entry-label { overflow: hidden; text-overflow: ellipsis; }
`;

    /** The composer shortcut: a compact chip beside the composer's own tool-row controls. */
    const shortcutCss = `
[data-pd-shortcut] {
  display: inline-flex; align-items: center; gap: 6px;
  box-sizing: border-box; height: 28px; padding: 0 8px;
  border: 0; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 12px; line-height: 1; cursor: pointer; white-space: nowrap;
}
[data-pd-shortcut]:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
[data-pd-shortcut]:disabled { opacity: .5; cursor: default; }
[data-pd-shortcut] svg { display: block; width: 16px; height: 16px; flex: 0 0 auto; }
`;

    /** The floating dictionary sheet, used while no Session is open. */
    const overlayCss = `
[data-pd-overlay] { position: fixed; inset: 0; z-index: 40; pointer-events: auto; }
[data-pd-overlay] .pd-overlay-backdrop {
  position: absolute; inset: 0;
  background: var(--dsw-alias-bg-mask-2, rgb(0 0 0 / 25%));
}
[data-pd-overlay] .pd-overlay-sheet {
  position: absolute; top: 56px; right: 16px; bottom: 16px;
  width: min(440px, calc(100vw - 32px));
  display: flex; flex-direction: column;
  background: var(--dsw-alias-bg-base);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  box-shadow: var(--dsw-elevation-prominent, 0 12px 40px rgb(0 0 0 / 30%));
  overflow: hidden;
}
[data-pd-overlay] .pd-overlay-close {
  position: absolute; top: 6px; right: 8px; z-index: 1;
  width: 26px; height: 26px; padding: 0;
  border: 0; border-radius: 6px;
  background: transparent; color: var(--dsw-alias-label-secondary);
  font-size: 18px; line-height: 1; cursor: pointer;
}
[data-pd-overlay] .pd-overlay-close:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
[data-pd-overlay] .pd-overlay-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; padding-top: 34px; }
`;

    // ── Views ─────────────────────────────────────────────────────────────────
    /**
     * The dictionary glyph: an open book in the current text colour.
     * @returns {object} the icon element.
     */
    function DictionaryIcon() {
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: '0 0 16 16',
        width: 16,
        height: 16,
        fill: 'none',
        'aria-hidden': true,
      },
        h('path', {
          d: 'M8 4.4C6.8 3.4 5.2 3.1 3.4 3.1v8.8c1.8 0 3.4.3 4.6 1.3 1.2-1 2.8-1.3 4.6-1.3V3.1C10.8 3.1 9.2 3.4 8 4.4Z',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M8 4.4v8.8',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
        }),
      );
    }

    /**
     * The dictionary entry button shared by the header utilities and the sidebar
     * foot: the glyph, plus the title when the host renders a wide row.
     * @param {object} props - click handler, copy, and whether a label fits.
     * @returns {object} the button.
     */
    function DictionaryButton({ wide, onClick, t }) {
      return h(React.Fragment, null,
        h('style', null, entryCss),
        h('button', {
          type: 'button',
          'data-pd-dictionary-entry': '',
          'data-wide': String(wide === true),
          'aria-label': t('title'),
          title: t('title'),
          onClick,
        }, DictionaryIcon(), wide === true ? h('span', { className: 'pd-entry-label' }, t('title')) : null),
      );
    }

    /**
     * The text the composer shortcut inserts: the summarize-this-conversation prompt,
     * using the user's current copy of the template when it exists.
     * @param {object[]} templates - the dictionary's templates.
     * @returns {string} the prompt text with its choice blank filled.
     */
    function summarizeText(templates) {
      const fallback = META_PROMPTS[0];
      const template = templates.find(item => item.name === fallback.name) ?? fallback;
      const blanks = blanksOf(template.body);
      const values = {};
      for (const blank of blanks) {
        const first = template.options?.[blank]?.[0];
        if (first !== undefined) values[blank] = first;
      }
      if (blanks.includes('要总结的经验') && values['要总结的经验'] === undefined) {
        values['要总结的经验'] = '本次对话';
      }
      return fillBlanks(template.body, values);
    }

    /**
     * The composer shortcut button: one click inserts the summarize prompt, so the
     * dictionary panel never has to be opened to trigger a summary.
     * @param {object} props - session composer props and copy.
     * @returns {object} the button.
     */
    function PromptShortcut({ t, useInput, inputActions }) {
      const [state] = useDictionary();
      const phase = useInput(snapshot => snapshot.phase);
      const busy = phase !== 'plain';
      const insert = () => {
        if (busy) return;
        try {
          const span = inputActions.captureInsertion();
          inputActions.insertText(summarizeText(state.templates), span);
        } catch (error) {
          /* the composer is not available right now */
        }
      };
      return h(React.Fragment, null,
        h('style', null, shortcutCss),
        h('button', {
          type: 'button',
          'data-pd-shortcut': '',
          disabled: busy,
          'aria-label': t('shortcutTip'),
          title: busy ? t('busy') : t('shortcutTip'),
          onClick: insert,
        }, DictionaryIcon(), h('span', { className: 'pd-shortcut-label' }, t('shortcut'))),
      );
    }

    /**
     * One status line: the message, or a quiet fallback while there is none.
     * @param {object} props - status, fallback copy, and the ARIA role.
     * @returns {object} the line.
     */
    function StatusLine({ status, fallback, role }) {
      return h('span', {
        className: 'pd-status',
        role: role ?? 'status',
        'data-tone': status === null ? undefined : status.tone,
      }, status === null ? (fallback ?? '') : status.text);
    }

    /**
     * Render one template row.
     * @param {object} props - template, copy, and the open callback.
     * @returns {object} the row.
     */
    function TemplateRow({ template, t, onOpen }) {
      const count = blanksOf(template.body).length;
      return h('button', {
        type: 'button',
        className: 'pd-row',
        onClick: () => { onOpen(template.id); },
      },
        h('span', { className: 'pd-row-main' },
          h('span', { className: 'pd-row-name' }, template.name),
          h('span', { className: 'pd-row-meta' }, t('blanks', { count: String(count) })),
        ),
      );
    }

    /**
     * The dictionary list: search, templates grouped by type, and the empty state.
     * @returns {object} the list view.
     */
    function ListView({ templates, tab, setTab, query, setQuery, t, onOpen, onNew, onSeed, onImport, onExport, status, drafts, onDraft, onDismissDraft }) {
      const heading = React.useRef(null);
      const scrollRef = React.useRef(null);
      const stripRef = React.useRef(null);
      const pressed = React.useRef(false);
      const [activeLetter, setActiveLetter] = React.useState(null);
      React.useEffect(() => { if (heading.current !== null) heading.current.focus(); }, []);
      const needle = React.useMemo(() => query.trim().toLowerCase(), [query]);
      /** The current tab's templates that match the search, sorted by index letter. */
      const visible = React.useMemo(() => sortTemplates(templates.filter(item => item.kind === tab
        && (needle === ''
          || item.name.toLowerCase().includes(needle)
          || item.body.toLowerCase().includes(needle)))), [templates, tab, needle]);
      const groups = React.useMemo(() => letterGroupsOf(visible), [visible]);
      const letters = React.useMemo(() => groups.map(group => group.letter), [groups]);
      const tabs = React.useMemo(() => [
        { kind: 'prompt', label: t('prompt'), count: templates.filter(item => item.kind === 'prompt').length },
        { kind: 'persona', label: t('persona'), count: templates.filter(item => item.kind === 'persona').length },
      ], [templates, t]);

      React.useEffect(() => {
        if (activeLetter !== null && !letters.includes(activeLetter)) setActiveLetter(null);
      }, [letters, activeLetter]);

      // Each list starts at its own top when the tab changes.
      React.useEffect(() => {
        if (scrollRef.current !== null) scrollRef.current.scrollTop = 0;
        setActiveLetter(null);
      }, [tab]);

      /**
       * Scroll one letter's section under the list's top edge. Falls back to the
       * browser's own scrolling when our container is not the element scrolling.
       * @param {string} letter - index letter.
       */
      const jump = (letter) => {
        setActiveLetter(letter);
        const container = scrollRef.current;
        if (container === null) return;
        const target = container.querySelector('[data-pd-index="' + letter + '"]');
        if (target === null) return;
        const delta = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
        const before = container.scrollTop;
        container.scrollTop = before + delta;
        if (container.scrollTop === before && Math.abs(delta) > 1) target.scrollIntoView({ block: 'start' });
      };

      /**
       * Resolve the letter whose button center is nearest the pointer. Using the
       * buttons' own rects keeps a press on "C" on "C" instead of a neighbouring
       * letter the linear estimate would pick.
       * @param {object} event - pointer event.
       * @returns {string|null} the letter.
       */
      const letterAt = (event) => {
        const strip = stripRef.current;
        if (strip === null) return null;
        let best = null;
        let bestDistance = Infinity;
        for (const button of strip.querySelectorAll('[data-pd-letter]')) {
          const rect = button.getBoundingClientRect();
          const distance = Math.abs(event.clientY - (rect.top + rect.height / 2));
          if (distance < bestDistance) {
            bestDistance = distance;
            best = button.getAttribute('data-pd-letter');
          }
        }
        return best;
      };

      const scrub = (event) => {
        const letter = letterAt(event);
        if (letter !== null) jump(letter);
      };

      const emptyText = templates.length === 0
        ? t('empty')
        : needle !== '' ? t('emptyFilter') : t('emptyKind');

      return h(React.Fragment, null,
        h('div', { className: 'pd-head' },
          h('h2', { className: 'pd-title', ref: heading, tabIndex: -1 }, t('title')),
          h('button', { type: 'button', className: 'pd-primary', onClick: onNew }, t('new')),
        ),
        h('div', { className: 'pd-tabs', role: 'tablist' }, tabs.map(entry => h('button', {
          key: entry.kind,
          type: 'button',
          role: 'tab',
          className: 'pd-tab',
          'data-active': String(tab === entry.kind),
          'aria-selected': tab === entry.kind,
          onClick: () => { setTab(entry.kind); },
        }, entry.label + ' · ' + entry.count))),
        h('div', { className: 'pd-toolbar' },
          h('input', {
            className: 'pd-input',
            type: 'search',
            value: query,
            placeholder: t('search'),
            'aria-label': t('search'),
            onChange: event => { setQuery(event.target.value); },
          }),
        ),
        drafts !== undefined && drafts.length > 0 ? h('div', { className: 'pd-drafts' },
          h('span', { className: 'pd-label' }, t('drafts', { count: String(drafts.length) })),
          drafts.map(draft => h('div', { key: draft.id, className: 'pd-draft' },
            h('button', {
              type: 'button',
              className: 'pd-draft-main',
              title: t('nameIt'),
              onClick: () => { onDraft(draft); },
            },
              h('span', { className: 'pd-draft-name' }, draftTitle(draft)),
              h('span', { className: 'pd-draft-meta' },
                t('draftMeta', { count: String(blanksOf(draft.body).length) })
                + (draft.reason !== undefined && draft.reason !== '' ? ' · ' + draft.reason : '')),
            ),
            h('button', {
              type: 'button',
              className: 'pd-icon pd-draft-dismiss',
              title: t('dismiss'),
              'aria-label': t('dismiss'),
              onClick: () => { onDismissDraft(draft.id); },
            }, '×'),
          )),
        ) : null,
        h('div', { className: 'pd-list-area' },
          h('div', { className: 'pd-scroll', ref: scrollRef },
            visible.length === 0
              ? h('div', { className: 'pd-empty' },
                h('span', null, emptyText),
                h('div', { className: 'pd-wrap-actions' },
                  h('button', { type: 'button', className: 'pd-quiet', onClick: onNew }, t('new')),
                  templates.length === 0
                    ? h('button', { type: 'button', className: 'pd-quiet', onClick: onSeed }, t('seed'))
                    : null,
                ),
              )
              : groups.map(group => h('section', {
                key: group.letter,
                className: 'pd-group',
                'data-pd-index': group.letter,
              },
                h('h3', { className: 'pd-group-head' }, group.letter),
                h('div', { className: 'pd-list' }, group.items.map(template => h(TemplateRow, {
                  key: template.id, template, t, onOpen,
                }))),
              )),
          ),
          letters.length <= 1 ? null : h('div', {
            className: 'pd-index',
            ref: stripRef,
            role: 'navigation',
            'aria-label': t('indexLabel'),
            onPointerMove: (event) => { if (pressed.current) scrub(event); },
            onPointerUp: () => { pressed.current = false; },
            onPointerCancel: () => { pressed.current = false; },
            onPointerLeave: () => { pressed.current = false; },
          }, letters.map(letter => h('button', {
            key: letter,
            type: 'button',
            className: 'pd-index-letter',
            'data-pd-letter': letter,
            'data-active': String(activeLetter === letter),
            onPointerDown: (event) => {
              pressed.current = true;
              try {
                const strip = stripRef.current;
                if (strip !== null) strip.setPointerCapture(event.pointerId);
              } catch (error) { /* capture is optional */ }
              // Jump by this button's own letter, never by an estimated Y position.
              jump(letter);
            },
            onClick: () => { jump(letter); },
          }, letter))),
        ),
        h('div', { className: 'pd-foot' },
          h(StatusLine, { status, fallback: t('count', { count: String(visible.length) }) }),
          h('button', { type: 'button', className: 'pd-quiet', onClick: onImport }, t('import')),
          h('button', { type: 'button', className: 'pd-quiet', onClick: onExport }, t('export')),
        ),
      );
    }

    /**
     * Fill one template's blanks and insert or copy the result.
     * @returns {object} the fill view.
     */
    function FillView({ template, busy, detached, t, onBack, onEdit, onSaveBody, onAddOption, insert }) {
      const blanks = blanksOf(template.body);
      const [values, setValues] = React.useState({});
      const [status, setStatus] = React.useState(null);
      /** The working text: starts as the filled template and is editable in the preview. */
      const [draft, setDraft] = React.useState(() => fillBlanks(template.body, {}));
      const [confirming, setConfirming] = React.useState(false);
      const first = React.useRef(null);
      const alive = React.useRef(true);
      React.useEffect(() => () => { alive.current = false; }, []);
      React.useEffect(() => {
        if (blanks.length > 0 && first.current !== null) first.current.focus();
        // Only on entry: later renders must not move focus out of a field.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      // A changed blank or a changed template text regenerates the working text.
      React.useEffect(() => {
        setDraft(fillBlanks(template.body, values));
        setConfirming(false);
      }, [template.body, values]);
      const remaining = blanks.filter(blank => (values[blank] ?? '').trim() === '').length;
      /** The text handed to the composer: the default instruction, then the working text. */
      const output = () => t('preamble') + '\n\n' + draft;
      const report = (ok, okText, failText) => {
        if (alive.current) setStatus({ tone: ok ? 'ok' : 'error', text: ok ? okText : failText });
      };
      const copy = () => {
        copyText(output()).then((ok) => {
          if (!alive.current) return;
          setStatus(ok ? { tone: 'ok', text: t('copied') } : { tone: 'error', text: t('copyFailed') });
        });
      };
      const saveToTemplate = () => {
        const current = blanksOf(template.body).length;
        const next = blanksOf(draft).length;
        if (!confirming && next < current) {
          setConfirming(true);
          setStatus({ tone: 'error', text: t('saveLosesBlanks', { count: String(current - next) }) });
          return;
        }
        setConfirming(false);
        const result = onSaveBody(template, draft);
        if (result === 'saved') setStatus({ tone: 'ok', text: t('savedToTemplate') });
        else if (result === 'conflict') setStatus({ tone: 'error', text: t('conflict') });
        else setStatus({ tone: 'error', text: t('saveFailed') });
      };
      const saveOption = (blank, value) => {
        const result = onAddOption(template, blank, value);
        if (result === 'saved') setStatus({ tone: 'ok', text: t('optionAdded') });
        else if (result === 'conflict') setStatus({ tone: 'error', text: t('conflict') });
        else setStatus({ tone: 'error', text: t('saveFailed') });
      };
      return h(React.Fragment, null,
        h('div', { className: 'pd-head' },
          h('button', { type: 'button', className: 'pd-icon', onClick: onBack, 'aria-label': t('back'), title: t('back') }, '‹'),
          h('h2', { className: 'pd-title', title: template.name }, template.name),
          h('span', { className: 'pd-tag' }, t(template.kind)),
        ),
        h('div', { className: 'pd-scroll' },
          blanks.length === 0
            ? h('span', { className: 'pd-hint' }, t('noBlanks'))
            : blanks.map((blank, index) => {
              const value = values[blank] ?? '';
              const options = (template.options ?? {})[blank] ?? [];
              const canSaveOption = value.trim() !== '' && !options.includes(value.trim());
              return h('div', { key: blank, className: 'pd-blank' },
                h('label', { className: 'pd-field' },
                  h('span', { className: 'pd-label' }, blank),
                  h('input', {
                    ref: index === 0 ? first : undefined,
                    className: 'pd-input',
                    type: 'text',
                    value,
                    onChange: event => {
                      const next = event.target.value;
                      setValues(current => ({ ...current, [blank]: next }));
                    },
                  }),
                ),
                options.length === 0 && !canSaveOption ? null : h('div', { className: 'pd-options' },
                  options.map(option => h('button', {
                    key: option,
                    type: 'button',
                    className: 'pd-option',
                    'data-active': String(value === option),
                    onClick: () => { setValues(current => ({ ...current, [blank]: option })); },
                  }, option)),
                  canSaveOption ? h('button', {
                    type: 'button',
                    className: 'pd-option pd-option-add',
                    title: t('saveAsOption'),
                    onClick: () => { saveOption(blank, value); },
                  }, '＋ ' + t('saveAsOption')) : null,
                ),
              );
            }),
          h('span', { className: 'pd-hint' }, t('preambleLabel') + '：' + t('preamble')),
          h('span', { className: 'pd-label' }, t('preview')),
          h('textarea', {
            className: 'pd-preview',
            value: draft,
            'aria-label': t('preview'),
            onChange: (event) => {
              setConfirming(false);
              setDraft(event.target.value);
            },
          }),
          h('span', { className: 'pd-hint' }, t('previewEditHint')),
          h('span', { className: 'pd-hint' },
            remaining === 0 ? t('ready') : t('unfilled', { count: String(remaining) })),
          busy ? h('span', { className: 'pd-hint' }, t('busy')) : null,
          detached ? h('span', { className: 'pd-hint' }, t('detachedHint')) : null,
        ),
        h('div', { className: 'pd-foot' },
          h(StatusLine, { status }),
          h('div', { className: 'pd-footer-actions' },
            h('button', { type: 'button', className: 'pd-quiet', onClick: onEdit }, t('edit')),
            detached ? null : h('button', { type: 'button', className: 'pd-quiet', onClick: copy }, t('copy')),
            h('button', {
              type: 'button',
              className: 'pd-quiet',
              onClick: saveToTemplate,
            }, t('saveToTemplate')),
            detached
              ? h('button', {
                type: 'button',
                className: 'pd-primary',
                onClick: copy,
              }, t('copy'))
              : h('button', {
                type: 'button',
                className: 'pd-primary',
                disabled: busy,
                onClick: () => { report(insert(output()), t('inserted'), t('insertFailed')); },
              }, t('insert')),
          ),
        ),
      );
    }

    /**
     * Create or edit one template.
     * @returns {object} the editor.
     */
    function EditView({ template, initial, defaultKind, takenNames, t, onBack, onSave, onDelete }) {
      const base = initial ?? undefined;
      const [name, setName] = React.useState(template === null ? '' : template.name);
      const [kind, setKind] = React.useState(template === null ? (base?.kind ?? defaultKind ?? 'prompt') : template.kind);
      const [body, setBody] = React.useState(template === null ? (base?.body ?? '') : template.body);
      const [options, setOptions] = React.useState(() => ({ ...((template === null ? base?.options : template.options) ?? {}) }));
      const [pending, setPending] = React.useState({});
      const [confirming, setConfirming] = React.useState(false);
      const [leaving, setLeaving] = React.useState(false);
      const [status, setStatus] = React.useState(null);
      const heading = React.useRef(null);
      const nameInput = React.useRef(null);
      /** The version this editor started from; a newer one means another pane saved. */
      const expected = React.useRef(template === null ? undefined : template.updatedAt);
      React.useEffect(() => {
        // A draft arrives without a name, so start in the name field; otherwise at the heading.
        if (base !== undefined && nameInput.current !== null) nameInput.current.focus();
        else if (heading.current !== null) heading.current.focus();
      }, []);
      const blanks = blanksOf(body);
      const detected = blanks.length;
      const valid = name.trim() !== '' && body.trim() !== '';
      const duplicate = name.trim() !== '' && takenNames.includes(name.trim());
      const baseKind = base?.kind ?? defaultKind ?? 'prompt';
      const dirty = template === null
        ? name.trim() !== '' || body !== (base?.body ?? '') || kind !== baseKind || !sameOptions(options, base?.options ?? {})
        : name !== template.name
          || body !== template.body
          || kind !== template.kind
          || !sameOptions(options, template.options ?? {});
      const addDraftOption = (blank) => {
        const entry = (pending[blank] ?? '').trim();
        if (entry === '') return;
        setOptions((current) => {
          const existing = current[blank] ?? [];
          if (existing.includes(entry)) return current;
          return { ...current, [blank]: [...existing, entry] };
        });
        setPending((current) => ({ ...current, [blank]: '' }));
        setLeaving(false);
      };
      const dropOption = (blank, option) => {
        setOptions((current) => {
          const next = { ...current };
          const remaining = (next[blank] ?? []).filter(item => item !== option);
          if (remaining.length === 0) delete next[blank];
          else next[blank] = remaining;
          return next;
        });
        setLeaving(false);
      };
      const leave = () => {
        if (!dirty || leaving) { onBack(); return; }
        setLeaving(true);
        setStatus({ tone: 'error', text: t('unsaved') });
      };
      const save = () => {
        const result = onSave(
          { id: template === null ? null : template.id, kind, name: name.trim(), body, options },
          expected.current,
        );
        if (result === 'storage') setStatus({ tone: 'error', text: t('saveFailed') });
        else if (result === 'conflict') setStatus({ tone: 'error', text: t('conflict') });
      };
      const kinds = [
        { id: 'prompt', label: t('prompt') },
        { id: 'persona', label: t('persona') },
      ];
      return h(React.Fragment, null,
        h('div', { className: 'pd-head' },
          h('button', { type: 'button', className: 'pd-icon', onClick: leave, 'aria-label': t('back'), title: t('back') }, '‹'),
          h('h2', { className: 'pd-title', ref: heading, tabIndex: -1 }, template === null ? (base !== undefined ? t('nameDraft') : t('new')) : t('edit')),
        ),
        h('div', { className: 'pd-scroll' },
          h('label', { className: 'pd-field' },
            h('span', { className: 'pd-label' }, t('name')),
            h('input', {
              ref: nameInput,
              className: 'pd-input',
              type: 'text',
              value: name,
              placeholder: t('namePlaceholder'),
              onChange: event => { setName(event.target.value); setLeaving(false); },
            }),
            base !== undefined ? h('span', { className: 'pd-hint' }, t('nameByYou')) : null,
            duplicate ? h('span', { className: 'pd-hint' }, t('duplicate')) : null,
          ),
          h('div', { className: 'pd-field' },
            h('span', { className: 'pd-label' }, t('kind')),
            h('div', { className: 'pd-chips' }, kinds.map(entry => h('button', {
              key: entry.id,
              type: 'button',
              className: 'pd-chip',
              'data-active': String(kind === entry.id),
              'aria-pressed': kind === entry.id,
              onClick: () => { setKind(entry.id); setLeaving(false); },
            }, entry.label))),
          ),
          h('label', { className: 'pd-field' },
            h('span', { className: 'pd-label' }, t('body')),
            h('textarea', {
              className: 'pd-textarea',
              value: body,
              placeholder: t('bodyPlaceholder'),
              onChange: event => { setBody(event.target.value); setLeaving(false); },
            }),
          ),
          h('span', { className: 'pd-hint' }, t('bodyHint')),
          h('span', { className: 'pd-hint' }, t('detected', { count: String(detected) })),
          h('div', { className: 'pd-field' },
            h('span', { className: 'pd-label' }, t('options')),
            blanks.length === 0
              ? h('span', { className: 'pd-hint' }, t('optionsNoBlanks'))
              : blanks.map(blank => h('div', { key: blank, className: 'pd-blank' },
                h('span', { className: 'pd-label' }, blank),
                (options[blank] ?? []).length === 0 ? null : h('div', { className: 'pd-options' },
                  (options[blank] ?? []).map(option => h('button', {
                    key: option,
                    type: 'button',
                    className: 'pd-option',
                    title: t('removeOption'),
                    'aria-label': t('removeOption') + ': ' + option,
                    onClick: () => { dropOption(blank, option); },
                  }, option + ' ×'))),
                h('div', { className: 'pd-option-edit' },
                  h('input', {
                    className: 'pd-input',
                    type: 'text',
                    value: pending[blank] ?? '',
                    placeholder: t('addOption'),
                    'aria-label': t('addOption') + ': ' + blank,
                    onChange: event => {
                      const next = event.target.value;
                      setPending(current => ({ ...current, [blank]: next }));
                    },
                    onKeyDown: (event) => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      addDraftOption(blank);
                    },
                  }),
                  h('button', { type: 'button', className: 'pd-quiet', onClick: () => { addDraftOption(blank); } }, t('add')),
                ),
              )),
          ),
          h(StatusLine, { status, role: 'alert' }),
        ),
        h('div', { className: 'pd-foot' },
          template === null
            ? h('span', { className: 'pd-spacer' })
            : h('button', {
              type: 'button',
              className: confirming ? 'pd-danger' : undefined,
              onClick: () => {
                if (!confirming) { setConfirming(true); return; }
                if (!onDelete(template.id)) setStatus({ tone: 'error', text: t('saveFailed') });
              },
              onBlur: () => { setConfirming(false); },
            }, confirming ? t('deleteConfirm') : t('delete')),
          h('div', { className: 'pd-footer-actions' },
            h('button', { type: 'button', className: 'pd-quiet', onClick: leave }, t('cancel')),
            h('button', { type: 'button', className: 'pd-primary', disabled: !valid, onClick: save }, t('save')),
          ),
        ),
      );
    }

    /**
     * Paste a previously exported JSON array.
     * @returns {object} the import view.
     */
    function ImportView({ t, onBack, onImport }) {
      const [text, setText] = React.useState('');
      const [status, setStatus] = React.useState(null);
      const heading = React.useRef(null);
      React.useEffect(() => { if (heading.current !== null) heading.current.focus(); }, []);
      const run = () => {
        let parsed;
        try {
          parsed = JSON.parse(text);
        } catch (error) {
          setStatus({ tone: 'error', text: t('importInvalid') });
          return;
        }
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.templates) ? parsed.templates : null;
        if (list === null) {
          setStatus({ tone: 'error', text: t('importInvalid') });
          return;
        }
        const normalized = list.map(normalizeTemplate).filter(item => item !== null);
        if (normalized.length === 0) {
          setStatus({ tone: 'error', text: t('importEmpty') });
          return;
        }
        const imported = onImport(normalized);
        if (imported === null) {
          setStatus({ tone: 'error', text: t('saveFailed') });
          return;
        }
        setStatus({
          tone: 'ok',
          text: t('imported', { created: String(imported.created), replaced: String(imported.replaced) }),
        });
        setText('');
      };
      return h(React.Fragment, null,
        h('div', { className: 'pd-head' },
          h('button', { type: 'button', className: 'pd-icon', onClick: onBack, 'aria-label': t('back'), title: t('back') }, '‹'),
          h('h2', { className: 'pd-title', ref: heading, tabIndex: -1 }, t('importTitle')),
        ),
        h('div', { className: 'pd-scroll' },
          h('span', { className: 'pd-hint' }, t('importHint')),
          h('textarea', {
            className: 'pd-textarea',
            value: text,
            onChange: event => { setText(event.target.value); },
            spellCheck: false,
          }),
          h(StatusLine, { status }),
        ),
        h('div', { className: 'pd-foot' },
          h('span', { className: 'pd-spacer' }),
          h('button', { type: 'button', className: 'pd-primary', disabled: text.trim() === '', onClick: run }, t('importAction')),
        ),
      );
    }

    // ── Panel & entry points ──────────────────────────────────────────────────
    /**
     * The dictionary panel itself: list, fill, editor, and import views.
     * @param {object} props - insertion behaviour, session state, and copy.
     * @returns {object} the panel.
     */
    function PanelBody({ busy, insert, detached, t }) {
      const [state, commit] = useDictionary();
      const [view, setView] = React.useState({ name: 'list' });
      const [tab, setTab] = React.useState('prompt');
      const [query, setQuery] = React.useState('');
      const [status, setStatus] = React.useState(null);
      const [drafts, setDrafts] = React.useState([]);
      const draftsKey = React.useRef('');
      const draftsAlive = React.useRef(true);
      const templates = state.templates;
      const selected = view.name === 'list' ? undefined : templates.find(item => item.id === view.id);

      // The agent stores unnamed drafts on the Host; poll for them while the panel is open.
      React.useEffect(() => {
        draftsAlive.current = true;
        let timer = null;
        const load = () => {
          fetchPendingDrafts().then((list) => {
            if (!draftsAlive.current || list === null) return;
            const key = list.map(item => item.id).join('|');
            if (key === draftsKey.current) return;
            draftsKey.current = key;
            setDrafts(list);
          });
        };
        load();
        timer = setInterval(load, 4000);
        return () => {
          draftsAlive.current = false;
          if (timer !== null) clearInterval(timer);
        };
      }, []);

      /**
       * Remove one pending draft from the panel and from the Host.
       * @param {string} id - draft id.
       */
      const dismissDraft = (id) => {
        setDrafts((current) => {
          const next = current.filter(item => item.id !== id);
          draftsKey.current = next.map(item => item.id).join('|');
          return next;
        });
        dismissPendingDraft(id);
      };

      /**
       * Open the editor prefilled from one draft; its name starts empty for the user to fill.
       * @param {object} draft - pending draft.
       */
      const acceptDraft = (draft) => {
        setStatus(null);
        setView({
          name: 'edit',
          id: null,
          kind: draft.kind,
          draftId: draft.id,
          initial: {
            kind: draft.kind === 'persona' ? 'persona' : 'prompt',
            body: draft.body,
            options: draft.options ?? {},
          },
        });
      };

      // A template removed in another pane must not leave a fill or edit view pointing at nothing.
      React.useEffect(() => {
        if (view.name !== 'list' && view.id !== null && view.id !== undefined && selected === undefined) {
          setView({ name: 'list' });
        }
      }, [view, selected]);

      /**
       * Save one template.
       * @returns {'saved'|'storage'|'conflict'} the outcome; `conflict` means another pane saved it first.
       */
      const save = (next, expectedUpdatedAt) => {
        const now = Date.now();
        const record = { ...next, options: pruneOptions(next.options ?? {}, next.body) };
        if (record.id === null) {
          const list = [...templates, { ...record, id: newId(), updatedAt: now }];
          if (!commit(nextState(list))) return 'storage';
          setView({ name: 'list' });
          return 'saved';
        }
        const stored = templates.find(item => item.id === record.id);
        if (stored === undefined) return 'conflict';
        if (expectedUpdatedAt !== undefined && stored.updatedAt !== expectedUpdatedAt) return 'conflict';
        const list = templates.map(item => item.id === record.id ? { ...item, ...record, updatedAt: now } : item);
        if (!commit(nextState(list))) return 'storage';
        setView({ name: 'list' });
        return 'saved';
      };

      const remove = (id) => {
        if (!commit(nextState(templates.filter(item => item.id !== id)))) return false;
        setView({ name: 'list' });
        setStatus({ tone: 'ok', text: t('deleted') });
        return true;
      };

      /**
       * Save only one template's text, so the fill view and its values survive.
       * @returns {'saved'|'storage'|'conflict'} the outcome.
       */
      const updateBody = (target, body) => {
        const stored = templates.find(item => item.id === target.id);
        if (stored === undefined || stored.updatedAt !== target.updatedAt) return 'conflict';
        const list = templates.map(item => item.id === target.id
          ? { ...item, body, options: pruneOptions(item.options ?? {}, body), updatedAt: Date.now() }
          : item);
        return commit(nextState(list)) ? 'saved' : 'storage';
      };

      /**
       * Remember one filled value as an option for its blank.
       * @param {object} target - the template being filled.
       * @param {string} blank - blank name.
       * @param {string} value - the value to keep.
       * @returns {'saved'|'storage'|'conflict'} the outcome.
       */
      const addOption = (target, blank, value) => {
        const entry = value.trim();
        const stored = templates.find(item => item.id === target.id);
        if (stored === undefined || stored.updatedAt !== target.updatedAt) return 'conflict';
        const options = stored.options ?? {};
        const existing = options[blank] ?? [];
        if (entry === '' || existing.includes(entry)) return 'saved';
        const list = templates.map(item => item.id === target.id
          ? { ...item, options: { ...options, [blank]: [...existing, entry] }, updatedAt: Date.now() }
          : item);
        return commit(nextState(list)) ? 'saved' : 'storage';
      };

      const seed = () => {
        const seeded = starterTemplates(t).map(example => ({ ...example, id: newId(), updatedAt: Date.now() }));
        if (!commit(nextState([...templates, ...seeded]))) {
          setStatus({ tone: 'error', text: t('saveFailed') });
        }
      };

      const importTemplates = (incoming) => {
        const list = templates.slice();
        let created = 0;
        const replaced = incoming.length;
        for (const item of incoming) {
          const index = list.findIndex(entry => entry.id === item.id);
          if (index === -1) { list.push(item); created += 1; }
          else list[index] = item;
        }
        if (!commit(nextState(list))) return null;
        return { created, replaced: replaced - created };
      };

      const exportTemplates = () => {
        copyText(JSON.stringify(templates, null, 2)).then((ok) => {
          setStatus(ok ? { tone: 'ok', text: t('exported') } : { tone: 'error', text: t('exportFailed') });
        });
      };

      const listView = () => h(ListView, {
        templates, tab, setTab, query, setQuery, t, status,
        drafts,
        onDraft: acceptDraft,
        onDismissDraft: dismissDraft,
        onOpen: (id) => { setStatus(null); setView({ name: 'fill', id }); },
        onNew: () => { setView({ name: 'edit', id: null, kind: tab }); },
        onSeed: seed,
        onImport: () => { setView({ name: 'import' }); },
        onExport: exportTemplates,
      });

      let body;
      if (view.name === 'edit') {
        body = view.id !== null && selected === undefined
          ? listView()
          : h(EditView, {
            key: view.id === null
              ? (view.draftId !== undefined ? 'draft:' + view.draftId : 'new')
              : view.id,
            template: view.id === null ? null : selected,
            initial: view.id === null ? view.initial : undefined,
            defaultKind: view.id === null ? (view.kind ?? tab) : undefined,
            takenNames: templates
              .filter(item => item.id !== view.id)
              .map(item => item.name),
            t,
            onBack: () => { setView({ name: 'list' }); },
            onSave: (next, expectedUpdatedAt) => {
              const result = save(next, expectedUpdatedAt);
              if (result === 'saved' && view.id === null && view.draftId !== undefined) {
                dismissDraft(view.draftId);
              }
              return result;
            },
            onDelete: remove,
          });
      } else if (view.name === 'import') {
        body = h(ImportView, { t, onBack: () => { setView({ name: 'list' }); }, onImport: importTemplates });
      } else if (view.name === 'fill' && selected !== undefined) {
        body = h(FillView, {
          key: selected.id,
          template: selected,
          busy,
          detached,
          t,
          onBack: () => { setView({ name: 'list' }); },
          onEdit: () => { setView({ name: 'edit', id: selected.id }); },
          onSaveBody: updateBody,
          onAddOption: addOption,
          insert,
        });
      } else {
        body = listView();
      }

      return h('section', { 'data-prompt-dictionary': KIND },
        h('style', null, css),
        body,
      );
    }

    /**
     * The panel inside a Session: insertion targets that Session's composer.
     * @param {object} props - session input face and copy.
     * @returns {object} the panel.
     */
    function DictionaryPanel({ inputActions, useInput, t }) {
      const phase = useInput(snapshot => snapshot.phase);
      /** While the composer submits, the editor refuses inserts; never rewrite the draft instead. */
      const busy = phase !== 'plain';
      const insert = (text) => {
        if (busy) return false;
        try {
          const span = inputActions.captureInsertion();
          return inputActions.insertText(text, span);
        } catch (error) {
          return false;
        }
      };
      return h(PanelBody, { key: 'session', busy, insert, detached: false, t });
    }

    /**
     * The panel outside a Session: there is no composer to insert into, so it copies.
     * @param {object} props - localized copy.
     * @returns {object} the panel.
     */
    function DetachedPanel({ t }) {
      const insert = () => false;
      return h(PanelBody, { key: 'detached', busy: false, insert, detached: true, t });
    }

    /**
     * The tab chip's text; re-renders on a language change.
     * @param {object} props - localized copy.
     * @returns {string} the title.
     */
    function DictionaryTitle({ t }) {
      return t('title');
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        const t = ctx.locale.bind(NS);
        const openDictionary = () => { ctx.sidebarRight.openTab(KIND); };
        const mounted = ctx.sidebarRight.mounted;

        /** Whether a Session is on screen; the right sidebar only exists for one. */
        const useHasSession = () => React.useSyncExternalStore(
          callback => mounted.subscribe(callback),
          () => mounted.getSnapshot() !== undefined,
        );

        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'prompt-dictionary: copy');
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TYPE_ID,
          kind: KIND,
          title: () => t('title'),
        }), 'prompt-dictionary: tab type');

        /** The in-session entry: the top-right utilities icon opens the right sidebar tab. */
        ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'prompt-dictionary',
          order: 30,
          locale: NS,
        }, function DictionaryEntry({ t }) {
          return h(DictionaryButton, { wide: false, onClick: openDictionary, t });
        })), 'prompt-dictionary: header entry');

        /**
         * The sidebar foot button: always present, opens the dictionary from the
         * new-session screen (floating sheet) or from a Session (right sidebar tab).
         */
        ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'prompt-dictionary',
          order: 60,
          label: () => t('title'),
          locale: NS,
        }, function SidebarEntry({ wide, t }) {
          const hasSession = useHasSession();
          return h(DictionaryButton, {
            wide: wide !== false,
            t,
            onClick: () => {
              if (hasSession) {
                try {
                  openDictionary();
                  return;
                } catch (error) {
                  // No usable session surface yet: fall back to the floating sheet.
                }
              }
              setOverlayOpen(true);
            },
          });
        })), 'prompt-dictionary: sidebar entry');

        /** A one-click shortcut at the composer's tool row: insert the summarize prompt. */
        ctx.effect(() => ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'prompt-dictionary-shortcut',
          order: 10,
          locale: NS,
        }, PromptShortcut)), 'prompt-dictionary: composer shortcut');

        /** The floating sheet the sidebar button opens while no Session can host the sidebar. */
        ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'prompt-dictionary',
          order: 50,
          locale: NS,
        }, function DictionaryOverlay({ t }) {
          const open = useOverlayOpen();
          React.useEffect(() => {
            if (!open) return undefined;
            const onKeyDown = (event) => { if (event.key === 'Escape') setOverlayOpen(false); };
            document.addEventListener('keydown', onKeyDown);
            return () => { document.removeEventListener('keydown', onKeyDown); };
          }, [open]);
          if (!open) return null;
          return h(React.Fragment, null,
            h('style', null, overlayCss),
            h('div', {
              className: 'pd-overlay',
              'data-pd-overlay': '',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': t('title'),
            },
              h('div', { className: 'pd-overlay-backdrop', onClick: () => { setOverlayOpen(false); } }),
              h('div', { className: 'pd-overlay-sheet' },
                h('button', {
                  type: 'button',
                  className: 'pd-overlay-close',
                  'aria-label': t('close'),
                  title: t('close'),
                  onClick: () => { setOverlayOpen(false); },
                }, '×'),
                h('div', { className: 'pd-overlay-body' }, h(DetachedPanel, { t })),
              ),
            ),
          );
        })), 'prompt-dictionary: overlay');

        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TYPE_ID,
          locale: NS,
        }, DictionaryPanel)), 'prompt-dictionary: tab body');
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab.title',
          key: TYPE_ID,
          locale: NS,
        }, DictionaryTitle)), 'prompt-dictionary: tab title');
        // The library runs last: a storage or copy problem must not hide the entry.
        ctx.effect(() => {
          try {
            ensureLibrary(t);
          } catch (error) {
            console.error('prompt-dictionary: library setup failed', error);
          }
        }, 'prompt-dictionary: library');
      },
    };
  },
});
