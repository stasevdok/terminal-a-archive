import { typeset } from '../../lib/typography';
import { useEffect, useState } from 'react';
import {
  sectionHash,
  sections,
  fullDate,
  src,
  groups,
  uniq,
  type Group,
  type Item,
} from '../../lib/model';
import { stories, bookUrl } from '../../lib/stories';
import { Dialog, FactsRow, Icon, Thumbs, Tiles, hrefFor } from './common';
function Relations({ group, names }: { group: Group; names: string[] }) {
  if (!names.length) return null;
  return (
    <FactsRow label={sections[group]} kind={'links ' + (group === 'people' ? 'inline' : '')}>
      {names.map((name) => (
        <a key={name} href={sectionHash(group, name)}>
          {typeset(name)}
          {group !== 'people' && <Icon name="arrow" />}
        </a>
      ))}
    </FactsRow>
  );
}
export function GroupPage({
  items,
  kind,
  name,
  staff,
}: {
  items: Item[];
  kind: Group;
  name: string;
  staff: boolean;
}) {
  const related = items.filter((a) => a[kind].includes(name));
  const feature = kind === 'sets' ? stories.find((s) => s.name === name) : undefined;
  const hero =
    feature &&
    related
      .flatMap((a) => a.files)
      .find((f) => f.src === 'stories/' + feature.hero || f.src === feature.hero);
  const hasPhoto = Boolean(hero);
  const label = { sets: 'Подборка', people: 'Человек', events: 'Событие' }[kind];
  return (
    <main className={'groupPage ' + (hasPhoto ? 'withHero' : '')}>
      <div>
        <FactsRow label={label} kind="recordHeader">
          <div className="crumbs">
            <a href={sectionHash(kind)}>{sections[kind]}</a>
          </div>
          <h1>{typeset(name)}</h1>
        </FactsRow>
        {feature && (
          <>
            <FactsRow label="Период">{typeset(feature.period)}</FactsRow>
            <FactsRow label="История" kind="desc">
              {typeset(feature.text)}
            </FactsRow>
          </>
        )}
        {groups
          .filter((g) => g !== kind)
          .map((g) => (
            <Relations key={g} group={g} names={uniq(related.flatMap((a) => a[g]))} />
          ))}
        {feature && (
          <FactsRow label="Источник" kind="links">
            <a href={bookUrl} target="_blank" rel="noopener noreferrer">
              {typeset('12 историй «Терминала»')}
              <Icon name="arrow" />
            </a>
          </FactsRow>
        )}
        <div className="linked">
          <Tiles small={hasPhoto} items={related} staff={staff} from={sectionHash(kind, name)} />
        </div>
      </div>
      {hero && (
        <img
          className={
            'groupImage' +
            (['stories/book', 'stories/map-door', 'stories/voyage-cut'].includes(hero.src)
              ? ' documentImage'
              : '')
          }
          src={src(hero)}
          alt={hero.label || name}
        />
      )}
    </main>
  );
}
export function Artifact({
  item: a,
  staff,
  category,
  source,
  arr,
}: {
  item: Item;
  staff: boolean;
  category: (name: string) => void;
  source: { href: string; label: string; name: string };
  arr: Item[];
}) {
  const [index, setIndex] = useState(0),
    [full, setFull] = useState(false),
    [zoom, setZoom] = useState(false);
  const file = a.files[index];
  const rank = arr.findIndex((x) => x.code === a.code);
  const step = (d: number) => {
    setZoom(false);
    setIndex((i) => (i + d + a.files.length) % a.files.length);
  };
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input, textarea, select, [contenteditable]'))
      )
        return;
      const direction = e.key === 'ArrowLeft' ? -1 : 1;
      if (e.shiftKey) {
        const other = arr[rank + direction];
        if (!full && other) {
          e.preventDefault();
          location.hash = hrefFor(other, false, source.href);
        }
      } else if (a.files.length > 1) {
        e.preventDefault();
        step(direction);
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [full, a.files.length, arr, rank, source.href]);

  const controls = file && (
    <>
      <span className="counter" aria-live="polite" aria-atomic="true">
        [{index + 1} / {a.files.length}]
      </span>
      <div className="filmstrip">
        {a.files.length > 1 && (
          <button className="step" aria-label="Предыдущее изображение" onClick={() => step(-1)}>
            <Icon name="back" />
          </button>
        )}
        <Thumbs
          files={a.files}
          current={index}
          onClick={(i) => {
            setZoom(false);
            setIndex(i);
          }}
        />
        {a.files.length > 1 && (
          <button className="step" aria-label="Следующее изображение" onClick={() => step(1)}>
            <Icon name="next" />
          </button>
        )}
      </div>
    </>
  );
  const captions =
    source.label === 'Подборки'
      ? ['В подборке', 'К подборке']
      : ['В каталоге', source.label === 'Артефакты' ? 'К каталогу' : 'Назад'];
  return (
    <main className={file ? 'record hasMedia' : 'record'}>
      <div className="sheet">
        <div className="facts">
          <FactsRow
            label={
              <>
                <span>Шифр</span>
                <b className="code">{a.code}</b>
              </>
            }
            kind="recordHeader"
          >
            <div className="crumbs">
              <a href={sectionHash(source.href.split('/')[1])}>{source.label}</a>
              {source.name && (
                <>
                  {' '}
                  / <a href={source.href}>{typeset(source.name)}</a>
                </>
              )}
            </div>
            <h1>{typeset(a.title)}</h1>
            {staff && (
              <a className="editLink" href={hrefFor(a, true)}>
                Редактировать <Icon name="arrow" />
              </a>
            )}
          </FactsRow>
          {a.desc && (
            <FactsRow label="Описание" kind="desc">
              {typeset(a.desc)}
            </FactsRow>
          )}
          {a.date && <FactsRow label="Дата">{typeset(fullDate(a.date))}</FactsRow>}
          {a.category && (
            <FactsRow label="Категория" kind="links">
              <button onClick={() => category(a.category)}>
                {typeset(a.category)}
                <Icon name="arrow" />
              </button>
            </FactsRow>
          )}
          {groups.map((g) => (
            <Relations key={g} group={g} names={a[g]} />
          ))}
        </div>
        <div className="siblings">
          <div>
            {typeset(captions[0])}
            <span>
              {rank + 1} из {arr.length}
            </span>
          </div>
          {[-1, 1].map((d) => {
            const other = arr[rank + d];
            return (
              <a key={d} href={other ? hrefFor(other, false, source.href) : source.href}>
                {d < 0 && <Icon name="back" />}
                <span>{typeset(other?.title || captions[1])}</span>
                {d > 0 && <Icon name="next" />}
              </a>
            );
          })}
        </div>
      </div>
      <div className="mediaSide">
        {file ? (
          <>
            <button
              className="mainImage"
              aria-label="Открыть изображение"
              onClick={() => setFull(true)}
            >
              <img src={src(file)} alt={file.label || a.title} />
            </button>
            <div className="mediaTools">
              {controls}
              <button className="expand" aria-label="Развернуть" onClick={() => setFull(true)}>
                Развернуть
                <Icon name="expand" />
              </button>
            </div>
          </>
        ) : (
          <span className="emptyMedia">{a.code}</span>
        )}
      </div>
      {full && file && (
        <Dialog
          title="Просмотр изображения"
          className="lightbox"
          close={() => {
            setFull(false);
            setZoom(false);
          }}
        >
          <div className="lightBody" tabIndex={-1} data-initial-focus>
            <div className="lightBar">
              <span>{typeset(a.title)}</span>
              <button
                onClick={() => {
                  setFull(false);
                  setZoom(false);
                }}
                className="closeViewer"
                aria-label="Закрыть"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className={'zoomArea ' + (zoom ? 'zoomed' : '')}>
              <button onClick={() => setZoom(!zoom)} aria-label={zoom ? 'Уменьшить' : 'Увеличить'}>
                <img src={src(file)} alt={file.label || a.title} />
              </button>
            </div>
            <div className="mediaTools">{controls}</div>
          </div>
        </Dialog>
      )}
    </main>
  );
}
