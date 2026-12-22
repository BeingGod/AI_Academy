// 初始化或更新 Directus 中的教程内容结构、权限与 Webhook（可重复执行）。
// 由 deploy/deploy.sh 在 api 容器内调用：CMS_ADMIN_TOKEN 为 Directus 管理员令牌，CMS_TOKEN、CMS_WEBHOOK_SECRET 来自 .env。
import {
  createCollection,
  createField,
  createFlow,
  createOperation,
  createPermissions,
  createPolicy,
  createRelation,
  createRole,
  createUser,
  readCollections,
  readFieldsByCollection,
  readFlows,
  readOperations,
  readPermissions,
  readPolicies,
  readRelations,
  readRoles,
  readUsers,
  updateField,
  updateFlow,
  updateOperation,
  updateSettings,
  updateUser,
} from '@directus/sdk';
import { cmsErrorMessage, createCmsClient } from '../src/cms/client.js';
import { COLLECTIONS, CONTENT_COLLECTIONS, RELATIONS } from '../src/cms/schema.js';

const READER_POLICY = '智学 AI 接口（只读）';
const EDITOR_NAME = '教程编辑';
const API_USER_EMAIL = 'academy-api@example.com';
const FLOW_NAME = '教程变更后重建网站索引';

const env = process.env;
const cms = createCmsClient(env.CMS_URL, env.CMS_ADMIN_TOKEN);
const log = (message) => console.log(`[cms-setup] ${message}`);

async function fieldNames(collection) {
  return new Set((await cms.request(readFieldsByCollection(collection))).map((item) => item.field));
}

async function ensureCollections() {
  const existing = new Set((await cms.request(readCollections())).map((item) => item.collection));
  for (const definition of COLLECTIONS) {
    if (!existing.has(definition.collection)) {
      await cms.request(createCollection({ ...definition, schema: {} }));
      log(`创建集合 ${definition.collection}`);
      continue;
    }
    const fields = await fieldNames(definition.collection);
    for (const item of definition.fields) {
      if (!fields.has(item.field)) {
        await cms.request(createField(definition.collection, item));
        log(`创建字段 ${definition.collection}.${item.field}`);
      } else if (item.field !== 'id') {
        await cms.request(updateField(definition.collection, item.field, { meta: item.meta }));
      }
    }
  }
}

async function ensureRelations() {
  const relations = await cms.request(readRelations());
  for (const relation of RELATIONS) {
    const template = relation.related === 'stages' ? '{{name}}' : '{{title}}';
    const meta = {
      interface: 'select-dropdown-m2o',
      special: ['m2o'],
      required: relation.required,
      note: relation.note ?? null,
      width: 'half',
      sort: relation.sort,
      display: 'related-values',
      display_options: { template },
      options: { template, ...(relation.filter ? { filter: relation.filter } : {}) },
      translations: [{ language: 'zh-CN', translation: relation.label }],
    };
    if (!(await fieldNames(relation.collection)).has(relation.field)) {
      await cms.request(createField(relation.collection, { field: relation.field, type: 'integer', schema: { is_nullable: !relation.required }, meta }));
      log(`创建字段 ${relation.collection}.${relation.field}`);
    } else {
      await cms.request(updateField(relation.collection, relation.field, { meta }));
    }
    if (relation.oneField) {
      const oneMeta = {
        special: ['o2m'],
        interface: 'list-o2m',
        options: { template: relation.collection === 'questions' ? '{{qid}}' : '{{title}}', enableLink: true },
        translations: [{ language: 'zh-CN', translation: relation.oneLabel }],
        width: 'full',
        sort: 50,
      };
      if (!(await fieldNames(relation.related)).has(relation.oneField)) {
        await cms.request(createField(relation.related, { field: relation.oneField, type: 'alias', schema: null, meta: oneMeta }));
        log(`创建字段 ${relation.related}.${relation.oneField}`);
      } else {
        await cms.request(updateField(relation.related, relation.oneField, { meta: oneMeta }));
      }
    }
    if (!relations.some((item) => item.collection === relation.collection && item.field === relation.field)) {
      await cms.request(
        createRelation({
          collection: relation.collection,
          field: relation.field,
          related_collection: relation.related,
          schema: { on_delete: relation.required ? 'NO ACTION' : 'SET NULL' },
          meta: { one_field: relation.oneField ?? null, sort_field: relation.oneField ? 'sort' : null, one_deselect_action: 'nullify' },
        }),
      );
      log(`创建关联 ${relation.collection}.${relation.field} → ${relation.related}`);
    }
  }
}

async function ensurePolicy(name, values) {
  const [found] = await cms.request(readPolicies({ filter: { name: { _eq: name } }, fields: ['id'] }));
  if (found) return found.id;
  const created = await cms.request(createPolicy({ name, ...values }));
  log(`创建策略 ${name}`);
  return created.id;
}

async function ensurePermissions(policy, rules) {
  const current = await cms.request(readPermissions({ filter: { policy: { _eq: policy } }, fields: ['collection', 'action'], limit: -1 }));
  const have = new Set(current.map((item) => `${item.collection}:${item.action}`));
  const missing = rules.filter((rule) => !have.has(`${rule.collection}:${rule.action}`)).map((rule) => ({ fields: ['*'], ...rule, policy }));
  if (missing.length) await cms.request(createPermissions(missing));
}

async function ensureAccess() {
  const reader = await ensurePolicy(READER_POLICY, { icon: 'key', app_access: false, admin_access: false, description: '网站后端读取教程内容' });
  await ensurePermissions(reader, CONTENT_COLLECTIONS.map((collection) => ({ collection, action: 'read' })));

  if (!env.CMS_TOKEN) throw new Error('.env 中缺少 CMS_TOKEN');
  const [apiUser] = await cms.request(readUsers({ filter: { email: { _eq: API_USER_EMAIL } }, fields: ['id'] }));
  if (apiUser) {
    await cms.request(updateUser(apiUser.id, { token: env.CMS_TOKEN, status: 'active' }));
  } else {
    await cms.request(createUser({ first_name: '智学 AI 接口', email: API_USER_EMAIL, token: env.CMS_TOKEN, status: 'active', policies: [{ policy: reader }] }));
    log('创建只读接口账号');
  }

  const editor = await ensurePolicy(EDITOR_NAME, { icon: 'edit', app_access: true, admin_access: false, description: '编辑教程、题库与编程挑战' });
  await ensurePermissions(editor, [
    ...CONTENT_COLLECTIONS.flatMap((collection) => ['create', 'read', 'update', 'delete'].map((action) => ({ collection, action }))),
    ...['create', 'read', 'update', 'delete'].map((action) => ({ collection: 'directus_files', action })),
    { collection: 'directus_folders', action: 'read' },
  ]);
  const [role] = await cms.request(readRoles({ filter: { name: { _eq: EDITOR_NAME } }, fields: ['id'] }));
  if (!role) {
    await cms.request(createRole({ name: EDITOR_NAME, icon: 'edit', description: '在后台编写教程', policies: [{ policy: editor }] }));
    log(`创建角色 ${EDITOR_NAME}`);
  }

  const [publicPolicy] = await cms.request(readPolicies({ filter: { name: { _eq: '$t:public_label' } }, fields: ['id'] }));
  if (publicPolicy) await ensurePermissions(publicPolicy.id, [{ collection: 'directus_files', action: 'read' }]);
}

async function ensureFlow() {
  if (!env.CMS_WEBHOOK_SECRET) throw new Error('.env 中缺少 CMS_WEBHOOK_SECRET');
  const options = {
    method: 'POST',
    url: env.CMS_WEBHOOK_URL || 'http://api:3000/api/cms/webhook',
    headers: [
      { header: 'Content-Type', value: 'application/json' },
      { header: 'X-CMS-Secret', value: env.CMS_WEBHOOK_SECRET },
    ],
    body: '{"event":"{{$trigger.event}}"}',
  };
  const trigger = { type: 'action', scope: ['items.create', 'items.update', 'items.delete'], collections: CONTENT_COLLECTIONS };
  let [flow] = await cms.request(readFlows({ filter: { name: { _eq: FLOW_NAME } }, fields: ['id', 'operation'] }));
  if (!flow) {
    flow = await cms.request(createFlow({ name: FLOW_NAME, icon: 'sync', status: 'active', trigger: 'event', accountability: null, options: trigger }));
    log('创建自动重建索引的 Flow');
  } else {
    await cms.request(updateFlow(flow.id, { status: 'active', options: trigger }));
  }
  const [operation] = await cms.request(readOperations({ filter: { flow: { _eq: flow.id } }, fields: ['id'] }));
  if (operation) {
    await cms.request(updateOperation(operation.id, { options }));
  } else {
    const created = await cms.request(
      createOperation({ flow: flow.id, key: 'notify_api', name: '通知网站重建索引', type: 'request', position_x: 19, position_y: 1, options }),
    );
    await cms.request(updateFlow(flow.id, { operation: created.id }));
  }
}

try {
  await ensureCollections();
  await ensureRelations();
  await ensureAccess();
  await ensureFlow();
  await cms.request(updateSettings({ project_name: '智学 AI 教程管理', project_color: '#056de8', default_language: 'zh-CN', public_registration: false }));
  log('完成');
} catch (error) {
  console.error(`[cms-setup] 失败：${cmsErrorMessage(error)}`);
  process.exit(1);
}
