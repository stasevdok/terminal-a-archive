'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  available,
  base,
  groups,
  readArchive,
  sectionHash,
  sections,
  type Group,
  type Item,
  type Archive,
} from '../lib/model';
import { seed, withStories } from '../lib/stories';
import { connect, download, loadArchive, saveArchive } from '../lib/storage';
import { blankFilters, Catalog, Directory, selectItems, type Order } from './ui/catalog';
import { GroupPage, Artifact } from './ui/detail';
import { Editor } from './ui/editor';
import { Header, Icon, NotReady } from './ui/common';
function routeFor(hash: string) {
  const [path, q] = hash.replace(/^#\/?/, '').split('?');
  const [k, v] = path.split('/');
  let val = '';
  try {
    val = decodeURIComponent(v || '');
  } catch {}
  return { key: k || 'catalog', value: val, params: new URLSearchParams(q) };
}
const roleKey = 'ta-role:' + base;
export default function ArchivePage() {
  const [archive, setArchive] = useState<Archive>(seed),
    [local, mode] = useState<boolean | null>(null);
  const [staff, setStaff] = useState(false),
    [hash, setHash] = useState(''),
    [msg, note] = useState(''),
    [err, setErr] = useState('');
  const [query, search] = useState(''),
    [filters, filter] = useState(blankFilters),
    [list, toggleList] = useState(false);
  const [order, sort] = useState<Order>({ type: 'date', asc: false });
  const importFile = useRef<HTMLInputElement>(null);
  const { key, value, params } = routeFor(hash);
  const editor = key === 'new' || key === 'edit';
  const reset = () => {
    search('');
    filter(blankFilters);
  };
  const go = (path: string) => {
    window.location.hash = path;
    setHash(path);
    window.scrollTo(0, 0);
  };
  const setRole = (on: boolean) => {
    note('');
    setStaff(on);
    sessionStorage.setItem(roleKey, on ? '1' : '0');
    reset();
    go('#/catalog');
  };
  const start = useCallback(async () => {
    try {
      const shared = await connect();
      const saved = await loadArchive(shared);
      if (saved) setArchive(saved);
      mode(shared);
      setErr('');
    } catch {
      setErr('Хранилище не открылось. Проверьте соединение и разрешите хранение данных для сайта.');
    }
  }, []);
  useEffect(() => {
    const sync = () => {
      const next = location.hash || '#/catalog';
      if (next !== '#/catalog') note('');
      const route = routeFor(next);
      if (route.key === 'staff') {
        sessionStorage.setItem(roleKey, '1');
        setStaff(true);
        location.replace('#/catalog');
        return;
      }
      if (route.key === 'edit' || route.key === 'new') {
        setStaff(true);
        sessionStorage.setItem(roleKey, '1');
      }
      if (route.params.has('search')) search(route.params.get('search') || '');
      setHash(next);
      window.scrollTo(0, 0);
    };
    setStaff(sessionStorage.getItem(roleKey) === '1');
    sync();
    start();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [start]);
  useEffect(() => {
    if (local === null || editor) return;
    let stopped = false;
    async function refresh() {
      if (document.hidden) return;
      try {
        const v = await loadArchive(!!local, archive.rev);
        if (!stopped && v && v.rev > archive.rev) setArchive(v);
      } catch {
        if (!stopped) note('Нет соединения с архивом');
      }
    }
    const t = local ? setInterval(refresh, 4000) : undefined;
    window.addEventListener('focus', refresh);
    return () => {
      stopped = true;
      clearInterval(t);
      window.removeEventListener('focus', refresh);
    };
  }, [archive.rev, editor, local]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => note(''), 3400);
    return () => clearTimeout(t);
  }, [msg]);
  const update = async (data: Archive) => {
    if (local === null) throw Error('Дождитесь загрузки архива.');
    const next = await saveArchive(local, { ...data, rev: archive.rev + 1 });
    setArchive(next);
    reset();
    go('#/catalog');
  };
  async function commit(a: Item) {
    const edited = archive.items.find((i) => i.code === a.code);
    const items = edited ? archive.items.map((i) => (i.code === a.code ? a : i)) : [a, ...archive.items];
    await update({ ...archive, items, next: archive.next + (edited ? 0 : 1) });
    note(
      available(a)
        ? 'Опубликовано'
        : a.published
          ? 'Сохранено · Внутренний доступ'
          : 'Сохранено · Нужно дополнить',
    );
  }
  async function restore(file: File) {
    try {
      if (file.size > 150 * 1024 * 1024) throw Error('Размер копии превышает 150 МБ.');
      const v = withStories(readArchive(JSON.parse(await file.text())));
      if (
        !window.confirm(
          'Заменить текущий каталог из ' +
            archive.items.length +
            ' записей копией из ' +
            v.items.length +
            ' записей? Перед заменой сохранится файл с текущей версией.',
        )
      )
        return;
      download(archive);
      await update({ ...v, next: Math.max(v.next, archive.next) });
      note('Копия восстановлена');
    } catch (e) {
      window.alert(e instanceof SyntaxError ? 'Выберите JSON-файл архива.' : (e as Error).message);
    }
  }
  const current = archive.items.filter((a) => staff || available(a));
  const active = current.find((i) => i.code === value);
  const catalogProps = {
    staff,
    items: current,
    search: query,
    filters,
    change: filter,
    reset,
    list,
    setList: toggleList,
    order,
    sort,
  };
  const goSearch = (v: string) => {
    search(v);
    if (key !== 'catalog') {
      filter(blankFilters);
      go('#/catalog');
    }
  };
  const menu = (
    <>
      {staff ? (
        <>
          <button onClick={() => setRole(false)}>
            Вернуться к просмотру
            <Icon name="back" />
          </button>
          <button onClick={() => download(archive)}>
            Скачать копию архива <Icon name="descending" />
          </button>
          <button onClick={() => importFile.current?.click()}>
            Загрузить копию <Icon name="plus" />
          </button>
          <small>
            {local
              ? 'Данные хранятся на компьютере с локальным сервером.'
              : 'Изменения видны только в этом браузере. Переносите их через копию архива.'}
          </small>
        </>
      ) : (
        <button onClick={() => setRole(true)}>
          Вход для сотрудников <Icon name="arrow" />
        </button>
      )}
    </>
  );
  let view;
  if (editor && local !== null && (key === 'new' || active)) {
    return (
      <Editor
        key={hash}
        item={key === 'edit' ? active : undefined}
        archive={archive}
        commit={commit}
        cancel={() => go('#/catalog')}
        remove={async () => {
          await update({ ...archive, items: archive.items.filter((a) => a.code !== value) });
          note('Артефакт удалён');
        }}
      />
    );
  } else if (key === 'catalog' || key === 'staff') view = <Catalog {...catalogProps} />;
  else if (key === 'artifact' && active) {
    const from = params.get('from');
    const defaultSet = active.sets[0];
    const requested = routeFor(from || (defaultSet ? sectionHash('sets', defaultSet) : '#/catalog'));
    const group = groups.find((g) => g === requested.key && active[g].includes(requested.value));
    const arr = group
      ? current.filter((i) => i[group].includes(requested.value))
      : selectItems(catalogProps);
    const source = group
      ? { href: sectionHash(group, requested.value), label: sections[group], name: requested.value }
      : { href: '#/catalog', label: 'Артефакты', name: '' };
    view = (
      <Artifact
        key={active.code}
        item={active}
        staff={staff}
        source={source}
        arr={arr.some((i) => i.code === active.code) ? arr : current}
        category={(category) => {
          filter({ ...blankFilters, category });
          search('');
          go('#/catalog');
        }}
      />
    );
  } else if (groups.includes(key as Group)) {
    const g = key as Group;
    view = !value ? (
      <Directory items={current} group={g} query="" />
    ) : current.some((i) => i[g].includes(value)) ? (
      <GroupPage items={current} staff={staff} kind={g} name={value} />
    ) : (
      <NotReady />
    );
  } else view = local === null && !err ? null : <NotReady />;
  return (
    <>
      <Header
        active={key === 'artifact' ? 'catalog' : key}
        staff={staff}
        query={key === 'catalog' ? query : ''}
        search={(v) => {
          if (!v && key !== 'catalog') {
            reset();
            return;
          }
          goSearch(v);
        }}
        menu={menu}
      />
      <input
        type="file"
        hidden
        accept=".json,application/json"
        ref={importFile}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) restore(f);
          e.target.value = '';
        }}
      />
      {err && (
        <div className="storageError" role="alert">
          {err} <button onClick={start}>Повторить</button>
        </div>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
      {view}
    </>
  );
}
