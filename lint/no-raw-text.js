/**
 * Interface text must come from messages/, so that it can be translated.
 * This rule reports letters in the markup and in attributes that people read.
 */
const READ_BY_PEOPLE = new Set(['alt', 'aria-label', 'aria-description', 'placeholder', 'title']);
/** The name of the program is the same in all languages. */
const NAMES = new Set(['Bongo']);
const LETTERS = /\p{L}{2}/u;

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
	meta: {
		type: 'problem',
		schema: [],
		messages: { raw: 'Put this text in messages/ and use it through Paraglide: "{{text}}"' }
	},
	create(context) {
		const report = (node, text) =>
			LETTERS.test(text) &&
			!NAMES.has(text.trim()) &&
			context.report({ node, messageId: 'raw', data: { text: text.trim().slice(0, 40) } });
		return {
			SvelteText(node) {
				if (node.parent.type !== 'SvelteStyleElement') report(node, node.value);
			},
			SvelteAttribute(node) {
				if (!READ_BY_PEOPLE.has(node.key.name)) return;
				for (const part of node.value) if (part.type === 'SvelteLiteral') report(part, part.value);
			}
		};
	}
};

export default rule;
