import { users, roles, auditEvents } from "./data.js";
import {
  renderUsersTable, renderUserCards, renderRolesList, renderAuditList, renderStatusSummary, renderEmpty,
  userDetails, roleDetails, auditDetails, renderRoleEditor
} from "./renderer.js";
import { initNav, createModal } from "./ui.js";

const $ = (s) => document.querySelector(s);

// ---- изменения ролей сохраняются в localStorage (данные в data.js остаются исходными) ----
const ADMIN_ID = "u-01"; // от имени кого фиксируются изменения в журнале аудита
const KEY_ROLES = "iam-role-overrides", KEY_AUDIT = "iam-audit-extra";
const load = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const persist = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* недоступно */ } };
const overrides = load(KEY_ROLES, {});
users.forEach((u) => {
  if (Array.isArray(overrides[u.id])) u.roleIds = overrides[u.id].filter((id) => roles.some((r) => r.id === id));
});
auditEvents.push(...load(KEY_AUDIT, []));
const collator = new Intl.Collator("ru");
const state = { query: "", dept: "", statuses: new Set(), view: "table", sort: { key: "fullName", dir: "asc" } };

const filterUsers = (list, { query, dept, statuses }) => {
  const q = query.trim().toLowerCase();
  return list.filter((u) =>
    (!q || `${u.fullName} ${u.email} ${u.jobTitle}`.toLowerCase().includes(q)) &&
    (!dept || u.department === dept) && (!statuses.size || statuses.has(u.status)));
};
const sortUsers = (list, { key, dir }) =>
  [...list].sort((a, b) => (dir === "asc" ? 1 : -1) * collator.compare(String(a[key]), String(b[key])));

const form = $("#filters");
const mount = (sel, ...nodes) => $(sel).replaceChildren(...nodes);

function renderUsers() {
  const list = sortUsers(filterUsers(users, state), state.sort);
  const node = !list.length ? renderEmpty("По заданным фильтрам ничего не найдено.")
    : state.view === "table" ? renderUsersTable(list, roles, state.sort) : renderUserCards(list, roles);
  mount("#users-content", node);
  mount("#summary-content",
    renderStatusSummary(list, (u) => u.status, "Пользователи (по фильтру)", "su"),
    renderStatusSummary(auditEvents, (e) => e.result, "События аудита", "se"));
  const isDefault = !state.query && !state.dept && !state.statuses.size && state.view === "table" && state.sort.key === "fullName" && state.sort.dir === "asc";
  $("#f-reset").disabled = isDefault;
}

function readFilters() {
  const data = new FormData(form);
  state.query = data.get("query") ?? "";
  state.dept = data.get("dept") ?? "";
  state.statuses = new Set(data.getAll("status"));
  state.view = data.get("view") ?? "table";
  const sort = data.get("sort");
  if (sort) { const [key, dir] = sort.split(":"); state.sort = { key, dir }; }
  renderUsers();
}

// заполнение выпадающего списка отделов
const deptSelect = $("#f-dept");
[...new Set(users.map((u) => u.department))].sort(collator.compare).forEach((d) => {
  const o = document.createElement("option"); o.value = d; o.textContent = d; deptSelect.append(o);
});

form.addEventListener("input", readFilters);
form.addEventListener("reset", () => setTimeout(readFilters, 0));
form.addEventListener("submit", (e) => e.preventDefault());

mount("#roles-content", renderRolesList(roles, users));
mount("#audit-content", renderAuditList(auditEvents, users));
renderUsers();

const selectedRoles = (editor) => [...editor.querySelectorAll('input[name="role"]:checked')].map((i) => i.value);
const hasChanges = (user, editor) => {
  const next = selectedRoles(editor);
  return next.length !== user.roleIds.length || next.some((id) => !user.roleIds.includes(id));
};

function saveRoles(user, editor) {
  const next = selectedRoles(editor);
  const added = next.filter((id) => !user.roleIds.includes(id));
  const removed = user.roleIds.filter((id) => !next.includes(id));
  if (!added.length && !removed.length) return;
  const nm = (id) => roles.find((r) => r.id === id)?.name ?? id;
  user.roleIds = next;
  overrides[user.id] = next;
  persist(KEY_ROLES, overrides);
  const event = {
    id: `e-${String(auditEvents.length + 1).padStart(3, "0")}`, action: "role.change", actorId: ADMIN_ID, target: user.id,
    description: `Изменены роли: ${user.fullName}.` + (added.length ? ` Добавлено: ${added.map(nm).join(", ")}.` : "") + (removed.length ? ` Убрано: ${removed.map(nm).join(", ")}.` : ""),
    result: "success", occurredAt: new Date().toISOString(), ipAddress: "10.0.4.21",
    details: { resource: "roles", userAgent: "IAM Console" }, tags: ["roles", "manual"]
  };
  auditEvents.push(event);
  persist(KEY_AUDIT, [...load(KEY_AUDIT, []), event]);
  renderUsers();
  mount("#audit-content", renderAuditList(auditEvents, users));
}

// модальное окно
const modal = createModal($("#modal"));
const finders = {
  user: (id) => userDetails(users.find((u) => u.id === id), roles),
  role: (id) => roleDetails(roles.find((r) => r.id === id), users),
  event: (id) => auditDetails(auditEvents.find((e) => e.id === id), users)
};

$("main").addEventListener("click", (e) => {
  const sortBtn = e.target.closest("[data-sort]");
  if (sortBtn) {
    const key = sortBtn.dataset.sort;
    state.sort = { key, dir: state.sort.key === key && state.sort.dir === "asc" ? "desc" : "asc" };
    $("#f-sort").value = `${key}:${state.sort.dir}`;
    renderUsers();
    $(`[data-sort="${key}"]`)?.focus();
    return;
  }
  const item = e.target.closest("[data-open]");
  if (!item) return;
  const [kind, id] = item.dataset.open.split(":");
  const trigger = item.querySelector(".link-btn") ?? item;
  if (kind !== "user") { modal.open({ ...finders[kind](id), trigger }); return; }

  const user = users.find((u) => u.id === id);
  const details = userDetails(user, roles);
  const editor = renderRoleEditor(user, roles);
  const body = document.createDocumentFragment();
  body.append(details.body, editor);
  editor.addEventListener("input", () => modal.setSaveEnabled(hasChanges(user, editor)));
  modal.open({ id: details.id, title: details.title, body, trigger, onSave: () => { saveRoles(user, editor); modal.close(); } });
});

initNav();
