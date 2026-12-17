import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type RichBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'callout'; text: string }
  | { type: 'ul'; items: { indent: number; text: string }[] }
  | { type: 'ol'; items: { number: string; indent: number; text: string }[] }
  | { type: 'hr' };

type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'code'; value: string };

const AMOUNT_REGEX = /(\b\d{1,3}(?:[\s\u00A0.,]\d{3})+(?:[.,]\d+)?\s?(?:FCFA|XAF)\b|\b\d+\s?(?:FCFA|XAF)\b)/g;
const IS_AMOUNT_REGEX = /^(?:\d{1,3}(?:[\s\u00A0.,]\d{3})+(?:[.,]\d+)?|\d+)\s?(?:FCFA|XAF)$/;
const LEFT_BOUNDARY_CHARS = new Set([' ', '\t', '(', '[', '«', '"', "'", ':', '>']);
const RIGHT_BOUNDARY_CHARS = new Set([' ', '\t', '.', ',', ';', ':', '!', '?', ')', ']', '»', '"', "'"]);

function isBlank(line: string): boolean {
  return line.trim().length === 0;
}

function isBlockStarter(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (/^#{1,4}\s+/.test(t)) return true;
  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(t)) return true;
  if (t.startsWith('>')) return true;
  if (/^(?:[*\-•+])\s+/.test(t)) return true;
  if (/^\d+[.)]\s+/.test(t)) return true;
  return false;
}

function extractStandaloneItalicNote(line: string): string | null {
  const t = line.trim();
  if (t.length < 3 || t.startsWith('**') || t.startsWith('* ')) {
    return null;
  }
  if (t.startsWith('*') && t.endsWith('*')) {
    const inner = t.slice(1, -1).trim();
    if (inner && !inner.includes('*')) {
      return inner;
    }
  }
  return null;
}

function parseBlocks(raw: string): RichBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: RichBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }

    const trimmed = line.trim();

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'callout', text: quoteLines.join(' ').trim() });
      continue;
    }

    const standaloneNote = extractStandaloneItalicNote(trimmed);
    if (standaloneNote) {
      blocks.push({ type: 'callout', text: standaloneNote });
      i++;
      continue;
    }

    if (/^\s*[*\-•+]\s+/.test(line)) {
      const items: { indent: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)[*\-•+]\s+(.+)$/);
        if (!m) break;
        items.push({
          indent: m[1].length >= 2 ? 1 : 0,
          text: m[2].trim(),
        });
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: { number: string; indent: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)(\d+)[.)]\s+(.+)$/);
        if (!m) break;
        items.push({
          indent: m[1].length >= 2 ? 1 : 0,
          number: m[2],
          text: m[3].trim(),
        });
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paragraphLines: string[] = [trimmed];
    i++;
    while (i < lines.length && !isBlockStarter(lines[i]) && !extractStandaloneItalicNote(lines[i])) {
      paragraphLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'paragraph', text: paragraphLines.join(' ') });
  }

  return blocks;
}

function findClosingItalicIndex(text: string, startAfterStar: number): number {
  for (let j = startAfterStar; j < text.length; j++) {
    if (text[j] !== '*') continue;
    const prev = text[j - 1];
    const next = text[j + 1];
    if (prev === ' ' || prev === '\t' || prev === '*') continue;
    if (next !== undefined && !RIGHT_BOUNDARY_CHARS.has(next)) continue;
    return j;
  }
  return -1;
}

function parseInlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let buffer = '';
  let i = 0;

  const flush = () => {
    if (buffer) {
      tokens.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  while (i < text.length) {
    if (text[i] === '`') {
      const close = text.indexOf('`', i + 1);
      if (close > i + 1) {
        flush();
        tokens.push({ type: 'code', value: text.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }

    if (text.startsWith('**', i)) {
      const close = text.indexOf('**', i + 2);
      if (close > i + 2) {
        flush();
        tokens.push({ type: 'bold', value: text.slice(i + 2, close) });
        i = close + 2;
        continue;
      }
    }

    if (text.startsWith('__', i)) {
      const close = text.indexOf('__', i + 2);
      if (close > i + 2) {
        flush();
        tokens.push({ type: 'bold', value: text.slice(i + 2, close) });
        i = close + 2;
        continue;
      }
    }

    if (text[i] === '*') {
      const prev = i === 0 ? undefined : text[i - 1];
      const next = text[i + 1];
      const validStart =
        (prev === undefined || LEFT_BOUNDARY_CHARS.has(prev)) &&
        next !== undefined &&
        next !== '*' &&
        next !== ' ' &&
        next !== '\t';
      if (validStart) {
        const close = findClosingItalicIndex(text, i + 1);
        if (close > i + 1) {
          flush();
          tokens.push({ type: 'italic', value: text.slice(i + 1, close) });
          i = close + 1;
          continue;
        }
      }
    }

    buffer += text[i];
    i++;
  }

  flush();
  return tokens;
}

function renderCurrencyNative(text: string, keyPrefix: string, isBold = false): React.ReactNode {
  const parts = text.split(AMOUNT_REGEX);
  if (parts.length === 1) return text;
  return parts.map((part, idx) => {
    if (IS_AMOUNT_REGEX.test(part)) {
      return (
        <Text
          key={`${keyPrefix}-amt-${idx}`}
          style={isBold ? styles.amountBold : styles.amount}
        >
          {part}
        </Text>
      );
    }
    return part;
  });
}

function renderInlineNative(text: string, keyPrefix: string): React.ReactNode {
  const tokens = parseInlineTokens(text);
  return tokens.map((tok, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (tok.type === 'bold') {
      return (
        <Text key={key} style={styles.bold}>
          {renderCurrencyNative(tok.value, key, true)}
        </Text>
      );
    }
    if (tok.type === 'italic') {
      return (
        <Text key={key} style={styles.italic}>
          {tok.value}
        </Text>
      );
    }
    if (tok.type === 'code') {
      return (
        <Text key={key} style={styles.code}>
          {` ${tok.value} `}
        </Text>
      );
    }
    return (
      <React.Fragment key={key}>{renderCurrencyNative(tok.value, key)}</React.Fragment>
    );
  });
}

export interface CivicaIaRichTextProps {
  text: string;
}

/**
 * Formateur riche natif des réponses Civica IA (Mobile React Native).
 * Remplace les syntaxes Markdown brutes (*, **) par des styles lisibles et colorés.
 */
export const CivicaIaRichText: React.FC<CivicaIaRichTextProps> = ({ text }) => {
  if (!text || !text.trim()) return null;

  const blocks = parseBlocks(text);

  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => {
        if (block.type === 'hr') {
          return <View key={idx} style={styles.hr} />;
        }

        if (block.type === 'heading') {
          return (
            <View key={idx} style={styles.headingWrap}>
              <Text style={styles.headingText}>{renderInlineNative(block.text, `h-${idx}`)}</Text>
            </View>
          );
        }

        if (block.type === 'callout') {
          return (
            <View key={idx} style={styles.calloutBox}>
              <Ionicons
                name="information-circle-outline"
                size={15}
                color="#b45309"
                style={styles.calloutIcon}
              />
              <Text style={styles.calloutText}>
                {renderInlineNative(block.text, `q-${idx}`)}
              </Text>
            </View>
          );
        }

        if (block.type === 'ul') {
          return (
            <View key={idx} style={styles.listGroup}>
              {block.items.map((item, itemIdx) => (
                <View
                  key={itemIdx}
                  style={[styles.listRow, item.indent > 0 && styles.listRowNested]}
                >
                  <View
                    style={[
                      styles.bulletDot,
                      item.indent > 0 && styles.bulletDotNested,
                    ]}
                  />
                  <Text style={styles.listItemText}>
                    {renderInlineNative(item.text, `ul-${idx}-${itemIdx}`)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        if (block.type === 'ol') {
          return (
            <View key={idx} style={styles.listGroup}>
              {block.items.map((item, itemIdx) => (
                <View
                  key={itemIdx}
                  style={[styles.listRow, item.indent > 0 && styles.listRowNested]}
                >
                  <View style={styles.numBadge}>
                    <Text style={styles.numBadgeText}>{item.number}</Text>
                  </View>
                  <Text style={styles.listItemText}>
                    {renderInlineNative(item.text, `ol-${idx}-${itemIdx}`)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        return (
          <Text key={idx} style={styles.bodyText}>
            {renderInlineNative(block.text, `p-${idx}`)}
          </Text>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#1e293b',
  },
  listItemText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#1e293b',
  },
  bold: {
    fontWeight: '700',
    color: '#1e1b4b',
  },
  italic: {
    fontStyle: 'italic',
    color: '#475569',
  },
  amount: {
    fontWeight: '600',
    color: '#065f46',
  },
  amountBold: {
    fontWeight: '700',
    color: '#065f46',
  },
  code: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12,
    backgroundColor: '#eef2ff',
    color: '#312e81',
    fontWeight: '600',
  },
  headingWrap: {
    paddingTop: 2,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e7ff',
  },
  headingText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '800',
    color: '#1e1b4b',
  },
  calloutBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: '#fffbeb',
    borderLeftWidth: 3,
    borderLeftColor: '#d97706',
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  calloutIcon: {
    marginTop: 2,
  },
  calloutText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontStyle: 'italic',
    color: '#78350f',
  },
  listGroup: {
    gap: 6,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  listRowNested: {
    paddingLeft: 14,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4338ca',
    marginTop: 7,
  },
  bulletDotNested: {
    backgroundColor: '#059669',
  },
  numBadge: {
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: '#e0e7ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    alignItems: 'center',
    marginTop: 1,
  },
  numBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#312e81',
  },
  hr: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 2,
  },
});
