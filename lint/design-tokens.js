/**
 * Colors, text sizes, spaces, corners and strokes must come from src/tokens.css, so that the
 * interface stays one family. This rule reports other values in the styles of a component.
 *
 * A drawing can need its own measure, such as the place of a lane. Give the measure a name in a
 * custom property ("--lane-notes: 67px") and use the name: the rule does not look in there.
 */
const COLOR =
	/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|(?<![\w-])(?:white|black|gr[ae]y|red|green|blue|yellow|orange|purple|pink|brown)(?![\w-])/i;
const PIXELS = /(?<![\w.-])-?\d*\.?\d+(?:px|r?em|pt)\b/;

const HAS_COLOR =
	/^(?:color|background(?:-color|-image)?|fill|stroke|accent-color|caret-color|border.*|outline.*|box-shadow|text-shadow)$/;
/** The properties that need a size from the tokens, and the tokens for them. */
const SIZES = [
	[/^font(?:-size)?$/, '--text…'],
	[/^(?:padding|margin)(?:-.+)?$|^(?:row-|column-)?gap$/, '--space-…'],
	[/^border(?:-.+)?-radius$/, '--round-…']
];
const STROKE = /^(?:border(?:-(?:top|right|bottom|left))?|outline)(?:-width)?$/;

/** Removes each calc() that changes a token. */
function withoutCalc(value) {
	let start = value.indexOf('calc(');
	while (start >= 0) {
		let end = start + 4;
		for (let depth = 0; end < value.length; end++) {
			if (value[end] === '(') depth++;
			else if (value[end] === ')' && --depth === 0) break;
		}
		if (value.slice(start, end).includes('var(')) {
			value = value.slice(0, start) + value.slice(end + 1);
			start = value.indexOf('calc(', start);
		} else start = value.indexOf('calc(', end);
	}
	return value;
}

/** Gives the tokens that the value must use, or null when the value is correct. */
export function wrongValue(property, value) {
	// The name of a token is not a color, and calc() can change a token.
	const plain = value.replace(/var\(--[\w-]+/g, 'var(');
	if (HAS_COLOR.test(property) && COLOR.test(plain)) return 'colors';
	for (const [names, tokens] of SIZES) {
		if (!names.test(property)) continue;
		const parts = withoutCalc(plain);
		return PIXELS.test(parts) ? tokens : null;
	}
	return STROKE.test(property) && PIXELS.test(plain) ? '--stroke…' : null;
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
	meta: {
		type: 'problem',
		schema: [],
		messages: {
			token: 'Use {{tokens}} from src/tokens.css, and not "{{property}}: {{value}}"'
		}
	},
	create(context) {
		return {
			'Program:exit'() {
				const services = context.sourceCode.parserServices;
				const style = services.getStyleContext?.();
				if (style?.status !== 'success') return;
				style.sourceAst.walkDecls((node) => {
					const tokens = wrongValue(node.prop, node.value);
					if (!tokens) return;
					context.report({
						loc: services.styleNodeLoc(node),
						messageId: 'token',
						data: { tokens, property: node.prop, value: node.value }
					});
				});
			}
		};
	}
};

export default rule;
