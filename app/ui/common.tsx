import { typeset } from '../../lib/typography';
import { base, sections, sectionHash, available, src, type Item, type Media } from '../../lib/model';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Icon({ name, cls = '' }: { name: string; cls?: string }) {
  return (
    <img
      className={'ico ' + cls}
      draggable={false}
      alt=""
      aria-hidden
      src={base + '/ui/' + name + '.svg'}
    />
  );
}
export function Logo() {
  return (
    <a className="logo" aria-label="Терминал А — каталог" href={base + '/#/catalog'}>
      <Icon name="logo" />
    </a>
  );
}
export function Missing() {
  return (
    <span className="missing" title="Нужно дополнить" aria-label="Нужно дополнить">
      <Icon name="missing" />
    </span>
  );
}
export function Dialog({
  title,
  close,
  children,
  className = '',
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    node.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true });
    return () => node.close();
  }, []);
  return (
    <dialog
      className={className}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {children}
    </dialog>
  );
}
export function Header({
  active,
  staff,
  query,
  search,
  menu,
}: {
  active: string;
  staff: boolean;
  query: string;
  search: (v: string) => void;
  menu: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [nav, setNav] = useState(false);
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    const shut = () => {
      setOpen(false);
      setNav(false);
    };
    function outside(e: Event) {
      if (!top.current?.contains(e.target as Node)) shut();
    }
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') shut();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keys);
    window.addEventListener('hashchange', shut);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', keys);
      window.removeEventListener('hashchange', shut);
    };
  }, []);
  return (
    <header className="top" ref={top}>
      <Logo />
      <div className="searchArea">
        <label className="search">
          <Icon name="search" />
          {!query && <span className="shortPrompt">Поиск</span>}
          <input
            autoComplete="off"
            aria-label="Поиск по названию, имени или шифру"
            placeholder="Поиск по названию, имени или шифру"
            value={query}
            onFocus={() => {
              setOpen(false);
              setNav(false);
            }}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') search('');
            }}
          />
        </label>
        {query && (
          <button className="clear" aria-label="Очистить поиск" onClick={() => search('')}>
            <Icon name="close" />
          </button>
        )}
        <button
          aria-label="Аккаунт"
          aria-expanded={open}
          className={'account ' + (staff ? 'staff' : '')}
          onClick={() => {
            setOpen(!open);
            setNav(false);
          }}
        >
          <Icon name="account" />
        </button>
        {open && (
          <div className="accountMenu" onClick={() => setOpen(false)}>
            {menu}
          </div>
        )}
      </div>
      <button
        className="navToggle"
        aria-label={nav ? 'Закрыть меню' : 'Меню'}
        aria-controls="archive-nav"
        aria-expanded={nav}
        onClick={() => {
          setNav(!nav);
          setOpen(false);
        }}
      >
        <Icon name={nav ? 'close' : 'menu'} />
      </button>
      <nav id="archive-nav" aria-label="Разделы архива" className={nav ? 'shown' : ''}>
        {Object.entries(sections).map(([key, name]) => (
          <a
            key={key}
            aria-current={active === key ? 'page' : undefined}
            className={active === key ? 'active' : ''}
            href={base + '/' + sectionHash(key)}
            onClick={() => {
              search('');
              setNav(false);
              setOpen(false);
            }}
          >
            {name}
          </a>
        ))}
      </nav>
    </header>
  );
}
export function NotReady() {
  return (
    <main className="notready">
      <div className="sheets" aria-label="404">
        <div>4</div>
        <div>40</div>
      </div>
      <h1>Раздел в разработке</h1>
      <a className="btn" href={base + '/#/catalog'}>
        <Icon name="back" />
        К каталогу артефактов
      </a>
    </main>
  );
}
export const hrefFor = (a: Item, staff: boolean, from = '') =>
  sectionHash(staff ? 'edit' : 'artifact', a.code) + (from ? '?' + new URLSearchParams({ from }) : '');
export function Card({ item: a, staff, from }: { item: Item; staff: boolean; from?: string }) {
  return (
    <a className="tile" href={hrefFor(a, staff, from)}>
      <div className="tileInfo">
        <span className="code">
          {a.code}
          {staff && !a.published && <Missing />}
        </span>
        <span>{a.date}</span>
      </div>
      <div className="tilePic">
        {a.files[0] ? (
          <img src={src(a.files[0], true)} alt={a.title} loading="lazy" />
        ) : (
          <span className="emptyMedia">{a.code}</span>
        )}
      </div>
      <div className="tileCaption">
        <div>
          {typeset(a.title)}
          {staff && <small>{a.visible ? 'Публичный' : 'Внутренний'} доступ</small>}
        </div>
        <Icon name="arrow" />
      </div>
    </a>
  );
}
export function Tiles({
  items,
  staff,
  from,
  small = false,
}: {
  items: Item[];
  staff: boolean;
  from?: string;
  small?: boolean;
}) {
  return (
    <div
      className={
        'tiles ' + (small ? 'compact' : items.length === 2 ? 'pair' : items.length === 3 ? 'trio' : '')
      }
    >
      {items.map((item) => (
        <Card key={item.code} item={item} staff={staff} from={from} />
      ))}
    </div>
  );
}
export function Thumbs({
  files,
  current,
  onClick,
}: {
  files: Media[];
  current: number;
  onClick: (i: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = strip.current;
    const thumb = rail?.children[current];
    if (!rail || !thumb) return;
    const visible = rail.getBoundingClientRect();
    const selected = thumb.getBoundingClientRect();
    if (selected.left < visible.left) rail.scrollLeft += selected.left - visible.left;
    else if (selected.right > visible.right) rail.scrollLeft += selected.right - visible.right;
  }, [current, files]);
  return (
    <div className="thumbs" ref={strip}>
      {files.map((m, i) => (
        <button
          key={i}
          aria-pressed={i === current}
          aria-label={'Изображение ' + (i + 1) + ' из ' + files.length}
          className={current === i ? 'chosen' : ''}
          onClick={() => onClick(i)}
        >
          <img src={src(m, true)} alt={m.label} title={m.label || undefined} />
        </button>
      ))}
    </div>
  );
}
export function FactsRow({
  label,
  children,
  kind = '',
}: {
  label: ReactNode;
  children: ReactNode;
  kind?: string;
}) {
  return (
    <div className={'fact ' + kind}>
      <div className="factName">{label}</div>
      <div className="factValue">{children}</div>
    </div>
  );
}
export function Status({ item }: { item: Item }) {
  return (
    <span className={'status ' + (available(item) ? 'dim' : '')}>
      {!item.published && <Missing />}
      {item.published ? 'Опубликовано' : 'Нужно дополнить'}
    </span>
  );
}
