/**
 * PDF Generation Types
 */

import type { PDFOptions } from "puppeteer";

/**
 * PDF format options
 */
export type PdfFormat = "A4" | "Letter" | "Legal" | "A3";

/**
 * PDF orientation
 */
export type PdfOrientation = "portrait" | "landscape";

/**
 * PDF generation options
 */
export interface PdfGenerationOptions {
  format?: PdfFormat;
  orientation?: PdfOrientation;
  printBackground?: boolean;
  margin?: {
    top?: string;
    right?: string;
    bottom?: string;
    left?: string;
  };
  headerTemplate?: string;
  footerTemplate?: string;
  displayHeaderFooter?: boolean;
  scale?: number;
  preferCSSPageSize?: boolean;
}

/**
 * Convert to Puppeteer PDFOptions
 */
export function toPuppeteerOptions(options: PdfGenerationOptions): PDFOptions {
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

/**
 * HTML to PDF input
 */
export interface HtmlToPdfInput {
  html: string;
  options?: PdfGenerationOptions;
}

/**
 * URL to PDF input
 */
export interface UrlToPdfInput {
  url: string;
  options?: PdfGenerationOptions;
  waitForSelector?: string;
  waitTime?: number;
}

/**
 * PDF generation result
 */
export interface PdfResult {
  buffer: Buffer;
  size: number;
  pages?: number;
}
