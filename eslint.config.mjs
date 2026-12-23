const browser =
  'structuredClone chrome document window localStorage matchMedia addEventListener URL Option Image Blob confirm setTimeout clearTimeout location getSelection importScripts siteIcon previewURL capturePreview crypto navigator onkeydown globalThis console requestAnimationFrame CSS'.split(
    ' ',
  )
export default [
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { globals: Object.fromEntries(browser.map((k) => [k, 'readonly'])) },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { varsIgnorePattern: '^(siteIcon|previewURL|capturePreview)$' }],
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'no-constant-condition': 'error',
      'no-async-promise-executor': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      eqeqeq: 'error',
    },
  },
]
