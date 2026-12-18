// Only for rendered copy. Identifiers, editor values, search and stored data stay unchanged.
const glue = '\u00a0';
const forward =
  /^[«„“(]*(?:а|без|в|во|для|до|за|и|из|из[-‑]за|из[-‑]под|или|к|ко|как|на|над|не|ни|но|о|об|обо|от|перед|по|под|при|про|с|со|у|через|меж|между|подо|кроме|ради|вне|я|мы|вы|он|то|что|№|§|[а-яё]\.)$/iu;
const backward = /^(?:[—–]|бы|б|ли|же|ж)(?=$|[\s.,!?;:»])/iu;
const afterNumber =
  /^(?:%|г\.|гг\.|год[ау]?|лет|мм|см|км|м|кг|января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?=$|[\s.,!?;:»])/iu;

export function typeset(text: string) {
  return text
    .replace(/([а-яё])-(то|либо|нибудь|ка)(?![а-яё])/giu, '$1\u2011$2')
    .replace(/(^|[\s«„(])(из)-(за|под)(?=\s)/giu, '$1$2\u2011$3')
    .replace(/(\S+)([ \t]*)/gu, (match, word: string, space: string, offset: number, input: string) => {
      if (!space) return match;
      const next = input.slice(offset + match.length, offset + match.length + 16);
      if (!next || /^\s/u.test(next)) return match;
      return forward.test(word) || backward.test(next) || (/\d$/u.test(word) && afterNumber.test(next))
        ? word + glue
        : match;
    });
}
