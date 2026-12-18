export type Coordinate = [number, number];
export interface JourneyPhoto {
  id: string; src: string; width: number; height: number; alt: string; caption: string;
  gps: Coordinate | null; locationBasis: string; role: 'opening' | 'photo';
  sequence?: 'first' | 'middle' | 'last';
  presentation?: 'feature' | 'compact' | 'finale';
  beforeText?: string[];
  afterText?: string[];
}
export interface Chapter {
  id: string; title: string; date: string; subtitle: string; center: Coordinate;
  locationPrecision: 'photo-gps' | 'chapter'; photos: JourneyPhoto[];
  kind?: 'scenic';
  mapStops?: { id: string; title: string; center: Coordinate; fromPhotoId: string; locationBasis: string }[];
  poster?: { src: string; width: number; height: number; alt: string };
}
export interface Journey {
  title: string; dates: string; coverPoster?: string;
  coverEyebrow?: string;
  ending?: { title: string; caption: string };
  cover?: { src: string; width: number; height: number; alt: string; kind: 'photo' | 'poster' };
  coverPosterWidth?: number; coverPosterHeight?: number; coverPosterAlt?: string;
  opening?: { heading: string; paragraphs: string[]; provisional?: boolean };
  prologue?: { preparation: { src: string; width: number; height: number; alt: string; caption: string }; flight: { src: string; width: number; height: number; alt: string; caption: string } };
  arrival?: { id: string; title: string; center: Coordinate; road: Pick<JourneyPhoto, 'src' | 'width' | 'height' | 'alt' | 'caption'> };
  chapters: Chapter[];
}
export interface ReadingBounds { top: number; height: number }
/** A chapter may contain several destination areas, without inventing photo GPS. */
export function mapReadingStages(chapters: Chapter[]) {
  return chapters.flatMap(chapter => chapter.mapStops?.length
    ? chapter.mapStops.map(stop => ({ ...chapter, id: stop.id, title: stop.title, center: stop.center }))
    : [chapter]);
}
export function photoMapStage(chapters: Chapter[], chapterIndex: number, photoIndex = -1) {
  const first = chapters.slice(0, chapterIndex).reduce((total, chapter) => total + (chapter.mapStops?.length || 1), 0);
  const chapter = chapters[chapterIndex];
  let local = 0;
  chapter.mapStops?.forEach((stop, index) => {
    const start = chapter.photos.findIndex(photo => photo.id === stop.fromPhotoId);
    if (start >= 0 && photoIndex >= start) local = index;
  });
  return first + local;
}
/** Group contiguous photo bounds, retaining exact boundaries and reverse scrolling. */
export function mapStageBounds(bounds: ReadingBounds[], indices: number[]) {
  const stages: ReadingBounds[] = [];
  bounds.forEach((bound, index) => {
    const stage = indices[index];
    if (!stages[stage]) stages[stage] = { ...bound };
    else stages[stage].height = bound.top + bound.height - stages[stage].top;
  });
  return stages;
}
export const bounded = (value: number) => Math.min(1, Math.max(0, value));
/** Side-by-side photos share vertical space. Give each camera shot a contiguous
 * interval without changing the bounds used for captions or route markers. */
export function sequenceOverlap(bounds: ReadingBounds[], first: number, count: number) {
  const photos = bounds.slice(first, first + count);
  if (first < 0 || photos.length !== count || !photos.some((photo, i) =>
    i > 0 && photo.top < photos[i - 1].top + photos[i - 1].height - 1)) return bounds;
  const top = Math.min(...photos.map(p => p.top));
  const bottom = Math.max(...photos.map(p => p.top + p.height));
  if (bottom <= top) return bounds;
  const height = (bottom - top) / count;
  const result = bounds.slice();
  photos.forEach((_, i) => { result[first + i] = { top: top + height * i, height }; });
  return result;
}
/** Reading follows actual document positions, including images with different aspect ratios. */
export function readingPosition(bounds: ReadingBounds[], readingY: number) {
  if (!bounds.length) return { index: 0, local: 0 };
  let index = bounds.findIndex(bound => readingY < bound.top + bound.height);
  if (index < 0) index = bounds.length - 1;
  return { index, local: bounded((readingY - bounds[index].top) / Math.max(1, bounds[index].height)) };
}
/** Camera progress is not an inferred photo location or a driving track. */
export function cameraProgress(chapter: number, local: number, count: number) {
  if (count < 2) return 0;
  const reading = bounded(local);
  const departure = bounded((reading - .75) / .25);
  const easedDeparture = departure * departure * (3 - 2 * departure);
  // A quiet drift while viewing photos, then a smooth journey to the next area.
  return bounded((chapter + .08 * reading + .92 * easedDeparture) / (count - 1));
}

/** Keep bookmarks from the two former ending chapters usable. */
export function canonicalChapterId(id: string) {
  return id === 'kuqa' || id === 'bosten' ? 'epilogue' : id;
}

/** Arrival holds at the airport, then travels during the road image, joining chapter 1 continuously. */
export function stageProgress(stage: number, local: number, count: number, hasArrival: boolean) {
  if (!hasArrival || stage > 0) return cameraProgress(stage, local, count);
  const driving = bounded((local - .35) / .65);
  return count < 2 ? 0 : driving * driving * (3 - 2 * driving) / (count - 1);
}

/** Place each stop inside its reading interval, interpolating between stops.
 * Unlike the fallback overview, the atlas also moves during long captions.
 * A route starts at the airport and reaches the last stop at the end. */
export function driveProgress(bounds: ReadingBounds[], readingY: number) {
  const last = bounds.length - 1;
  if (last < 1) return 0;
  const anchor = (i: number) => bounds[i].top + bounds[i].height * (i === 0 ? 0 : i === last ? 1 : .36);
  let i = 0;
  while (i < last - 1 && readingY >= anchor(i + 1)) i++;
  const local = bounded((readingY - anchor(i)) / Math.max(1, anchor(i + 1) - anchor(i)));
  return (i + local) / last;
}
