/**
 * PDF Infrastructure
 *
 * Generic PDF generation utilities using Puppeteer.
 *
 * ## Basic Usage
 *
 * ### Generate PDF from HTML
 * ```ts
 * import { pdfGenerator } from './infrastructure/pdf';
 *
 * const result = await pdfGenerator.generateFromHtml({
 *   html: '<h1>Hello World</h1>',
 *   options: {
 *     format: 'A4',
 *     orientation: 'portrait',
 *   }
 * });
 *
 * // Save to file
 * fs.writeFileSync('output.pdf', result.buffer);
 * ```
 *
 * ### Generate PDF from URL
 * ```ts
 * const result = await pdfGenerator.generateFromUrl({
 *   url: 'https://example.com',
 *   options: { format: 'A4' }
 * });
 * ```
 *
 * ### Using Template Builder
 * ```ts
 * import { TemplateBuilder } from './infrastructure/pdf';
 *
 * const html = TemplateBuilder.create()
 *   .setBaseHtml('<h1>{{title}}</h1><p>{{content}}</p>')
 *   .replaceData({ title: 'Report', content: 'Data here' })
 *   .addStyles('h1 { color: blue; }')
 *   .wrapWithHtml('My Report')
 *   .build();
 *
 * const pdf = await pdfGenerator.generateFromHtml({ html });
 * ```
 *
 * ### Custom DI Usage
 * ```ts
 * import { PdfGenerator } from './infrastructure/pdf';
 *
 * class ReportService {
 *   constructor(private pdfGenerator: PdfGenerator) {}
 *
 *   async generateReport(data: any) {
 *     return this.pdfGenerator.generateFromHtml({...});
 *   }
 * }
 * ```
 *
 * ### Cleanup
 * ```ts
 * // On shutdown
 * await pdfGenerator.close();
 * ```
 */
export * from "./pdf-generator.js";
export * from "./template-builder.js";
export * from "./types.js";
import { PdfGenerator } from "./pdf-generator.js";
/**
 * Default PDF generator instance
 * This is a singleton for convenience, but you can create your own instances
 *
 * Configured for high performance:
 * - Uses headless shell mode (faster, lighter)
 * - Auto-detects and uses system Chrome
 * - Optimized launch arguments for PDF generation
 */
export const pdfGenerator = new PdfGenerator({
    headless: "shell", // Use headless shell for better performance
    defaultOptions: {
        format: "A4",
        orientation: "portrait",
        printBackground: true,
        margin: {
            top: "20px",
            right: "20px",
            bottom: "20px",
            left: "20px",
        },
    },
});
