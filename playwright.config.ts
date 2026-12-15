import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/** End-to-end tests run against the built static site, the same files that get deployed. */
export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	// The first step of every test downloads and stores all songs.
	timeout: 120_000,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure'
	},
	webServer: {
		// CI builds the site in its own step before this test, so it only serves it here.
		command: process.env.CI
			? `npm run preview -- --port ${PORT} --strictPort`
			: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	},
	projects: [
		{
			name: 'phone',
			use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
		},
		{
			name: 'desktop',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }
		}
	]
});
