import {defineConfig} from 'vitest/config';

export default defineConfig({
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'happy-dom',
        env: {VITE_MODE_NAME: 'test'},
    },
});
