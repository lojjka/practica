// Рендерер: чистые функции (данные -> DOM-элемент). Без innerHTML.
const STATUS_LABELS = {
  active: "Активен", suspended: "Приостановлен", pending: "Ожидает", disabled: "Отключён",
  draft: "Черновик", deprecated: "Устарела", success: "Успешно", denied: "Отказано", failed: "Ошибка"
};
const STATUS_TONE = {
  active: "success", success: "success", pending: "info", draft: "info",
  suspended: "warning", deprecated: "warning", denied: "warning", disabled: "error", failed: "error"
};
const ACTION_LABELS = {
  login: "Вход", "role.assign": "Назначение роли", "role.revoke": "Отзыв роли", "role.create": "Создание роли",
  "user.suspend": "Блокировка пользователя", "permission.grant": "Выдача права", "secrets.read": "Чтение секретов",
  "group.update": "Изменение группы", "role.change": "Изменение ролей", "mfa.enroll": "Подключение MFA", "policy.approve": "Утверждение политики",
  "report.export": "Экспорт отчёта", "billing.update": "Изменение тарифа", "password.reset": "Сброс пароля"
};
const RISK = { high: ["▲", "Высокий"], medium: ["■", "Средний"], low: ["▼", "Низкий"] };
const SCOPE = { global: "Глобальная", department: "Отдел", project: "Проект" };

const formatDate = (iso) =>
  new Date(iso).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Moscow" });

export function createElement(tag, { text, className, attrs = {}, children = [] } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  children.forEach((c) => node.append(c));
  return node;
}
const h = createElement;

export const renderTime = (iso) => h("time", { text: formatDate(iso), attrs: { datetime: iso } });
export const renderStatusBadge = (status) =>
  h("span", { text: STATUS_LABELS[status] ?? status, className: `badge badge--${STATUS_TONE[status] ?? "info"}` });
export const renderPriority = (level) =>
  h("span", {
    className: `priority priority--${level}`,
    children: [h("span", { text: RISK[level][0], attrs: { "aria-hidden": "true" } }), h("span", { text: `Риск: ${RISK[level][1].toLowerCase()}` })]
  });

const renderTags = (items, label) =>
  h("ul", { className: "tags", attrs: { "aria-label": label }, children: items.map((t) => h("li", { text: t, className: "tag" })) });
const nameOf = (list, id) => list.find((i) => i.id === id)?.fullName ?? id;
const dl = (rows, className) =>
  h("dl", {
    className,
    children: rows.flatMap(([k, v]) => [h("dt", { text: k }), h("dd", { children: [v instanceof Node ? v : document.createTextNode(String(v))] })])
  });

// шапка карточки: ID, заголовок, статус
const cardHeader = (id, title, status) =>
  h("header", {
    className: "card__header",
    children: [h("code", { text: id, className: "card__id" }), h("h3", { children: [h("button", { className: "link-btn", text: title, attrs: { type: "button" } })] }), renderStatusBadge(status)]
  });
const cardItem = (kind, id, className, children) =>
  h("li", { children: [h("article", { className, attrs: { "data-open": `${kind}:${id}` }, children })] });

export const renderEmpty = (text) => h("p", { className: "empty", text });

/* ---------- Пользователи ---------- */
const COLUMNS = [
  { key: "fullName", label: "Сотрудник", sortable: true }, { key: "department", label: "Отдел", sortable: true },
  { key: "status", label: "Статус", sortable: true }, { key: "roles", label: "Роли" }, { key: "groups", label: "Группы" },
  { key: "lastLoginAt", label: "Последний вход", sortable: true }, { key: "mfa", label: "MFA" }
];

export function renderUsersTable(users, roles, sort) {
  const roleNames = (u) => u.roleIds.map((id) => roles.find((r) => r.id === id)?.name ?? id);
  const ariaSort = (key) => (sort.key !== key ? "none" : sort.dir === "asc" ? "ascending" : "descending");

  const thead = h("thead", {
    children: [h("tr", {
      children: COLUMNS.map((c) =>
        h("th", {
          attrs: { scope: "col", ...(c.sortable ? { "aria-sort": ariaSort(c.key) } : {}) },
          children: c.sortable ? [h("button", { className: "sort-btn", text: c.label, attrs: { type: "button", "data-sort": c.key } })] : [document.createTextNode(c.label)]
        })
      )
    })]
  });

  const tbody = h("tbody", {
    children: users.map((u) =>
      h("tr", {
        attrs: { "data-open": `user:${u.id}` },
        children: [
          h("th", { attrs: { scope: "row", "data-label": "Сотрудник" }, children: [h("button", { className: "link-btn", text: u.fullName, attrs: { type: "button" } }), h("small", { text: u.email, className: "muted" })] }),
          h("td", { text: u.department, attrs: { "data-label": "Отдел" } }),
          h("td", { attrs: { "data-label": "Статус" }, children: [renderStatusBadge(u.status)] }),
          h("td", { attrs: { "data-label": "Роли" }, children: [renderTags(roleNames(u), "Роли пользователя")] }),
          h("td", { attrs: { "data-label": "Группы" }, children: [renderTags(u.groups, "Группы пользователя")] }),
          h("td", { attrs: { "data-label": "Последний вход" }, children: [renderTime(u.lastLoginAt)] }),
          h("td", { text: u.mfa.enabled ? u.mfa.method : "Выключена", attrs: { "data-label": "MFA" } })
        ]
      })
    )
  });

  return h("figure", {
    className: "table-scroll",
    children: [h("table", { children: [h("caption", { text: `Пользователи системы: ${users.length}` }), thead, tbody] })]
  });
}

export const renderUserCard = (u, roles) =>
  cardItem("user", u.id, "card", [
    cardHeader(u.id, u.fullName, u.status),
    h("p", { text: `${u.jobTitle}, ${u.department}` }),
    dl([["Email", u.email], ["MFA", u.mfa.enabled ? u.mfa.method : "Выключена"]], "card__fields"),
    h("footer", { className: "card__meta", children: [renderTime(u.lastLoginAt), renderTags(u.roleIds.map((id) => roles.find((r) => r.id === id)?.name ?? id), "Роли"), renderTags(u.groups, "Группы")] })
  ]);

export const renderUserCards = (users, roles) => h("ul", { className: "card-grid", children: users.map((u) => renderUserCard(u, roles)) });

/* ---------- Роли ---------- */
export const renderRoleCard = (role, users) =>
  cardItem("role", role.id, "card", [
    cardHeader(role.id, role.name, role.status),
    h("p", { text: role.description }),
    h("p", { className: "card__row", children: [h("span", { text: SCOPE[role.scope], className: "badge badge--accent" }), renderPriority(role.meta.riskLevel)] }),
    h("footer", { className: "card__meta", children: [renderTime(role.updatedAt), h("span", { text: `Ответственный: ${nameOf(users, role.owner)}` }), renderTags(role.permissions, "Права роли")] })
  ]);

export const renderRolesList = (roles, users) => h("ul", { className: "card-grid", children: roles.map((r) => renderRoleCard(r, users)) });

/* ---------- Аудит ---------- */
export const renderAuditEvent = (e, users) =>
  cardItem("event", e.id, `card audit audit--${STATUS_TONE[e.result]}`, [
    cardHeader(e.id, ACTION_LABELS[e.action] ?? e.action, e.result),
    h("p", { text: e.description }),
    dl([["Цель", e.target], ["IP", e.ipAddress]], "card__fields"),
    h("footer", { className: "card__meta", children: [renderTime(e.occurredAt), h("span", { text: `Исполнитель: ${nameOf(users, e.actorId)}` }), renderTags(e.tags, "Теги события")] })
  ]);

export const renderAuditList = (events, users) =>
  h("ol", { className: "card-grid", children: [...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).map((e) => renderAuditEvent(e, users)) });

/* ---------- Детальные карточки для модального окна ---------- */
export const userDetails = (u, roles) => ({
  id: u.id, title: u.fullName,
  body: dl([
    ["ID", u.id], ["Email", h("a", { text: u.email, attrs: { href: `mailto:${u.email}` } })], ["Отдел", u.department], ["Должность", u.jobTitle],
    ["Статус", renderStatusBadge(u.status)], ["Создан", renderTime(u.createdAt)], ["Последний вход", renderTime(u.lastLoginAt)],
    ["MFA", u.mfa.enabled ? u.mfa.method : "Выключена"],
    ["Роли", renderTags(u.roleIds.map((id) => roles.find((r) => r.id === id)?.name ?? id), "Роли")], ["Группы", renderTags(u.groups, "Группы")]
  ], "details")
});

export const roleDetails = (r, users) => ({
  id: r.id, title: r.name,
  body: dl([
    ["ID", r.id], ["Описание", r.description], ["Статус", renderStatusBadge(r.status)], ["Область", SCOPE[r.scope]], ["Приоритет", renderPriority(r.meta.riskLevel)],
    ["Ответственный", nameOf(users, r.owner)], ["Пересмотр, дней", r.meta.reviewCycleDays], ["Пользователей с ролью", users.filter((u) => u.roleIds.includes(r.id)).length],
    ["Создана", renderTime(r.createdAt)], ["Обновлена", renderTime(r.updatedAt)], ["Права", renderTags(r.permissions, "Права роли")]
  ], "details")
});

export const auditDetails = (e, users) => ({
  id: e.id, title: ACTION_LABELS[e.action] ?? e.action,
  body: dl([
    ["ID", e.id], ["Результат", renderStatusBadge(e.result)], ["Описание", e.description], ["Исполнитель", nameOf(users, e.actorId)], ["Цель", e.target],
    ["IP-адрес", e.ipAddress], ["Ресурс", e.details.resource], ["Клиент", e.details.userAgent], ["Время", renderTime(e.occurredAt)], ["Теги", renderTags(e.tags, "Теги")]
  ], "details")
});

/* ---------- Редактор ролей пользователя (для модального окна) ---------- */
export function renderRoleEditor(user, roles) {
  const note = { deprecated: " (устаревшая)", draft: " (черновик)" };
  return h("form", {
    className: "role-editor", attrs: { "aria-label": `Изменение ролей: ${user.fullName}` },
    children: [h("fieldset", { children: [
      h("legend", { text: "Изменить роли" }),
      ...roles.map((r) => {
        const assigned = user.roleIds.includes(r.id);
        const input = h("input", { attrs: { type: "checkbox", id: `re-${r.id}`, name: "role", value: r.id, ...(assigned ? { checked: "" } : {}), ...(r.status === "deprecated" && !assigned ? { disabled: "" } : {}) } });
        return h("span", { className: "check", children: [input, h("label", { text: r.name + (note[r.status] ?? ""), attrs: { for: `re-${r.id}` } })] });
      })
    ] })]
  });
}

/* ---------- Сводка ---------- */
export function renderStatusSummary(items, getValue, title, prefix) {
  const counts = items.reduce((acc, i) => ({ ...acc, [getValue(i)]: (acc[getValue(i)] ?? 0) + 1 }), {});
  return h("figure", {
    className: "summary",
    children: [
      h("figcaption", { text: title }),
      h("ul", {
        children: Object.entries(counts).map(([key, count]) =>
          h("li", { children: [
            h("label", { text: `${STATUS_LABELS[key] ?? key}: ${count}`, attrs: { for: `${prefix}-${key}` } }),
            h("meter", { attrs: { id: `${prefix}-${key}`, min: "0", max: String(items.length), value: String(count) } })
          ] })
        )
      })
    ]
  });
}
