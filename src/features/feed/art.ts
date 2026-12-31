import sheets from "./content/art.json";

/** The pictures were made in Blender, see scripts/feed. */
export const MEDIA = "/feed-media";

interface Sheet {
  w: number;
  h: number;
  n: number;
  cols: number;
}

const all = sheets as unknown as Record<string, Sheet & { v?: string; tiny?: string }>;

export function sheetOf(name: string): Sheet {
  return all[name] ?? { w: 1, h: 1, n: 1, cols: 1 };
}

/** With a part that changes with the picture, because phones keep pictures for good. */
export const artUrl = (name: string) => `${MEDIA}/${name}.webp?${all[name]?.v ?? 0}`;

/** A few blurred bytes of a background, shown until the picture itself is here. */
export function tinyBack(name: string) {
  const tiny = all[`back/${name}`]?.tiny;
  return tiny ? `url(data:image/webp;base64,${tiny})` : undefined;
}

interface Held {
  users: number;
  ready: Promise<ImageBitmap | HTMLImageElement>;
  picture?: ImageBitmap | HTMLImageElement;
  timer?: number;
}

const held = new Map<string, Held>();
/** An opened sheet takes a lot of memory, so what nobody shows is let go after a while. */
const LET_GO_MS = 4000;

async function open(name: string) {
  const url = artUrl(name);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status}`);
    return await createImageBitmap(await response.blob());
  } catch {
    // An older browser, or one that cannot open this format in this way.
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }
}

/** Holds a sheet until the returned function is called. */
export function holdArt(name: string) {
  let entry = held.get(name);
  if (!entry) {
    entry = { users: 0, ready: open(name) };
    const made = entry;
    held.set(name, made);
    made.ready.then(
      (picture) => (made.picture = picture),
      // The next one who needs it tries again.
      () => held.delete(name),
    );
  }
  const mine = entry;
  mine.users++;
  window.clearTimeout(mine.timer);
  let done = false;
  return {
    get picture() {
      return mine.picture;
    },
    ready: mine.ready,
    letGo() {
      if (done) return;
      done = true;
      mine.users--;
      if (mine.users > 0) return;
      mine.timer = window.setTimeout(() => {
        if (mine.users > 0) return;
        held.delete(name);
        mine.ready.then((picture) => "close" in picture && picture.close()).catch(() => {});
      }, LET_GO_MS);
    },
  };
}

/** Brings a picture to the device, without opening it yet. */
export function fetchArt(names: string[]) {
  for (const name of names) if (!held.has(name)) void fetch(artUrl(name)).catch(() => {});
}
