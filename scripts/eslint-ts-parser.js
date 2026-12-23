/**
 * Minimal ESLint parser for TypeScript and TSX, built on @babel/parser, which
 * ships with Expo. It exists because typescript-eslint is not a dependency yet.
 * It is enough for the syntax and import rules in eslint.config.js. Swap it for
 * `typescript-eslint` when type-aware rules are wanted.
 */
const { parse } = require('@babel/parser');

/** @param {{ type: string, value?: unknown, start: number, end: number, loc: object }} t */
function toToken(t, code) {
  return { type: 'Punctuator', value: code.slice(t.start, t.end), range: [t.start, t.end], loc: t.loc };
}

/** @param {{ type: string, value: string, start: number, end: number, loc: object }} c */
function toComment(c) {
  return { type: c.type === 'CommentBlock' ? 'Block' : 'Line', value: c.value, range: [c.start, c.end], loc: c.loc };
}

/**
 * Parse source into an ESTree program that ESLint can walk.
 * @param {string} code
 */
function parseForESLint(code) {
  const file = parse(code, {
    sourceType: 'module',
    ranges: true,
    tokens: true,
    errorRecovery: false,
    plugins: ['typescript', 'jsx', 'estree'],
  });
  const ast = file.program;
  ast.range = [0, code.length];
  ast.start = 0;
  ast.end = code.length;
  ast.comments = file.comments.map(toComment);
  ast.tokens = (file.tokens ?? []).filter((t) => typeof t.type !== 'string').map((t) => toToken(t, code));
  ast.loc = file.loc;
  return { ast };
}

module.exports = { parseForESLint, meta: { name: 'betterish-ts-parser' } };
