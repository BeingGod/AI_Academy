// Directus 中的教程内容结构。cms-setup.js 按此创建或更新集合、字段和关联；indexer 按此读取。
import { splitChallenge } from '../content/markdown.js';

export const CONTENT_COLLECTIONS = ['stages', 'courses', 'lessons', 'questions', 'exercises'];

// 目录格式的编程练习 → exercises 集合的字段（所属章节与排序由调用方补充）
export function exerciseFields({ id, title, difficulty, timeout, body }) {
  const { body: text, starter, test, solution } = splitChallenge(body);
  return { eid: id, title, difficulty: difficulty ?? 'easy', timeout: timeout ?? 10, body: text, starter, test, solution };
}

const zh = (translation) => [{ language: 'zh-CN', translation }];

function idField() {
  return {
    field: 'id',
    type: 'integer',
    schema: { is_primary_key: true, has_auto_increment: true },
    meta: { hidden: true, readonly: true, interface: 'input' },
  };
}

function sortField() {
  return { field: 'sort', type: 'integer', schema: {}, meta: { hidden: true, interface: 'input' } };
}

function field(name, type, label, meta = {}, schema = {}) {
  return {
    field: name,
    type,
    schema: { is_nullable: !meta.required, ...schema },
    meta: { translations: zh(label), width: 'full', ...meta },
  };
}

const markdown = { interface: 'input-rich-text-md', display: 'formatted-value' };
const pythonCode = { interface: 'input-code', options: { language: 'python', lineNumber: true } };

function group(name, label, sort, note) {
  return {
    field: name,
    type: 'alias',
    schema: null,
    meta: {
      special: ['alias', 'no-data', 'group'],
      interface: 'group-detail',
      options: { start: 'closed' },
      translations: zh(label),
      note,
      sort,
      width: 'full',
    },
  };
}

export const COLLECTIONS = [
  {
    collection: 'stages',
    meta: { icon: 'flag', sort_field: 'sort', display_template: '{{name}}', translations: zh('阶段'), note: '学习地图上的阶段，按拖动顺序排列' },
    fields: [
      idField(),
      sortField(),
      field('name', 'string', '阶段名称', { required: true, interface: 'input', sort: 2 }),
      field('summary', 'text', '阶段简介', { interface: 'input-multiline', sort: 3 }),
    ],
  },
  {
    collection: 'courses',
    meta: { icon: 'school', sort_field: 'sort', display_template: '{{title}}', translations: zh('关卡'), note: '同一阶段内按拖动顺序排列；关卡序号按阶段顺序依次编号' },
    fields: [
      idField(),
      sortField(),
      field('slug', 'string', '标识（slug）', { required: true, interface: 'input', options: { slug: true }, note: '出现在网址中：小写字母、数字和连字符，上线后不要修改', width: 'half', sort: 3 }, { is_unique: true }),
      field('title', 'string', '关卡名称', { required: true, interface: 'input', width: 'half', sort: 4 }),
      field('icon', 'string', '图标文字', { required: true, interface: 'input', note: '1–3 个字符，如 Py', width: 'half', sort: 5 }),
      field('color', 'string', '主题色', { interface: 'select-color', width: 'half', sort: 6 }, { default_value: '#056de8' }),
      field('summary', 'text', '关卡简介', { required: true, interface: 'input-multiline', sort: 7 }),
      field('badge', 'string', '通关称号', { required: true, interface: 'input', width: 'half', sort: 8 }),
      field('runner', 'string', '实例运行方式', {
        interface: 'select-dropdown',
        options: { choices: [{ text: 'Python（Pyodide）', value: 'python' }, { text: 'HTML/CSS/JS', value: 'html' }] },
        width: 'half',
        sort: 9,
      }, { default_value: 'python' }),
      field('coming_soon', 'boolean', '即将开放', { interface: 'boolean', note: '勾选后学习地图上只显示大纲，不能进入', width: 'half', sort: 10 }, { default_value: false }),
      field('outline', 'json', '大纲', { interface: 'tags', note: '即将开放时显示的章节大纲', width: 'half', sort: 11 }),
      group('quiz_group', '关底测验', 12, '从本关闯关题库随机抽题'),
      field('quiz_size', 'integer', '每次抽题数', { interface: 'input', group: 'quiz_group', width: 'half', sort: 1 }, { default_value: 10 }),
      field('quiz_pass', 'integer', '及格题数', { interface: 'input', group: 'quiz_group', width: 'half', sort: 2 }, { default_value: 8 }),
      group('challenge_group', '编程挑战', 13, '填写标题即启用本关的编程挑战；不需要时全部留空'),
      field('challenge_title', 'string', '挑战标题', { interface: 'input', group: 'challenge_group', width: 'half', sort: 1 }),
      field('challenge_timeout', 'integer', '时限（秒）', { interface: 'input', group: 'challenge_group', width: 'half', sort: 2 }, { default_value: 20 }),
      field('challenge_body', 'text', '题面', { ...markdown, group: 'challenge_group', sort: 3 }),
      field('challenge_starter', 'text', '起始代码', { ...pythonCode, group: 'challenge_group', sort: 4 }),
      field('challenge_test', 'text', '测试代码', { ...pythonCode, group: 'challenge_group', note: '用 assert 加中文提示', sort: 5 }),
      field('challenge_solution', 'text', '参考答案', { ...pythonCode, group: 'challenge_group', note: '不会发给学员；用于校验测试', sort: 6 }),
    ],
  },
  {
    collection: 'lessons',
    meta: { icon: 'article', sort_field: 'sort', display_template: '{{title}}', translations: zh('章节'), archive_field: 'status', archive_value: 'draft', unarchive_value: 'published' },
    fields: [
      idField(),
      sortField(),
      field('status', 'string', '状态', {
        interface: 'select-dropdown',
        display: 'labels',
        display_options: {
          showAsDot: true,
          choices: [
            { text: '已发布', value: 'published', foreground: '#FFFFFF', background: '#00a65a' },
            { text: '草稿', value: 'draft', foreground: '#FFFFFF', background: '#8590a6' },
          ],
        },
        options: { choices: [{ text: '已发布', value: 'published' }, { text: '草稿', value: 'draft' }] },
        note: '草稿不会出现在网站上',
        width: 'half',
        sort: 2,
      }, { default_value: 'published' }),
      field('slug', 'string', '标识（slug）', { required: true, interface: 'input', options: { slug: true }, note: '关卡内唯一，出现在网址中', width: 'half', sort: 4 }),
      field('title', 'string', '章节标题', { required: true, interface: 'input', sort: 5 }),
      field('body', 'text', '正文', { ...markdown, required: true, note: 'Markdown。代码块写成 ```python try 即生成「尝试一下」实例；故意报错的实例在代码中写上「预期报错」', sort: 6 }),
    ],
  },
  {
    collection: 'questions',
    meta: { icon: 'quiz', sort_field: 'sort', display_template: '{{qid}}', translations: zh('题目') },
    fields: [
      idField(),
      sortField(),
      field('qid', 'string', '题目编号', { required: true, interface: 'input', note: '关卡内唯一：小写字母、数字和连字符', width: 'half', sort: 3 }),
      field('type', 'string', '题型', {
        interface: 'select-dropdown',
        options: { choices: [{ text: '单选', value: 'single' }, { text: '多选', value: 'multi' }] },
        width: 'half',
        sort: 5,
      }, { default_value: 'single' }),
      field('question', 'text', '题干', { ...markdown, required: true, sort: 6 }),
      field('options', 'json', '选项', {
        required: true,
        interface: 'list',
        options: {
          template: '{{text}}',
          fields: [
            { field: 'text', type: 'string', name: '选项', meta: { interface: 'input', width: 'fill', required: true } },
            { field: 'correct', type: 'boolean', name: '正确答案', meta: { interface: 'boolean', width: 'half' } },
          ],
        },
        note: '2–6 个选项；勾选正确答案（单选恰好 1 个）',
        sort: 7,
      }),
      field('explanation', 'text', '解析', { ...markdown, required: true, sort: 8 }),
    ],
  },
  {
    collection: 'exercises',
    meta: { icon: 'code', sort_field: 'sort', display_template: '{{title}}', translations: zh('编程练习'), note: '章末的编程练习，在章节页面内作答；同一章内按拖动顺序排列' },
    fields: [
      idField(),
      sortField(),
      field('eid', 'string', '练习编号', { required: true, interface: 'input', note: '关卡内唯一：小写字母、数字和连字符，上线后不要修改', width: 'half', sort: 3 }),
      field('title', 'string', '标题', { required: true, interface: 'input', width: 'half', sort: 4 }),
      field('difficulty', 'string', '难度', {
        interface: 'select-dropdown',
        options: { choices: [{ text: '简单', value: 'easy' }, { text: '中等', value: 'medium' }, { text: '较难', value: 'hard' }] },
        width: 'half',
        sort: 5,
      }, { default_value: 'easy' }),
      field('timeout', 'integer', '时限（秒）', { interface: 'input', width: 'half', sort: 6 }, { default_value: 10 }),
      field('body', 'text', '题面', { ...markdown, required: true, sort: 7 }),
      field('starter', 'text', '起始代码', { ...pythonCode, required: true, sort: 8 }),
      field('test', 'text', '测试代码', { ...pythonCode, required: true, note: '接在学员代码之后运行，用 assert 加中文提示', sort: 9 }),
      field('solution', 'text', '参考答案', { ...pythonCode, required: true, note: '不会发给学员；用于校验测试', sort: 10 }),
    ],
  },
];

// 多对一关联：many_collection.many_field → one_collection；oneField 为“一”端显示列表的别名字段
export const RELATIONS = [
  { collection: 'courses', field: 'stage', related: 'stages', label: '所属阶段', required: true, oneField: 'courses', oneLabel: '关卡', sort: 2 },
  { collection: 'lessons', field: 'course', related: 'courses', label: '所属关卡', required: true, oneField: 'lessons', oneLabel: '章节', sort: 3 },
  { collection: 'questions', field: 'course', related: 'courses', label: '所属关卡', required: true, oneField: 'questions', oneLabel: '题库', sort: 2 },
  {
    collection: 'questions',
    field: 'lesson',
    related: 'lessons',
    label: '所属章节',
    required: false,
    note: '留空 = 闯关题库；选择章节 = 该章的章末练习',
    filter: { course: { _eq: '{{course}}' } },
    sort: 4,
  },
  { collection: 'exercises', field: 'lesson', related: 'lessons', label: '所属章节', required: true, oneField: 'exercises', oneLabel: '编程练习', sort: 2 },
];
