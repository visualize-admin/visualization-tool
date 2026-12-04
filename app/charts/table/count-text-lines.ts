const BREAKING_SPACES = /[ \t\n\r\f]+/;
const HYPHEN_BREAK = /(?<=-)(?=[^\s-])/;

export const countTextLines = ({
  text,
  width,
  measure,
}: {
  text: string;
  width: number;
  measure: (text: string) => number;
}) => {
  if (width <= 0) {
    return 1;
  }

  const spaceWidth = measure(" ");
  let lines = 1;
  let lineWidth = 0;

  for (const word of text.split(BREAKING_SPACES)) {
    for (const [i, segment] of word.split(HYPHEN_BREAK).entries()) {
      if (!segment) {
        continue;
      }

      const gap = i === 0 ? spaceWidth : 0;
      const segmentWidth = measure(segment);

      if (lineWidth > 0 && lineWidth + gap + segmentWidth <= width) {
        lineWidth += gap + segmentWidth;
        continue;
      }

      if (lineWidth > 0) {
        lines++;
      }

      if (segmentWidth <= width) {
        lineWidth = segmentWidth;
        continue;
      }

      const broken = breakWord({ word: segment, width, measure });
      lines += broken.lines - 1;
      lineWidth = broken.lastLineWidth;
    }
  }

  return lines;
};

const breakWord = ({
  word,
  width,
  measure,
}: {
  word: string;
  width: number;
  measure: (text: string) => number;
}) => {
  let lines = 1;
  let lastLineWidth = 0;

  for (const char of word) {
    const charWidth = measure(char);

    if (lastLineWidth > 0 && lastLineWidth + charWidth > width) {
      lines++;
      lastLineWidth = charWidth;
    } else {
      lastLineWidth += charWidth;
    }
  }

  return { lines, lastLineWidth };
};
