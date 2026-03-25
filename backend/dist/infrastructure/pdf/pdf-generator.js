import puppeteer from "puppeteer";
import { logger } from "../logger/index.js";
import { toPuppeteerOptions, } from "./types.js";
/**
 * PDF Generator
 * Generic PDF generation using Puppeteer
 */
export class PdfGenerator {
    browser = null;
    config;
    isInitialized = false;
    idleTimer = null;
    idleTimeoutMs;
    initPromise = null;
    constructor(config) {
        this.idleTimeoutMs = config?.idleTimeoutMs ?? 5 * 60 * 1000;
        const { idleTimeoutMs: _, ...restConfig } = config ?? {};
        this.config = {
            headless: "shell", // Use headless shell for better performance
            launchArgs: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage", // Overcome limited resource problems
                "--disable-gpu", // Disable GPU for headless
                "--disable-software-rasterizer",
                "--disable-extensions",
                "--disable-background-networking",
                "--disable-background-timer-throttling",
                "--disable-backgrounding-occluded-windows",
                "--disable-breakpad",
                "--disable-component-extensions-with-background-pages",
                "--disable-features=TranslateUI,BlinkGenPropertyTrees",
                "--disable-ipc-flooding-protection",
                "--disable-renderer-backgrounding",
                "--enable-features=NetworkService,NetworkServiceInProcess",
                "--force-color-profile=srgb",
                "--hide-scrollbars",
                "--metrics-recording-only",
                "--mute-audio",
                "--no-first-run",
                "--no-default-browser-check",
            ],
            ...restConfig,
        };
    }
    /**
     * Initialize browser
     */
    async initialize() {
        if (this.isInitialized && this.browser) {
            return;
        }
        try {
            const launchOptions = {
                headless: this.config.headless,
                args: this.config.launchArgs,
            };
            // Try to use system Chrome if no executable path specified
            if (!this.config.executablePath) {
                const systemChromePaths = [
                    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", // macOS
                    "/usr/bin/google-chrome", // Linux
                    "/usr/bin/chromium-browser", // Linux Chromium
                    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", // Windows
                ];
                // Try to find an existing Chrome installation
                for (const chromePath of systemChromePaths) {
                    try {
                        const fs = await import("fs");
                        if (fs.existsSync(chromePath)) {
                            launchOptions.executablePath = chromePath;
                            logger.info("[PdfGenerator] Using system Chrome", { path: chromePath });
                            break;
                        }
                    }
                    catch {
                        // Continue to next path
                    }
                }
            }
            else {
                launchOptions.executablePath = this.config.executablePath;
            }
            this.browser = await puppeteer.launch(launchOptions);
            this.isInitialized = true;
            logger.info("[PdfGenerator] Browser initialized successfully");
        }
        catch (error) {
            logger.error("[PdfGenerator] Failed to initialize browser", error);
            throw error;
        }
    }
    /**
     * Generate PDF from HTML string
     */
    async generateFromHtml(input) {
        await this.ensureInitialized();
        const page = await this.createPage();
        try {
            // Set content - use 'domcontentloaded' for faster rendering
            await page.setContent(input.html, {
                waitUntil: "domcontentloaded",
            });
            // Generate PDF
            const options = {
                ...this.config.defaultOptions,
                ...input.options,
            };
            const buffer = await page.pdf(toPuppeteerOptions(options));
            logger.info("[PdfGenerator] PDF generated from HTML");
            return {
                buffer: Buffer.from(buffer),
                size: buffer.length,
            };
        }
        finally {
            await page.close();
            this.resetIdleTimer();
        }
    }
    /**
     * Generate PDF from URL
     */
    async generateFromUrl(input) {
        await this.ensureInitialized();
        const page = await this.createPage();
        try {
            // Navigate to URL
            await page.goto(input.url, {
                waitUntil: "networkidle0",
            });
            // Wait for specific selector if provided
            if (input.waitForSelector) {
                await page.waitForSelector(input.waitForSelector, {
                    timeout: 30000,
                });
            }
            // Additional wait time if specified
            if (input.waitTime) {
                await new Promise((resolve) => setTimeout(resolve, input.waitTime));
            }
            // Generate PDF
            const options = {
                ...this.config.defaultOptions,
                ...input.options,
            };
            const buffer = await page.pdf(toPuppeteerOptions(options));
            logger.info("[PdfGenerator] PDF generated from URL", { url: input.url });
            return {
                buffer: Buffer.from(buffer),
                size: buffer.length,
            };
        }
        finally {
            await page.close();
            this.resetIdleTimer();
        }
    }
    /**
     * Generate PDF with custom page manipulation
     */
    async generateCustom(pageSetup, options) {
        await this.ensureInitialized();
        const page = await this.createPage();
        try {
            // Run custom page setup
            await pageSetup(page);
            // Generate PDF
            const pdfOptions = {
                ...this.config.defaultOptions,
                ...options,
            };
            const buffer = await page.pdf(toPuppeteerOptions(pdfOptions));
            logger.info("[PdfGenerator] PDF generated with custom setup");
            return {
                buffer: Buffer.from(buffer),
                size: buffer.length,
            };
        }
        finally {
            await page.close();
            this.resetIdleTimer();
        }
    }
    /**
     * Close browser and cleanup
     */
    async close() {
        if (this.idleTimer) {
            clearTimeout(this.idleTimer);
            this.idleTimer = null;
        }
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
            this.isInitialized = false;
            logger.info("[PdfGenerator] Browser closed");
        }
    }
    /**
     * Reset the idle auto-close timer. Called after each PDF generation.
     */
    resetIdleTimer() {
        if (this.idleTimer)
            clearTimeout(this.idleTimer);
        this.idleTimer = setTimeout(async () => {
            logger.info("[PdfGenerator] Browser auto-closing after idle timeout");
            await this.close();
        }, this.idleTimeoutMs);
    }
    /**
     * Get browser instance (for advanced usage)
     */
    getBrowser() {
        return this.browser;
    }
    /**
     * Create a new page
     */
    async createPage() {
        if (!this.browser) {
            throw new Error("Browser not initialized");
        }
        const page = await this.browser.newPage();
        // Set viewport for consistent rendering - use 1 for better performance
        await page.setViewport({
            width: 1200,
            height: 800,
            deviceScaleFactor: 1, // Reduced from 2 for faster rendering
        });
        // Disable JavaScript for faster PDF generation (most PDFs don't need it)
        await page.setJavaScriptEnabled(false);
        // Set cache settings for performance
        await page.setCacheEnabled(false);
        return page;
    }
    /**
     * Ensure browser is initialized. Uses a shared promise so concurrent callers
     * wait on a single init rather than each launching their own Chrome instance.
     */
    async ensureInitialized() {
        if (this.isInitialized && this.browser)
            return;
        if (!this.initPromise) {
            this.initPromise = this.initialize().finally(() => {
                this.initPromise = null;
            });
        }
        await this.initPromise;
    }
}
