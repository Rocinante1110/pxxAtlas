import { describe, it, expect } from 'vitest';
import { driveProgress, readingPosition, sequenceOverlap, cameraProgress, stageProgress, canonicalChapterId, mapReadingStages, photoMapStage, mapStageBounds } from './journey';
import journeyData from '../public/data/journey.json';
import type { Journey } from './journey';

describe('Sayram photo group', () => {
  it('keeps the road and lake shots reachable in both directions across overlapping columns', () => {
    const raw = [{top: 10, height: 90}, {top: 100, height: 120},
      {top: 105, height: 290}, {top: 230, height: 170}, {top: 400, height: 500}];
    const shots = sequenceOverlap(raw, 1, 3);
    expect([100, 200, 300, 400, 350, 250, 150].map(y => readingPosition(shots, y).index))
      .toEqual([1, 2, 3, 4, 3, 2, 1]);
    expect(raw[2].height).toBe(290);
    expect(readingPosition(shots, 299.99).local).toBeCloseTo(1);
  });
  it('keeps individual mobile heights and skips missing groups', () => {
    const raw = [{top: 100, height: 240}, {top: 340, height: 620}, {top: 980, height: 300}];
    expect(sequenceOverlap(raw, 0, 3)).toBe(raw);
    expect(sequenceOverlap(raw, -1, 0)).toBe(raw);
  });
});

describe('destination stops within one chapter', () => {
  const chapters = (journeyData as unknown as Journey).chapters;
  const south = chapters.length - 1;
  it('keeps one chapter while associating its photos with two destination areas', () => {
    const stages = mapReadingStages(chapters);
    expect(chapters[south].title).toBe('南疆');
    expect(stages.slice(-2).map(stage => stage.title)).toEqual(['库车', '博斯腾湖']);
    expect(photoMapStage(chapters, south)).toBe(stages.length - 2);
    expect(photoMapStage(chapters, south, 2)).toBe(stages.length - 2);
    expect(photoMapStage(chapters, south, 3)).toBe(stages.length - 1);
    expect(photoMapStage(chapters, south, 4)).toBe(stages.length - 1);
    expect(photoMapStage(chapters, 0, 0)).toBe(0);
  });
  it('uses measured heights with continuous and reversible destination boundaries', () => {
    const bounds = mapStageBounds([{top:100,height:300},{top:400,height:500},{top:900,height:700}], [0,0,1]);
    expect(bounds).toEqual([{top:100,height:800},{top:900,height:700}]);
    expect(readingPosition(bounds, 899).index).toBe(0);
    expect(readingPosition(bounds, 900).index).toBe(1);
    expect(stageProgress(0,1,2,false)).toBe(stageProgress(1,0,2,false));
    expect(readingPosition(bounds, 400).index).toBe(0);
  });
});

describe('natural document reading', () => {
  const bounds = [{ top: 300, height: 500 }, { top: 800, height: 1200 }, { top: 2000, height: 400 }];
  it('uses real variable-height sections and clamps before/after story', () => {
    expect(readingPosition(bounds, 0)).toEqual({ index: 0, local: 0 });
    expect(readingPosition(bounds, 1400)).toEqual({ index: 1, local: .5 });
    expect(readingPosition(bounds, 3000)).toEqual({ index: 2, local: 1 });
  });
  it('selects the next section at an exact boundary, including reverse scrolling', () => {
    expect(readingPosition(bounds, 800).index).toBe(1);
    expect(readingPosition(bounds, 799).index).toBe(0);
  });
  it('keeps a gentle drift near the chapter before departing smoothly', () => {
    expect(cameraProgress(0, .25, 8)).toBeGreaterThan(0);
    expect(cameraProgress(0, .5, 8)).toBeGreaterThan(cameraProgress(0, .25, 8));
    expect(cameraProgress(0, .75, 8)).toBeLessThan(.1 / 7);
    expect(cameraProgress(0, 1, 8)).toBeCloseTo(1 / 7);
    expect(cameraProgress(7, 1, 8)).toBe(1);
    expect(cameraProgress(0, 1, 1)).toBe(0);
  });
  it('keeps camera progress continuous and reversible across a chapter boundary', () => {
    expect(cameraProgress(2, 1, 8)).toBe(cameraProgress(3, 0, 8));
    expect(cameraProgress(3, .2, 8)).toBeGreaterThan(cameraProgress(2, .8, 8));
  });
});

describe('chapter bookmarks', () => {
  it('resolves both former final chapters to the merged ending', () => {
    expect(canonicalChapterId('kuqa')).toBe('epilogue');
    expect(canonicalChapterId('bosten')).toBe('epilogue');
    expect(canonicalChapterId('kalajun')).toBe('kalajun');
    expect(canonicalChapterId('top')).toBe('top');
  });
});


describe('arrival map stage', () => {
  it('holds at the airport before driving, then joins the first chapter continuously', () => {
    expect(stageProgress(0, .3, 8, true)).toBe(0);
    expect(stageProgress(0, .65, 8, true)).toBeGreaterThan(0);
    expect(stageProgress(0, 1, 8, true)).toBe(stageProgress(1, 0, 8, true));
    expect(stageProgress(7, 1, 8, true)).toBe(1);
  });
  it('is monotonic and reversible, and retains the previous map for stories without arrival', () => {
    const positions = Array.from({length: 101}, (_, i) => stageProgress(0, i / 100, 8, true));
    expect(positions.every((p, i) => !i || p >= positions[i - 1])).toBe(true);
    expect(stageProgress(0, .5, 8, false)).toBe(cameraProgress(0, .5, 8));
    expect(stageProgress(0, 1, 1, true)).toBe(0);
  });
});

describe('continuous 3D route', () => {
  const stages = [{top: 0, height: 800}, {top: 800, height: 5600}, {top: 6400, height: 900}];
  it('drives through long captions, the middle of Duku, and the final approach', () => {
    const positions = Array.from({length: 731}, (_, i) => driveProgress(stages, i * 10));
    expect(positions[0]).toBe(0);
    expect(positions.at(-1)).toBe(1);
    expect(positions.slice(1).every((p,i) => p > positions[i])).toBe(true);
    expect(driveProgress(stages, 2816)).toBeCloseTo(.5);
    expect(driveProgress(stages, 3500)).toBe(positions[350]);
    expect(driveProgress([], 1)).toBe(0);
  });
});
