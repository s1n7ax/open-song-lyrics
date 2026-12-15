import prettier from 'eslint-config-prettier';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs['flat/recommended'],
	prettier,
	...svelte.configs['flat/prettier'],
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.node
			}
		}
	},
	{
		files: ['**/*.svelte'],

		languageOptions: {
			parserOptions: {
				parser: ts.parser
			}
		},
		rules: {
			// shadcn-svelte components declare `$$Props` / `$$Events` for svelte-check, not to use them.
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ varsIgnorePattern: '^\\$\\$(Props|Events|Slots)$' }
			]
		}
	},
	{
		ignores: ['build/', '.svelte-kit/', 'dist/', 'playwright-report/', 'test-results/']
	}
);
