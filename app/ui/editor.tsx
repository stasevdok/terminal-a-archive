import { typeset } from '../../lib/typography';
import { useEffect, useRef, useState } from 'react';
import {
  categories,
  codeFor,
  empty,
  groupValues,
  groups,
  normalize,
  sections,
  src,
  validDate,
  type Archive,
  type Group,
  type Item,
} from '../../lib/model';
import { readPhoto } from '../../lib/storage';
import { Dialog, FactsRow, Icon, Thumbs } from './common';

function Clear({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button className="fieldClear" aria-label={'Очистить поле «' + name + '»'} onClick={onClick}>
      <Icon name="close" />
    </button>
  );
}
function TextRow({
  value,
  label,
  hint,
  change,
  help,
  errors,
}: {
  value: string;
  label: string;
  hint: string;
  change: (s: string) => void;
  help?: string;
  errors?: string;
}) {
  const isTitle = label === 'Название';
  const options = {
    value,
    placeholder: hint,
    'aria-label': label,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(e.target.value),
  };
  return (
    <FactsRow
      kind={'editField ' + (isTitle ? 'titleEdit' : label === 'Описание' ? 'descEdit' : '')}
      label={label}
    >
      {isTitle && <span className="pcTitle">Название</span>}
      <div className="entry">
        {label !== 'Дата' ? (
          <textarea rows={isTitle ? 1 : 4} {...options} maxLength={isTitle ? 160 : 8000} />
        ) : (
          <input {...options} maxLength={isTitle ? 160 : 30} />
        )}
        {value && <Clear name={label} onClick={() => change('')} />}
      </div>
      {help && <small>{help}</small>}
      {errors && <small className="error">{errors}</small>}
    </FactsRow>
  );
}
function Picker({
  title,
  opts,
  values,
  apply,
  close,
}: {
  title: string;
  opts: string[];
  values: string[];
  apply: (v: string[]) => void;
  close: () => void;
}) {
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState(values);
  const all = Array.from(new Set([...opts, ...chosen]));
  const trimmed = q.trim().replace(/\s+/g, ' ');
  const exact = all.find((s) => normalize(s) === normalize(trimmed));
  const toggle = (s: string) => {
    setChosen((arr) => (arr.includes(s) ? arr.filter((v) => v !== s) : [...arr, s]));
    setQ('');
  };
  return (
    <Dialog title={title} close={close} className="picker">
      <div className="pickerInner">
        <div className="lightBar">
          <h2>{title}</h2>
          <button aria-label="Закрыть" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <label className="pickSearch">
          <Icon name="search" />
          <input
            placeholder={title === 'Люди' ? 'Найти или добавить имя' : 'Найти или добавить название'}
            aria-label={'Поиск · ' + title}
            maxLength={128}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmed) {
                e.preventDefault();
                toggle(exact || trimmed);
              }
            }}
          />
        </label>
        <div className="pickList">
          {trimmed && !exact && (
            <button onClick={() => toggle(trimmed)}>
              Добавить «{trimmed}» <Icon name="plus" />
            </button>
          )}
          {all
            .filter((s) => normalize(s).includes(normalize(q)))
            .map((s) => (
              <button
                key={s}
                className={chosen.includes(s) ? 'black' : ''}
                aria-pressed={chosen.includes(s)}
                onClick={() => toggle(s)}
              >
                {typeset(s)}
                <Icon name={chosen.includes(s) ? 'close' : 'plus'} />
              </button>
            ))}
          {!all.length && !trimmed && <p>Введите {title === 'Люди' ? 'имя' : 'название'} выше.</p>}
        </div>
        <div className="pickDone">
          <button
            className="btn black"
            onClick={() => {
              apply(trimmed && !exact ? [...chosen, trimmed] : chosen);
              close();
            }}
          >
            Готово
          </button>
        </div>
      </div>
    </Dialog>
  );
}
export function Editor({
  item,
  archive,
  commit,
  cancel,
  remove,
}: {
  item?: Item;
  archive: Archive;
  commit: (a: Item) => Promise<void>;
  cancel: () => void;
  remove: () => Promise<void>;
}) {
  const [data, set] = useState<Item>(item || empty);
  const [index, select] = useState(0),
    [picker, pick] = useState<Group | null>(null),
    [busy, work] = useState(false),
    [error, warn] = useState('');
  const [removeOpen, askRemove] = useState(false),
    [drag, dragging] = useState(false);
  const uploader = useRef<HTMLInputElement>(null);
  const patch = (v: Partial<Item>) => {
    set((a) => ({ ...a, ...v }));
    warn('');
  };
  const file = data.files[index];
  const unsaved = useRef(false);
  const dirty = data !== (item || empty);
  unsaved.current = dirty;
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      if (unsaved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, []);
  const code = item?.code || codeFor(archive.next, data.category);
  const exit = () => {
    if (!dirty || window.confirm('Закрыть без сохранения изменений?')) cancel();
  };
  const upload = async (files: File[]) => {
    if (!files.length || busy) return;
    if (files.length + data.files.length > 30) {
      warn('В карточке можно сохранить до 30 файлов.');
      return;
    }
    work(true);
    warn('');
    try {
      const next = [];
      for (const f of files) next.push(await readPhoto(f));
      patch({ files: [...data.files, ...next] });
      select(data.files.length);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      work(false);
    }
  };
  const deleteFile = () => {
    patch({ files: data.files.filter((_, i) => index !== i) });
    select(Math.max(0, index - 1));
  };
  const fail = (msg: string, label: string) => {
    warn(msg);
    document.querySelector<HTMLElement>('[aria-label="' + label + '"]')?.focus();
  };
  const save = async () => {
    if (busy) return;
    if (!data.title.trim()) return fail('Укажите название артефакта.', 'Название');
    if (!validDate(data.date.trim()))
      return fail('Проверьте дату. Например, 05.03.2026, 08.2025 или 2024 – 2026.', 'Дата');
    if (data.published && !data.files.length) {
      warn('Для публикации добавьте изображение.');
      return;
    }
    work(true);
    warn('');
    try {
      await commit({
        ...data,
        code,
        title: data.title.trim(),
        desc: data.desc.trim(),
        date: data.date.trim(),
      });
      unsaved.current = false;
    } catch (e) {
      warn((e as Error).message);
    } finally {
      work(false);
    }
  };
  const action =
    data.published && data.visible && !(item?.published && item.visible) ? 'Опубликовать' : 'Сохранить';
  const cover = () => {
    if (!file) return;
    patch({ files: [file, ...data.files.filter((_, j) => index !== j)] });
    select(0);
  };
  const textFields = {
    title: (
      <TextRow
        key="title"
        value={data.title}
        label="Название"
        hint="Введите название"
        change={(title) => patch({ title })}
      />
    ),
    desc: (
      <TextRow
        key="desc"
        value={data.desc}
        label="Описание"
        hint="Коротко об артефакте"
        change={(desc) => patch({ desc })}
      />
    ),
  };
  const states = (name: string, k: 'published' | 'visible', labels: string[]) => (
    <FactsRow kind="choices" label={name}>
      {labels.map((s, i) => (
        <button key={s} aria-pressed={data[k] === Boolean(i)} onClick={() => patch({ [k]: Boolean(i) })}>
          <span className="radio">
            <Icon name="radio" />
            {data[k] === Boolean(i) && <Icon name={k === 'visible' ? 'radio-dot' : 'radio-checked'} />}
          </span>
          {s}
        </button>
      ))}
    </FactsRow>
  );
  const addFiles = () => uploader.current?.click();
  return (
    <main className="editing">
      <div className="editTop">
        <button className="logo" onClick={exit} aria-label="В каталог">
          <Icon name="logo" />
        </button>
        <div className="editPath">
          <button onClick={exit}>
            <Icon name="back" />
            <span>Артефакты</span>
          </button>
          <span>/</span>
          <strong>{item ? 'Редактирование артефакта' : 'Новый артефакт'}</strong>
        </div>
        <span className="phoneCode code">{code}</span>
        <div className="editActions">
          <button className="cancel" onClick={exit}>
            Отменить
          </button>
          <button disabled={busy} className="black btn" onClick={save}>
            {busy ? 'Подождите…' : action}
          </button>
        </div>
      </div>
      {error && (
        <div className="message errorMessage" role="alert">
          {error}
          <button aria-label="Закрыть сообщение" onClick={() => warn('')}>
            <Icon name="close" />
          </button>
        </div>
      )}
      <div className="editContent">
        <div className="editFields">
          <div className="editTitle">
            <div className="factName">
              Шифр<b className="code">{code}</b>
            </div>
            {textFields.title}
          </div>
          {textFields.desc}
          <TextRow
            label="Дата"
            value={data.date}
            hint="Укажите дату или период"
            change={(date) => patch({ date })}
            help="ДД.ММ.ГГГГ, ММ.ГГГГ, год или период через тире"
          />
          <FactsRow label="Категория" kind="editField">
            <div className="entry categoryEntry">
              <select
                aria-label="Категория"
                className={!data.category ? 'dim' : ''}
                value={data.category}
                onChange={(e) => patch({ category: e.target.value })}
              >
                <option value="">Выберите категорию</option>
                {categories.map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
              {data.category ? (
                <Clear name="Категория" onClick={() => patch({ category: '' })} />
              ) : (
                <Icon name="select" />
              )}
            </div>
          </FactsRow>
          {groups.map((k, i) => (
            <FactsRow key={k} label={sections[k]} kind="editField">
              <div className="entry choose">
                <button
                  onClick={() => pick(k)}
                  aria-label={sections[k]}
                  className={!data[k].length ? 'dim' : ''}
                >
                  {data[k].length ? (
                    <span>{typeset(data[k].join(', '))}</span>
                  ) : (
                    ['Добавить человека', 'Добавить событие', 'Добавить в подборку'][i]
                  )}
                </button>
                {data[k].length > 0 && k !== 'people' ? (
                  <Clear name={sections[k]} onClick={() => patch({ [k]: [] })} />
                ) : (
                  <button
                    className="fieldClear"
                    aria-label={'Выбрать · ' + sections[k]}
                    onClick={() => pick(k)}
                  >
                    <Icon name="plus" />
                  </button>
                )}
              </div>
            </FactsRow>
          ))}
          {states('Статус', 'published', ['Нужно дополнить', 'Опубликовано'])}
          {states('Доступ', 'visible', ['Внутренний', 'Публичный'])}
          {item && (
            <div className="danger">
              <button onClick={() => askRemove(true)}>Удалить артефакт</button>
            </div>
          )}
        </div>
        <div
          className={'uploadSide ' + (drag ? 'drag' : '')}
          onDragOver={(e) => {
            e.preventDefault();
            dragging(true);
          }}
          onDragLeave={() => dragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            dragging(false);
            upload(Array.from(e.dataTransfer.files));
          }}
        >
          <input
            hidden
            type="file"
            ref={uploader}
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => {
              upload(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
          {file ? (
            <>
              <div className="editImage">
                <img alt="Изображение артефакта" src={src(file)} />
                <button
                  className="deleteFile"
                  title="Убрать фото"
                  aria-label="Убрать фото"
                  onClick={deleteFile}
                >
                  <Icon name="close" />
                </button>
                <button className="another" aria-label="Добавить ещё фото" onClick={addFiles}>
                  <Icon name="plus-mobile" />
                </button>
              </div>
              <div className={'mediaTools editTools ' + (data.files.length === 1 ? 'oneFile' : '')}>
                <Thumbs files={data.files} current={index} onClick={select} />
                <select
                  aria-label="Тип файла"
                  value={file.label}
                  onChange={(e) =>
                    patch({
                      files: data.files.map((f, i) =>
                        i === index ? { ...f, label: e.target.value } : f,
                      ),
                    })
                  }
                >
                  {['Фотография', 'Скан', 'Документ', 'Эскиз'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                {index > 0 && (
                  <button className="makeCover" onClick={cover}>
                    На обложку
                  </button>
                )}
                <button className="expand" onClick={addFiles}>
                  Добавить
                  <Icon name="plus" />
                </button>
              </div>
            </>
          ) : (
            <div className="uploadEmpty">
              <button className="btn" disabled={busy} onClick={addFiles}>
                Добавить фото
                <Icon name="plus" />
              </button>
              <span>или перетащите файлы сюда</span>
            </div>
          )}
        </div>
      </div>
      {picker && (
        <Picker
          title={sections[picker]}
          values={data[picker]}
          opts={groupValues(archive.items, picker)}
          apply={(values) => patch({ [picker]: values })}
          close={() => pick(null)}
        />
      )}
      {removeOpen && (
        <Dialog title="Удаление артефакта" close={() => askRemove(false)}>
          <div className="confirm">
            <h2>Удалить артефакт?</h2>
            <p>{typeset(item?.title || '')}</p>
            <div>
              <button className="btn" onClick={() => askRemove(false)}>
                Отменить
              </button>
              <button
                className="btn black"
                onClick={async () => {
                  askRemove(false);
                  try {
                    await remove();
                  } catch (e) {
                    warn((e as Error).message);
                  }
                }}
              >
                Удалить
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </main>
  );
}
