/**
 * PDF Template Builder
 * Helper class for building HTML templates for PDF generation
 */
export class TemplateBuilder {
    html = "";
    /**
     * Create a new template builder
     */
    static create() {
        return new TemplateBuilder();
    }
    /**
     * Set base HTML structure
     */
    setBaseHtml(html) {
        this.html = html;
        return this;
    }
    /**
     * Add CSS styles
     */
    addStyles(css) {
        const styleTag = `<style>${css}</style>`;
        if (this.html.includes("</head>")) {
            this.html = this.html.replace("</head>", `${styleTag}</head>`);
        }
        else {
            this.html = `<head>${styleTag}</head>${this.html}`;
        }
        return this;
    }
    /**
     * Replace placeholders with data
     */
    replaceData(data) {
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
    addSection(sectionHtml) {
        if (this.html.includes("</body>")) {
            this.html = this.html.replace("</body>", `${sectionHtml}</body>`);
        }
        else {
            this.html += sectionHtml;
        }
        return this;
    }
    /**
     * Wrap with default HTML structure
     */
    wrapWithHtml(title = "Document") {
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
    build() {
        return this.html;
    }
    /**
     * Create from template file (helper for static templates)
     */
    static fromTemplate(template, data) {
        return new TemplateBuilder().setBaseHtml(template).replaceData(data).build();
    }
}
