/**
 * @jest-environment node
 */
import {
  EMAIL_TEMPLATES,
  escapeHtml,
  fillVariables,
  findDefaultTemplate,
  renderEmailTemplate,
  sampleValues,
  unsubscribeFooter,
  wrapInLayout,
} from "./emailTemplates.js";

describe("escapeHtml", () => {
  it("escapes the HTML special characters", () => {
    expect(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;",
    );
  });

  it("turns null and undefined into an empty string", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("fillVariables", () => {
  it("replaces the variables, with or without spaces in the braces", () => {
    expect(fillVariables("Hi {{name}}, {{ name }}!", { name: "Jane" })).toBe(
      "Hi Jane, Jane!",
    );
  });

  it("leaves an unknown variable as written", () => {
    expect(fillVariables("Hi {{nmae}}", { name: "Jane" })).toBe("Hi {{nmae}}");
  });

  it("escapes the values when asked, except the trusted ones", () => {
    const values = { name: "<b>Eve</b>", message: "<i>hi</i>" };
    expect(
      fillVariables("{{name}} {{message}}", values, {
        escape: true,
        trusted: ["message"],
      }),
    ).toBe("&lt;b&gt;Eve&lt;/b&gt; <i>hi</i>");
  });

  it("does not interpret $ patterns of the values", () => {
    expect(fillVariables("{{v}}", { v: "$& $1" })).toBe("$& $1");
  });
});

describe("renderEmailTemplate", () => {
  it("wraps the body in the layout, with the disclaimer", () => {
    const { html } = renderEmailTemplate(
      { subject: "S", html: "<p>Body</p>" },
      {},
    );
    expect(html).toContain("<p>Body</p>");
    expect(html).toContain("KINKOGRAPH");
    expect(html).toContain("Curated photographs to inspire");
    expect(html).toContain("GDPR");
    expect(html).toBe(wrapInLayout("<p>Body</p>"));
  });

  it("escapes the values in the body, not in the subject", () => {
    const email = renderEmailTemplate(
      { subject: "Hi {{username}}", html: "Hi {{username}}" },
      { username: `<script>alert("x")</script>` },
      [{ name: "username" }],
    );
    expect(email.subject).toBe(`Hi <script>alert("x")</script>`);
    expect(email.html).toContain(
      "Hi &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    expect(email.html).not.toContain("<script>");
  });

  it("keeps the subject on one line", () => {
    const { subject } = renderEmailTemplate(
      { subject: "{{s}}", html: "x" },
      { s: "Hello\r\nBcc: eve@example.com" },
    );
    expect(subject).toBe("Hello Bcc: eve@example.com");
  });

  it("inserts the trusted HTML variables as is", () => {
    const template = findDefaultTemplate("adminMessage");
    const { html } = renderEmailTemplate(
      template,
      { subject: "S", message: "<b>Bold</b>" },
      template.variables,
    );
    expect(html).toContain("<b>Bold</b>");
  });
});

describe("the default templates", () => {
  it("have unique keys", () => {
    const keys = EMAIL_TEMPLATES.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each(EMAIL_TEMPLATES.map((t) => [t.key, t]))(
    "%s uses only its own variables, each with a sample",
    (_, template) => {
      const used = [
        ...`${template.subject} ${template.html}`.matchAll(/\{\{(\w+)\}\}/g),
      ].map((m) => m[1]);
      const declared = template.variables.map((v) => v.name);
      used.forEach((name) => expect(declared).toContain(name));
      template.variables.forEach((v) => expect(v.sample).toBeTruthy());
      // Rendered with the samples, nothing is left to fill
      const email = renderEmailTemplate(
        template,
        sampleValues(template),
        template.variables,
      );
      expect(`${email.subject} ${email.html}`).not.toMatch(/\{\{/);
    },
  );

  it("put the link in the recovery and verification emails", () => {
    ["passwordRecovery", "emailVerification"].forEach((key) => {
      expect(findDefaultTemplate(key).html).toContain(
        '<a href="{{link}}">{{link}}</a>',
      );
    });
  });
});

describe("unsubscribeFooter", () => {
  it("says to whom the email was sent and links to unsubscribe", () => {
    const footer = unsubscribeFooter({
      recipient: "<jane>@example.com",
      preferencesLink: "https://kinkograph.com/email-preferences/a.b",
    });
    expect(footer).toContain(
      "This email was sent to &lt;jane&gt;@example.com.",
    );
    expect(footer).toContain(
      '<a href="https://kinkograph.com/email-preferences/a.b"',
    );
    expect(footer).toContain(">Unsubscribe</a>");
  });

  it("is empty without a link", () => {
    expect(unsubscribeFooter({ recipient: "jane@example.com" })).toBe("");
    expect(unsubscribeFooter()).toBe("");
  });

  it("goes into the layout, before the disclaimer", () => {
    const html = wrapInLayout("<p>Body</p>", {
      recipient: "jane@example.com",
      preferencesLink: "https://kinkograph.com/email-preferences/a.b",
    });
    expect(html.indexOf("Unsubscribe")).toBeGreaterThan(
      html.indexOf("<p>Body</p>"),
    );
    expect(html.indexOf("Unsubscribe")).toBeLessThan(
      html.indexOf("Eco friendly"),
    );
  });
});
