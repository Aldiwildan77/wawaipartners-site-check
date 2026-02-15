/**
 * PDF Generation Types
 */
/**
 * Convert to Puppeteer PDFOptions
 */
export function toPuppeteerOptions(options) {
    return {
        format: options.format,
        landscape: options.orientation === "landscape",
        printBackground: options.printBackground ?? true,
        margin: options.margin,
        headerTemplate: options.headerTemplate,
        footerTemplate: options.footerTemplate,
        displayHeaderFooter: options.displayHeaderFooter ?? false,
        scale: options.scale,
        preferCSSPageSize: options.preferCSSPageSize,
    };
}
