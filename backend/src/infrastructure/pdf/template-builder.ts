/**
 * PDF Template Builder
 * Helper class for building HTML templates for PDF generation
 */

export interface TemplateData {
  [key: string]: unknown;
}

export class TemplateBuilder {
  private html: string = "";

  /**
   * Create a new template builder
   */
  static create(): TemplateBuilder {
    return new TemplateBuilder();
  }

  /**
   * Set base HTML structure
   */
  setBaseHtml(html: string): this {
    this.html = html;
    return this;
  }

  /**
   * Add CSS styles
   */
  addStyles(css: string): this {
    const styleTag = `<style>${css}</style>`;

    if (this.html.includes("</head>")) {
      this.html = this.html.replace("</head>", `${styleTag}</head>`);
    } else {
      this.html = `<head>${styleTag}</head>${this.html}`;
    }

    return this;
  }

  /**
   * Replace placeholders with data
   */
  replaceData(data: TemplateData): this {
    let result = this.html;

    for (const [key, value] of Object.entries(data)) {
      const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, "g");
      result = result.replace(placeholder, String(value));
    }

    this.html = result;
    return this;
  }

  /**
   * Add section to template
   */
  addSection(sectionHtml: string): this {
    if (this.html.includes("</body>")) {
      this.html = this.html.replace("</body>", `${sectionHtml}</body>`);
    } else {
      this.html += sectionHtml;
    }

    return this;
  }

  /**
   * Wrap with default HTML structure
   */
  wrapWithHtml(title = "Document"): this {
    if (!this.html.includes("<html")) {
      this.html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
</head>
<body>
  ${this.html}
</body>
</html>
      `.trim();
    }

    return this;
  }

  /**
   * Build and return the HTML
   */
  build(): string {
    return this.html;
  }

  /**
   * Create from template file (helper for static templates)
   */
  static fromTemplate(template: string, data: TemplateData): string {
    return new TemplateBuilder().setBaseHtml(template).replaceData(data).build();
  }
}
