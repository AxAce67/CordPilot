import { ask } from "../../components/confirm";
import {
  ArrowDown,
  ArrowUp,
  Plus,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Copy,
  Settings2,
  Shield,
  Send,
  Folder,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { ManagementData } from "../../api";

import { SaveBar, type Props } from "./Fields";
import { AccessIcon, ChannelIcon, channelGroups, Dialog, Filter } from "./Channels";

type Item = {
  id?: string;
  name: string;
  type?: string;
  topic?: string;
  hoist?: boolean;
  mentionable?: boolean;
  color?: string | number;
};
const voice = (item: Item) => item.type === "voice" || item.type === "stage";
const groups = ["channels", "categories", "roles"] as const;
type Group = (typeof groups)[number];
type Selection = { item: Item; parent: string; group: Group; copy?: Item };
const ref = ({ id, name, type }: Item) => ({ id, name, type });
function children(data: ManagementData, parent: string, channels: Item[]) {
  const cat = data.categories.find((c) => c.id === parent);
  return cat ? { categories: [{ ...ref(cat), channels }] } : { channels };
}
function color(item: Item) {
  return typeof item.color === "number"
    ? "#" + item.color.toString(16).padStart(6, "0")
    : item.color
      ? "#" + item.color.replace("#", "")
      : "#000000";
}
function newLabel(group: Group, ja: boolean) {
  return ja
    ? { channels: "新しいチャンネル", categories: "新しいカテゴリ", roles: "新しいロール" }[group]
    : { channels: "New channel", categories: "New category", roles: "New role" }[group];
}
function Kind({ item, group }: Pick<Selection, "item" | "group">) {
  if (group === "roles")
    return <span className="role-dot" style={{ background: item.color ? color(item) : "var(--muted)" }} />;
  return group === "categories" ? <Folder size={17} /> : <ChannelIcon type={item.type} />;
}

function initial(data: ManagementData, key: string | null): Selection | undefined {
  const lists = channelGroups(data);
  const parent = lists.find((g) => g.channels.some((c) => c.id === key)) ?? lists.find((g) => g.channels.length);
  const item = parent?.channels.find((c) => c.id === key) ?? parent?.channels[0];
  if (item && parent) return { item, parent: parent.id, group: "channels" };
}
export function Structure(props: Props) {
  const [params] = useSearchParams();
  const channel = params.get("channel");
  return <Editor key={channel} {...props} first={initial(props.data, channel)} />;
}
function Editor({ data, id, ja, plan, first }: Props & { first?: Selection }) {
  const [group, choose] = useState<Group>("channels");
  const [current, select] = useState(first);
  const [mobile, show] = useState(!!new URLSearchParams(location.search).get("channel") && !!first);
  const [q, set] = useState("");
  const [dirty, mark] = useState(false);
  const [menu, options] = useState<Selection>();
  const [version, reset] = useState(0);
  const lists = channelGroups(data).map((g) => ({
    ...g,
    channels: [...g.channels].sort((a, b) => Number(voice(a)) - Number(voice(b))),
  }));
  const passing = useRef(false);
  const leave = async () =>
    !dirty ||
    ask({
      title: ja ? "編集中の変更を破棄しますか？" : "Discard unsaved changes?",
      body: ja ? "保存していない変更は失われます。" : "Your unsaved edits will be lost.",
      action: ja ? "破棄して移動" : "Discard",
      danger: true,
    });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const guard = (e: MouseEvent) => {
      if (
        passing.current ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0 ||
        !(e.target instanceof Element)
      )
        return;
      const target = e.target.closest("a,button[data-refresh]");
      if (!target || target.getAttribute("target") === "_blank") return;
      e.preventDefault();
      e.stopPropagation();
      void leave().then((ok) => {
        if (!ok) return;
        passing.current = true;
        (target as HTMLElement).click();
        passing.current = false;
      });
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty, ja]);
  const open = async (next: Selection) => {
    if (!(await leave())) return;
    if (window.matchMedia("(max-width:740px)").matches) window.scrollTo(0, 0);
    mark(false);
    select(next);
    show(true);
    options(undefined);
    reset((v) => v + 1);
    choose(next.group);
  };
  const add = (parent = "") =>
    open({ item: { name: "", type: group === "channels" ? "text" : undefined }, group, parent });
  const items = (parent: string): Item[] =>
    group === "channels" ? (lists.find((g) => g.id === parent)?.channels ?? []) : data[group];
  async function move(s: Selection, to: number) {
    const list = items(s.parent);
    const from = list.indexOf(s.item);
    if (from < 0 || !list[to] || voice(list[to]) !== voice(s.item) || from === to || !(await leave())) return;
    const order = list.map(ref);
    order.splice(to, 0, ...order.splice(from, 1));
    options(undefined);
    plan(group === "channels" ? children(data, s.parent, order) : { [group]: order });
  }
  const base = "/dashboard/" + id;
  return (
    <div className={"studio" + (mobile ? " editing" : "")}>
      <Tree
        {...{ data, group, ja, items, lists, current, open, add, options, move, q, set }}
        changeGroup={async (g) => {
          if (group === g || !(await leave())) return;
          const item = data[g][0];
          select(g === "channels" ? first : item ? { item, group: g, parent: "" } : undefined);
          mark(false);
          choose(g);
          show(false);
          set("");
          reset((v) => v + 1);
        }}
      />
      <div className="studio-edit">
        <button
          className="tree-back"
          onClick={async () => {
            if (await leave()) {
              mark(false);
              reset((v) => v + 1);
              show(false);
            }
          }}
        >
          ‹ {ja ? "一覧に戻る" : "Back to list"}
        </button>
        {current ? (
          <>
            <div className="studio-heading">
              <Kind {...current} />
              <h2>
                {current.item.name ||
                  (current.copy ? (ja ? "チャンネルを複製" : "Duplicate channel") : newLabel(current.group, ja))}
              </h2>
            </div>
            <EditItem
              key={version}
              {...current}
              data={data}
              ja={ja}
              plan={plan}
              edit={(item) => select({ ...current, item })}
              dirty={dirty}
              mark={mark}
              reset={() => {
                mark(false);
                reset((v) => v + 1);
              }}
              categories={
                <>
                  {lists.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name || (ja ? "カテゴリなし" : "Uncategorized")}
                    </option>
                  ))}
                </>
              }
            />
            {current.item.id && group !== "categories" && <Links {...current} base={base} ja={ja} />}
          </>
        ) : (
          <p className="empty">
            {ja
              ? "左の一覧から選ぶと編集できます。＋ で新しく作成します。"
              : "Pick an item on the left to edit it, or choose + to create one."}
          </p>
        )}
      </div>
      {menu && (
        <RowMenu
          {...{ menu, ja, options, open, items, move, base }}
          remove={(s) => {
            options(undefined);
            plan({ delete: { [s.group === "roles" ? "roles" : "channels"]: [s.item.id] } });
          }}
        />
      )}
    </div>
  );
}
function Links({ item, group, base, ja }: Selection & { base: string; ja: boolean }) {
  const query = group === "roles" ? "?role=" : "?channel=";
  return (
    <div className="studio-links">
      <Link to={base + "/permissions" + query + item.id}>
        <Shield size={16} />
        {ja ? "権限を設定" : "Permissions"}
      </Link>
      {["text", "announcement"].includes(item.type!) && (
        <Link to={base + "/messages?channel=" + item.id}>
          <Send size={16} />
          {ja ? "メッセージを作成" : "Compose message"}
        </Link>
      )}
    </div>
  );
}
function EditItem({
  data,
  group,
  item,
  edit,
  parent,
  categories,
  copy,
  dirty,
  mark,
  reset,
  ja,
  plan,
}: Omit<Props, "id"> & {
  group: (typeof groups)[number];
  item: Item;
  copy?: Item;
  dirty: boolean;
  mark: (v: boolean) => void;
  reset: () => void;
  edit: (item: Item) => void;
  parent: string;
  categories: React.ReactNode;
}) {
  const [error, fail] = useState<string>();
  return (
    <form
      onChange={() => {
        mark(true);
        fail(undefined);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const entry = { id: item.id, name: String(f.get("name")).trim() };
        if (!entry.name) return;
        if (group !== "channels" && !item.id && data[group].some((c) => c.name === entry.name)) {
          return fail(ja ? "同じ名前がすでにあります。別の名前にしてください。" : "That name is already in use.");
        }
        if (group === "channels") {
          const dest = copy ? parent : String(f.get("parent"));
          if (!voice(item)) entry.name = entry.name.toLowerCase().replace(/\s+/g, "-");
          if (
            !item.id &&
            channelGroups(data)
              .flatMap((g) => g.channels)
              .some((c) => c.name === entry.name && c.type === item.type)
          ) {
            return fail(
              ja
                ? "同じ名前のチャンネルがすでにあります。別の名前にしてください。"
                : "A channel with that name already exists.",
            );
          }
          const topic = f.has("topic") ? String(f.get("topic")) : undefined;
          if (copy) plan({ channel: copy.id, name: entry.name, topic }, "copy_channel");
          else plan(children(data, dest, [{ ...entry, type: item.type, topic }]));
        } else if (group === "roles")
          plan({
            roles: [{ ...entry, hoist: f.has("hoist"), mentionable: f.has("mentionable"), color: f.get("color") }],
          });
        else plan({ [group]: [entry] });
      }}
    >
      {copy && (
        <p className="notice">
          {ja
            ? "設定と権限をそのまま複製します。メッセージは含みません。"
            : "Copies settings and permissions, without messages."}
        </p>
      )}
      <label>
        {ja ? "名前" : "Name"}
        <input name="name" required maxLength={100} defaultValue={item.name} />
        {group === "channels" && !voice(item) && (
          <small className="text-muted">
            {ja
              ? "テキスト系のチャンネル名は小文字になり、空白は - に変わります。"
              : "Text channel names become lowercase with spaces as -."}
          </small>
        )}
      </label>
      {group === "channels" && (
        <>
          <label>
            {ja ? "種類" : "Type"}
            <select
              disabled={!!item.id || !!copy}
              value={item.type}
              onChange={(e) => edit({ ...item, type: e.target.value })}
            >
              {["text", "voice", "announcement", "forum", "stage"].map((t) => (
                <option key={t} value={t}>
                  {ja
                    ? (
                        {
                          text: "テキスト",
                          voice: "ボイス",
                          announcement: "アナウンス",
                          forum: "フォーラム",
                          stage: "ステージ",
                        } as Record<string, string>
                      )[t]
                    : t}
                </option>
              ))}
            </select>
          </label>
          <label>
            {ja ? "移動先" : "Category"}
            <select disabled={!!copy} name="parent" defaultValue={parent}>
              {categories}
            </select>
          </label>
          {["text", "announcement", "forum"].includes(item.type!) && (
            <label>
              {ja ? "トピック（チャンネル名の横に出る説明）" : "Topic"}
              <textarea name="topic" defaultValue={item.topic} maxLength={1024} />
            </label>
          )}
        </>
      )}
      {group === "roles" && (
        <>
          <label>
            {ja ? "ロールの色" : "Role color"} <input type="color" name="color" defaultValue={color(item)} />
          </label>
          <label className="check">
            <input type="checkbox" name="hoist" defaultChecked={item.hoist} />
            <span>
              {ja ? "オンラインメンバーを分けて表示" : "Display separately"}
              <small>
                {ja
                  ? "メンバー一覧で、このロールの人を見出し付きで並べます。"
                  : "Members with this role get their own section in the member list."}
              </small>
            </span>
          </label>
          <label className="check">
            <input type="checkbox" name="mentionable" defaultChecked={item.mentionable} />
            <span>
              {ja ? "誰でもメンションできる" : "Allow anyone to mention"}
              <small>
                {ja ? "オフでも、権限のある人はメンションできます。" : "People with permission can always mention it."}
              </small>
            </span>
          </label>
        </>
      )}
      {error && (
        <p role="alert" className="notice danger">
          {error}
        </p>
      )}
      <SaveBar ja={ja} dirty={dirty || !item.id} discard={reset} />
    </form>
  );
}
type TreeActions = {
  ja: boolean;
  items: (parent: string) => Item[];
  open: (s: Selection) => void;
  options: (s?: Selection) => void;
  move: (s: Selection, to: number) => void;
};
function RowMenu({
  menu,
  ja,
  options,
  open,
  items,
  move,
  base,
  remove,
}: TreeActions & { menu: Selection; base: string; remove: (s: Selection) => void }) {
  const group = menu.group;
  return (
    <Dialog title={menu.item.name} close={() => options(undefined)}>
      <div className="cp-list">
        <button onClick={() => open(menu)}>
          <Settings2 size={16} />
          {ja ? "編集" : "Edit"}
        </button>
        {group === "channels" && (
          <button
            onClick={() =>
              open({
                ...menu,
                copy: menu.item,
                item: { ...menu.item, id: undefined, name: menu.item.name.slice(0, 94) + "-copy" },
              })
            }
          >
            <Copy size={16} />
            {ja ? "チャンネルを複製" : "Duplicate channel"}
          </button>
        )}
        {[-1, 1].map((dir) => {
          const list = items(menu.parent),
            to = list.indexOf(menu.item) + dir;
          return (
            <button
              key={dir}
              disabled={!list[to] || voice(list[to]) !== voice(menu.item)}
              onClick={() => move(menu, to)}
            >
              {dir < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
              {dir < 0 ? (ja ? "上へ" : "Move up") : ja ? "下へ" : "Move down"}
            </button>
          );
        })}
        {group !== "categories" && <Links {...menu} base={base} ja={ja} />}
        {menu.item.id !== undefined && menu.item.name !== "@everyone" && (
          <button className="text-danger" onClick={() => remove(menu)}>
            <Trash2 size={16} />
            {ja ? "削除する" : "Delete"}
          </button>
        )}
      </div>
    </Dialog>
  );
}
function Tree({
  data,
  group,
  ja,
  items,
  lists,
  current,
  open,
  add,
  options,
  move,
  q,
  set,
  changeGroup,
}: TreeActions & {
  data: ManagementData;
  group: Group;
  lists: ReturnType<typeof channelGroups>;
  current?: Selection;
  add: (parent?: string) => void;
  q: string;
  set: (v: string) => void;
  changeGroup: (group: Group) => void;
}) {
  const [collapsed, fold] = useState<string[]>([]);
  const [drag, start] = useState<Selection>();
  const match = (name: string) => name.toLowerCase().includes(q.trim().toLowerCase());
  function row(item: Item, parent: string) {
    const s = { group, parent, item };
    const mode = data.everyone?.[item.id!];
    return (
      <div
        key={item.id}
        className={"tree-row" + (current?.item.id === item.id ? " selected" : "")}
        draggable={!q}
        onDragStart={() => start(s)}
        onDragEnd={() => start(undefined)}
        onDragOver={(e) => {
          if (drag?.parent === parent && voice(drag.item) === voice(item)) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (drag?.parent === parent) move(drag, items(parent).indexOf(item));
          start(undefined);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          options(s);
        }}
      >
        <button className="flex-1" aria-pressed={current?.item.id === item.id} onClick={() => open(s)}>
          <Kind {...s} />
          <span className="truncate">{item.name}</span>
          {group === "channels" && <AccessIcon mode={mode} ja={ja} />}
        </button>
        <button aria-label={item.name + (ja ? " の操作" : " actions")} onClick={() => options(s)}>
          <MoreHorizontal size={17} />
        </button>
      </div>
    );
  }
  const visible = lists
    .map((g) => ({ ...g, channels: g.channels.filter((c) => match(c.name) || match(g.name)) }))
    .filter((g) => g.channels.length || (g.id && match(g.name)));
  const labels = ja ? ["チャンネル", "カテゴリ", "ロール"] : ["Channels", "Categories", "Roles"];
  return (
    <div className="studio-tree">
      <div className="switcher">
        {groups.map((g, i) => (
          <button key={g} aria-pressed={g === group} onClick={() => changeGroup(g)}>
            {labels[i]}
          </button>
        ))}
      </div>
      <div className="flex gap-2 items-center">
        <Filter q={q} set={set} label={ja ? "検索" : "Search"} />
        <button className="tree-add" aria-label={ja ? "追加" : "Add"} onClick={() => add()}>
          <Plus size={19} />
        </button>
      </div>
      <div className="tree-scroll">
        {group === "channels"
          ? visible.map((g) => {
              const closed = !q && collapsed.includes(g.id);
              const Arrow = closed ? ChevronRight : ChevronDown;
              return (
                <div key={g.id}>
                  {g.id && (
                    <div className="tree-head">
                      <button
                        aria-expanded={!closed}
                        className="flex flex-1 items-center gap-1 min-w-0"
                        onClick={() => {
                          set("");
                          fold(closed ? collapsed.filter((k) => k !== g.id) : [...collapsed, g.id]);
                        }}
                      >
                        <Arrow size={15} />
                        <span className="truncate">{g.name}</span>
                      </button>
                      <button aria-label={g.name + (ja ? " に追加" : " add channel")} onClick={() => add(g.id)}>
                        <Plus size={16} />
                      </button>
                    </div>
                  )}
                  {!closed && g.channels.map((c) => row(c, g.id))}
                </div>
              );
            })
          : items("")
              .filter((c) => match(c.name))
              .map((c) => row(c, ""))}
        {!(group === "channels" ? visible.length : items("").some((c) => match(c.name))) && (
          <p className="p-3 text-muted">
            {q
              ? ja
                ? "一致する項目はありません。"
                : "No matches."
              : ja
                ? "まだありません。＋ で作成できます。"
                : "Nothing yet. Choose + to create one."}
          </p>
        )}
      </div>
    </div>
  );
}
