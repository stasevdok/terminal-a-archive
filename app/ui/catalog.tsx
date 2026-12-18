import { typeset } from '../../lib/typography';
import { useState } from 'react';
import {
  categories,
  dateParts,
  groupValues,
  groups,
  matches,
  normalize,
  sectionHash,
  sections,
  stamp,
  uniq,
  type Group,
  type Item,
} from '../../lib/model';
import { Icon, Status, Tiles, hrefFor } from './common';
import { src } from '../../lib/model';

export const blankFilters = {
  status: '',
  access: '',
  category: '',
  period: '',
  people: '',
  events: '',
  sets: '',
};
export type Filters = typeof blankFilters;
export type Order = { type: 'title' | 'date'; asc: boolean };
type Props = {
  items: Item[];
  staff: boolean;
  search: string;
  filters: Filters;
  change: (f: Filters) => void;
  reset: () => void;
  list: boolean;
  setList: (v: boolean) => void;
  order: Order;
  sort: (o: Order) => void;
};
const states = ['Нужно дополнить', 'Опубликовано'];
const access = ['Внутренний', 'Публичный'];
const fields: { [K in keyof Filters]: [string, string] } = {
  status: ['Статус', 'Все статусы'],
  access: ['Доступ', 'Любой доступ'],
  category: ['Категория', 'Все категории'],
  period: ['Период', 'Все годы'],
  people: ['Люди', 'Все люди'],
  events: ['События', 'Все события'],
  sets: ['Подборки', 'Все подборки'],
};
function years(item: Item) {
  const p = dateParts(item.date);
  if (!p[0]) return [];
  const low = p[0].year,
    high = p.at(-1)!.year;
  return Array.from({ length: high - low + 1 }, (_, i) => String(low + i));
}
export function selectItems({
  items,
  staff,
  search,
  filters: f,
  order,
}: Pick<Props, 'items' | 'staff' | 'search' | 'filters' | 'order'>) {
  const view = items.filter(
    (a) =>
      matches(a, search) &&
      (!f.category || a.category === f.category) &&
      (!f.period || years(a).includes(f.period)) &&
      (!staff ||
        ((!f.status || states[+a.published] === f.status) &&
          (!f.access || access[+a.visible] === f.access))) &&
      groups.every((k) => !f[k] || a[k].includes(f[k])),
  );
  return staff
    ? view
    : view.sort((a, b) => {
        if (order.type === 'date' && Boolean(a.date) !== Boolean(b.date)) return a.date ? -1 : 1;
        const diff =
          order.type === 'date'
            ? stamp(a.date) - stamp(b.date)
            : a.title.localeCompare(b.title, 'ru', { numeric: true });
        return diff * (order.asc ? 1 : -1);
      });
}
export function Catalog(props: Props) {
  const { items, staff, filters: f, change, list, setList, order, sort, reset } = props;
  const [open, setOpen] = useState(false);
  const shown = selectItems(props);
  const opts = {
    category: categories,
    status: states,
    access,
    period: uniq(items.flatMap(years)).sort().reverse(),
    people: groupValues(items, 'people'),
    sets: groupValues(items, 'sets'),
    events: groupValues(items, 'events'),
  };
  const filterKeys = (Object.keys(fields) as (keyof Filters)[]).filter(
    (k) => staff || !['status', 'access'].includes(k),
  );
  const count = filterKeys.filter((k) => f[k]).length;
  const arr = [
    ['date', 'По дате'],
    ['title', 'По названию'],
  ] as const;
  const add = (
    <a className="btn black add" href="#/new">
      Добавить артефакт
      <Icon name="add" />
    </a>
  );
  return (
    <main>
      <div className="bar">
        <h1>
          Артефакты<sup>[{shown.length}]</sup>
        </h1>
        <div className="controls">
          {staff ? (
            <div className="viewSwitch">
              {[false, true].map((v) => (
                <button key={String(v)} aria-pressed={list === v} onClick={() => setList(v)}>
                  <Icon name={v ? 'list' : 'grid'} />
                  {v ? 'Список' : 'Сетка'}
                </button>
              ))}
            </div>
          ) : (
            <div className="sort">
              {arr.map(([k, label]) => (
                <button
                  key={k}
                  aria-pressed={order.type === k}
                  title={order.type === k ? (order.asc ? 'По возрастанию' : 'По убыванию') : label}
                  onClick={() => sort({ type: k, asc: k === order.type ? !order.asc : k === 'title' })}
                >
                  {order.type === k && (
                    <Icon name={open ? 'sort' : 'descending'} cls={order.asc ? 'reverse' : ''} />
                  )}
                  {label}
                </button>
              ))}
            </div>
          )}
          <button
            className={'btn filter ' + (open ? 'black' : '')}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            Фильтры{count > 0 ? ' [' + count + ']' : ''}
            <Icon name={open ? 'filter-close' : 'filters'} />
          </button>
          {staff && add}
        </div>
      </div>
      {open && (
        <div className={'filters ' + (staff ? 'staffFilters' : '')}>
          {filterKeys.map((k) => (
            <label key={k} className={f[k] ? 'on' : ''}>
              <span>{fields[k][0]}</span>
              <select
                aria-label={fields[k][0]}
                value={f[k]}
                onChange={(e) => change({ ...f, [k]: e.target.value })}
              >
                <option value="">{fields[k][1]}</option>
                {opts[k].map((v) => (
                  <option key={v} value={v}>
                    {typeset(v)}
                  </option>
                ))}
              </select>
              <Icon name="select" />
            </label>
          ))}
          <button onClick={() => change(blankFilters)} disabled={!count}>
            Сбросить всё
          </button>
        </div>
      )}
      {!shown.length ? (
        <div className="noResults">
          <h2>{items.length ? 'Ничего не найдено' : 'Пока нет артефактов'}</h2>
          {!!items.length && (
            <button className="btn" onClick={reset}>
              Сбросить поиск и фильтры
            </button>
          )}
        </div>
      ) : staff && list ? (
        <div className="table">
          <div className="tableRow tableHead">
            {['Шифр', 'Артефакт', 'Дата', 'Статус', 'Доступ'].map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
          {shown.map((a) => (
            <a className="tableRow" key={a.code} href={hrefFor(a, true)}>
              <span className="code">{a.code}</span>
              <span className="rowTitle">
                {a.files.length > 0 && <img src={src(a.files[0], true)} alt="" />}
                {typeset(a.title)}
              </span>
              <span className="dim">{a.date}</span>
              <Status item={a} />
              <span>
                {a.visible ? 'Публичный' : 'Внутренний'}
                <Icon name="arrow" />
              </span>
            </a>
          ))}
        </div>
      ) : (
        <Tiles items={shown} staff={staff} />
      )}
      {staff && <div className="phoneDock">{add}</div>}
    </main>
  );
}
export function Directory({ items, group, query }: { items: Item[]; group: Group; query: string }) {
  const names = groupValues(items, group).filter((s) => normalize(s).includes(normalize(query)));
  return (
    <main>
      <div className="bar">
        <h1>
          {sections[group]}
          <sup>[{names.length}]</sup>
        </h1>
      </div>
      {names.map((name) => {
        const matches = items.filter((i) => i[group].includes(name));
        return (
          <a className="directory" key={name} href={sectionHash(group, name)}>
            <span>
              {typeset(name)}
              <sup>[{matches.length}]</sup>
            </span>
            <span className="dirSamples">
              {matches
                .filter((i) => i.files.length)
                .slice(0, 5)
                .map((a) => (
                  <img key={a.code} src={src(a.files[0], true)} alt="" />
                ))}
            </span>
            <Icon name="arrow" />
          </a>
        );
      })}
      {!names.length && (
        <div className="noResults">{query ? 'Ничего не найдено' : 'Пока нет записей'}</div>
      )}
    </main>
  );
}
